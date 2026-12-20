import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, request, tokenStore } from "@/lib/api";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** Await a promise that must reject, returning the ApiError it rejected with. */
const rejection = (p: Promise<unknown>): Promise<ApiError> =>
  p.then(
    () => {
      throw new Error("expected the request to fail");
    },
    (e: ApiError) => e,
  );

afterEach(() => {
  vi.restoreAllMocks();
  tokenStore.clear();
});

describe("request", () => {
  it("maps the backend error envelope to ApiError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json(409, { error: { code: "insufficient_stock", message: "Not enough stock", details: undefined } }),
    );
    const err = await rejection(request("/orders/", { method: "POST", body: {} }));
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.code).toBe("insufficient_stock");
    expect(err.message).toBe("Not enough stock");
  });

  it("exposes field errors", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      json(400, { error: { code: "validation_error", message: "email: taken", details: { email: ["taken"] } } }),
    );
    const err = await rejection(request("/auth/register/", { method: "POST", body: {} }));
    expect(err.field("email")).toBe("taken");
  });

  it("refreshes an expired access token once and retries", async () => {
    tokenStore.setSession({ access: "old", refresh: "r1" });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json(401, { error: { code: "token_not_valid", message: "expired" } }))
      .mockResolvedValueOnce(json(200, { access: "new", refresh: "r2" }))
      .mockResolvedValueOnce(json(200, { ok: true }));

    await expect(request<{ ok: boolean }>("/auth/me/")).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const retryHeaders = fetchMock.mock.calls[2][1]?.headers as Record<string, string>;
    expect(retryHeaders.Authorization).toBe("Bearer new");
    expect(tokenStore.refreshToken()).toBe("r2");
  });

  it("reports network failures with a friendly message", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const err = await rejection(request("/products/"));
    expect(err.code).toBe("network_error");
    expect(err.message).toMatch(/can't reach the server/i);
  });
});
