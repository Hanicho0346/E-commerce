/**
 * Small typed HTTP client for the Threadline API.
 *
 * - Attaches the JWT access token.
 * - On a 401, refreshes the access token once (single in-flight refresh shared
 *   by concurrent requests) and retries.
 * - Normalises every failure into an ApiError with a human-readable message,
 *   matching the backend's {"error": {code, message, details}} envelope.
 */
import type { AuthResponse } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
const BASE = `${API_URL}/api/v1`;
const REFRESH_KEY = "tl_refresh";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string = "error",
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** First error for a form field, if the backend returned field errors. */
  field(name: string): string | undefined {
    const value = this.details?.[name];
    if (Array.isArray(value) && value.length) return String(value[0]);
    if (typeof value === "string") return value;
    return undefined;
  }
}

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;
let onSessionExpired: (() => void) | null = null;

export const tokenStore = {
  setSession(tokens: { access: string; refresh: string }) {
    accessToken = tokens.access;
    if (typeof window !== "undefined") localStorage.setItem(REFRESH_KEY, tokens.refresh);
  },
  clear() {
    accessToken = null;
    if (typeof window !== "undefined") localStorage.removeItem(REFRESH_KEY);
  },
  refreshToken(): string | null {
    return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_KEY);
  },
  onExpired(cb: () => void) {
    onSessionExpired = cb;
  },
};

async function refreshAccess(): Promise<string | null> {
  const refresh = tokenStore.refreshToken();
  if (!refresh) return null;
  if (!refreshInFlight) {
    refreshInFlight = fetch(`${BASE}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    })
      .then(async (res) => {
        if (!res.ok) {
          tokenStore.clear();
          onSessionExpired?.();
          return null;
        }
        const data = (await res.json()) as { access: string; refresh?: string };
        tokenStore.setSession({ access: data.access, refresh: data.refresh ?? refresh });
        return data.access;
      })
      .catch(() => null)
      .finally(() => {
        refreshInFlight = null;
      });
  }
  return refreshInFlight;
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON error page */
  }
  const err = (body as { error?: { message?: string; code?: string; details?: Record<string, unknown> } })?.error;
  const fallback =
    res.status >= 500
      ? "Our servers are having trouble. Please try again in a moment."
      : res.status === 429
        ? "Too many requests. Please slow down and try again."
        : `Request failed (${res.status}).`;
  return new ApiError(err?.message ?? fallback, res.status, err?.code ?? "error", err?.details);
}

type Query = Record<string, string | number | boolean | undefined | null | string[]>;

export function buildQuery(params?: Query): string {
  if (!params) return "";
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => qs.append(key, v));
    else qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  query?: Query;
  auth?: boolean;
  signal?: AbortSignal;
}

export async function request<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal } = opts;
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;

  const send = async (token: string | null) => {
    const headers: Record<string, string> = { Accept: "application/json" };
    if (!isForm && body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetch(`${BASE}${path}${buildQuery(query)}`, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });
  };

  let res: Response;
  try {
    if (!accessToken && tokenStore.refreshToken()) await refreshAccess();
    res = await send(accessToken);
    if (res.status === 401 && tokenStore.refreshToken()) {
      const fresh = await refreshAccess();
      if (fresh) res = await send(fresh);
    }
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0, "network_error");
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === 204 || res.status === 205) return undefined as T;
  return (await res.json()) as T;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>("/auth/login/", { method: "POST", body: { email, password } }),
  register: (body: { email: string; password: string; full_name: string; role: "customer" | "designer"; display_name?: string }) =>
    request<AuthResponse>("/auth/register/", { method: "POST", body }),
  logout: (refresh: string) => request<void>("/auth/logout/", { method: "POST", body: { refresh } }),
};
