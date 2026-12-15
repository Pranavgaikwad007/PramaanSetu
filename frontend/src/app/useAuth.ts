import { createContext, useContext } from "react";
import type { AuthenticatedUserSummary, AuthSessionApiResponse } from "@/types/api";

export interface AuthContextValue {
  user: AuthenticatedUserSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setAuthSession: (response: AuthSessionApiResponse) => void;
  refreshSession: () => Promise<AuthenticatedUserSummary | null>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
