import { create } from "zustand";
import { clearToken, getToken, setToken } from "@/lib/storage";
import type { UserResponse, UserRole } from "@/lib/types";

export interface AuthState {
  user: UserResponse | null;
  token: string | null;
  isHydrating: boolean;
  setAuth: (token: string, user: UserResponse) => void;
  setUser: (user: UserResponse | null) => void;
  setHydrating: (isHydrating: boolean) => void;
  clearAuth: () => void;
}

const initialToken = getToken();

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: initialToken,
  isHydrating: Boolean(initialToken),
  setAuth: (token, user) => {
    setToken(token);
    set({ token, user, isHydrating: false });
  },
  setUser: (user) => {
    set({ user });
  },
  setHydrating: (isHydrating) => {
    set({ isHydrating });
  },
  clearAuth: () => {
    clearToken();
    set({ token: null, user: null, isHydrating: false });
  },
}));

export function getDefaultRouteForRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin/events";
    case "VOLUNTEER":
      return "/volunteer/tasks";
    case "PUBLIC":
      return "/events";
  }
}
