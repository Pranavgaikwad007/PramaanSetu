import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AuthContext } from "@/app/useAuth";
import {
  clearStoredSession,
  getStoredAccessToken,
  getStoredUserSnapshot,
  IS_BACKEND_CONFIGURED,
  setStoredSessionTokens,
} from "@/services/apiClient";
import { authService } from "@/services/authService";
import type { AuthenticatedUserSummary, AuthSessionApiResponse } from "@/types/api";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthenticatedUserSummary | null>(() =>
    getStoredAccessToken() ? getStoredUserSnapshot<AuthenticatedUserSummary>() : null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(() =>
    Boolean(getStoredAccessToken() && IS_BACKEND_CONFIGURED),
  );

  const refreshSession = useCallback(async () => {
    if (!IS_BACKEND_CONFIGURED || !getStoredAccessToken()) {
      setUser(null);
      setIsLoading(false);
      return null;
    }
    try {
      const serverUser = await authService.getSessionUser();
      setUser(serverUser);
      return serverUser;
    } catch {
      clearStoredSession();
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const setAuthSession = useCallback(
    (response: AuthSessionApiResponse) => {
      if (response.access_token) {
        setStoredSessionTokens(
          response.access_token,
          response.refresh_token,
          response.user,
        );
        setUser(response.user);
      }
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: user !== null,
        setAuthSession,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
