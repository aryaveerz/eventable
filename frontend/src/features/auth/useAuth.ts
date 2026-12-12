import { useCallback, useEffect, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import { api, setOnUnauthorized } from "@/lib/api";
import { getToken } from "@/lib/storage";
import type { TokenResponse, UserResponse, UserRole } from "@/lib/types";
import { useAuthStore } from "./authStore";

const VERIFY_DRAFT_PREFIX = "eventable_verify_draft_";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name?: string | null;
  role?: UserRole;
  organization_id?: string | null;
}

function clearDraftsFromStorage(storage: Storage): void {
  const keysToRemove: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith(VERIFY_DRAFT_PREFIX)) {
      keysToRemove.push(key);
    }
  }
  for (const key of keysToRemove) {
    storage.removeItem(key);
  }
}

export function clearAllVerificationDrafts(): void {
  try {
    if (typeof window !== "undefined") {
      clearDraftsFromStorage(window.localStorage);
      clearDraftsFromStorage(window.sessionStorage);
    }
  } catch {
    // Ignore storage access errors in restricted environments.
  }
}

export function AuthBootstrap({ children }: { children?: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  const token = useAuthStore((state) => state.token);
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const setHydrating = useAuthStore((state) => state.setHydrating);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  useEffect(() => {
    setOnUnauthorized(() => {
      clearAuth();
      clearAllVerificationDrafts();
      queryClient.clear();
      if (
        location.pathname !== "/login" &&
        location.pathname !== "/register"
      ) {
        navigate("/login", { replace: true });
      }
    });

    return () => {
      setOnUnauthorized(null);
    };
  }, [clearAuth, location.pathname, navigate, queryClient]);

  useEffect(() => {
    const activeToken = token ?? getToken();
    if (!activeToken) {
      setHydrating(false);
      return;
    }

    if (user) {
      setHydrating(false);
      return;
    }

    let cancelled = false;
    setHydrating(true);

    api
      .get<UserResponse>("/auth/me")
      .then((response) => {
        if (cancelled) return;
        setUser(response.data);
        queryClient.setQueryData(["auth", "me"], response.data);
      })
      .catch(() => {
        if (cancelled) return;
        clearAuth();
      })
      .finally(() => {
        if (!cancelled) {
          setHydrating(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearAuth, queryClient, setHydrating, setUser, token, user]);

  return children ?? null;
}

export function useLogin() {
  const queryClient = useQueryClient();
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation({
    mutationFn: async (payload: LoginPayload): Promise<TokenResponse> => {
      const response = await api.post<TokenResponse>("/auth/login", payload);
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.clear();
      setAuth(data.access_token, data.user);
      queryClient.setQueryData(["auth", "me"], data.user);
    },
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: async (payload: RegisterPayload): Promise<UserResponse> => {
      const response = await api.post<UserResponse>("/auth/register", payload);
      return response.data;
    },
  });
}

export function useRegisterAdmin() {
  return useMutation({
    mutationFn: async (payload: RegisterPayload): Promise<UserResponse> => {
      const response = await api.post<UserResponse>(
        "/auth/admin/register",
        payload
      );
      return response.data;
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const clearAuth = useAuthStore((state) => state.clearAuth);

  return useCallback(() => {
    clearAuth();
    clearAllVerificationDrafts();
    queryClient.clear();
    navigate("/login", { replace: true });
  }, [clearAuth, navigate, queryClient]);
}
