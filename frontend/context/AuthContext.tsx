"use client";

import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi, request, tokenStore } from "@/lib/api";
import type { AuthResponse, User } from "@/lib/types";

type Status = "loading" | "authenticated" | "anonymous";
type RegisterInput = Parameters<typeof authApi.register>[0];

/** Restore the session from the stored refresh token, if any. */
async function loadSession(): Promise<User | null> {
  if (!tokenStore.refreshToken()) return null;
  try {
    return await request<User>("/auth/me/");
  } catch {
    tokenStore.clear();
    return null;
  }
}

interface AuthContextValue {
  user: User | null;
  status: Status;
  login: (email: string, password: string) => Promise<User>;
  register: (data: RegisterInput) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const queryClient = useQueryClient();

  const applySession = useCallback((me: User | null) => {
    setUser(me);
    setStatus(me ? "authenticated" : "anonymous");
  }, []);

  const refreshUser = useCallback(async () => applySession(await loadSession()), [applySession]);

  useEffect(() => {
    let cancelled = false;
    tokenStore.onExpired(() => applySession(null));
    loadSession().then((me) => {
      if (!cancelled) applySession(me);
    });
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const accept = useCallback((res: AuthResponse) => {
    tokenStore.setSession(res);
    setUser(res.user);
    setStatus("authenticated");
    return res.user;
  }, []);

  const login = useCallback(
    async (email: string, password: string) => accept(await authApi.login(email, password)),
    [accept],
  );

  const register = useCallback(
    async (data: RegisterInput) => {
      const res = await authApi.register(data);
      return accept(res);
    },
    [accept],
  );

  const logout = useCallback(async () => {
    const refresh = tokenStore.refreshToken();
    try {
      if (refresh) await authApi.logout(refresh);
    } catch {
      /* token may already be invalid; logging out locally is what matters */
    }
    tokenStore.clear();
    setUser(null);
    setStatus("anonymous");
    queryClient.removeQueries({ queryKey: ["me"] });
  }, [queryClient]);

  const value = useMemo(
    () => ({ user, status, login, register, logout, refreshUser }),
    [user, status, login, register, logout, refreshUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
