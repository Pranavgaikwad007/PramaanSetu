import type { ApiErrorEnvelope } from "@/types/domain";

const LOCALHOST_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i;

const ACCESS_TOKEN_KEY = "pramaansetu_access_token";
const REFRESH_TOKEN_KEY = "pramaansetu_refresh_token";
const USER_SNAPSHOT_KEY = "pramaansetu_user_snapshot";

function getStorage(): Storage | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export function getStoredAccessToken(): string | null {
  return getStorage()?.getItem(ACCESS_TOKEN_KEY) ?? null;
}

export function getStoredRefreshToken(): string | null {
  return getStorage()?.getItem(REFRESH_TOKEN_KEY) ?? null;
}

export function getStoredUserSnapshot<T>(): T | null {
  const raw = getStorage()?.getItem(USER_SNAPSHOT_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function setStoredSessionTokens(
  accessToken: string | null,
  refreshToken: string | null,
  userSnapshot?: unknown,
): void {
  const storage = getStorage();
  if (!storage) return;
  if (accessToken) {
    storage.setItem(ACCESS_TOKEN_KEY, accessToken);
  } else {
    storage.removeItem(ACCESS_TOKEN_KEY);
  }
  if (refreshToken) {
    storage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } else {
    storage.removeItem(REFRESH_TOKEN_KEY);
  }
  if (userSnapshot !== undefined) {
    storage.setItem(USER_SNAPSHOT_KEY, JSON.stringify(userSnapshot));
  }
}

export function clearStoredSession(): void {
  const storage = getStorage();
  if (!storage) return;
  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(REFRESH_TOKEN_KEY);
  storage.removeItem(USER_SNAPSHOT_KEY);
}

/**
 * Resolves the backend API base URL safely:
 * - Strips trailing slashes and any accidental `/api/v1` suffix so endpoint paths never duplicate `/api/v1`.
 * - In development, defaults to http://localhost:8000 if unset.
 * - In production builds, rejects unset or localhost/loopback URLs so deployed
 *   clients never attempt requests to localhost and instead surface an integration-pending state.
 */
export function resolveApiBaseUrl(
  rawUrl: string | undefined,
  isProd: boolean,
): string | null {
  const cleaned =
    rawUrl
      ?.trim()
      .replace(/\/+$/, "")
      .replace(/\/api\/v1$/i, "") || "";
  if (isProd) {
    if (!cleaned || LOCALHOST_PATTERN.test(cleaned)) {
      return null;
    }
    return cleaned;
  }
  return cleaned || "http://localhost:8000";
}

/**
 * Builds a canonical request URL without duplicating `/api/v1`.
 */
export function buildApiUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, "").replace(/\/api\/v1$/i, "");
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

export const API_BASE_URL: string | null = resolveApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL,
  import.meta.env.PROD,
);

export const IS_BACKEND_CONFIGURED = API_BASE_URL !== null;

export class BackendIntegrationPendingError extends Error {
  readonly code = "BACKEND_INTEGRATION_PENDING";
  readonly phaseHint: string;

  constructor(featureName: string, phaseHint = "Phases 2–8") {
    super(
      `${featureName} requires backend API integration scheduled for ${phaseHint}. No simulated production transaction was executed.`,
    );
    this.name = "BackendIntegrationPendingError";
    this.phaseHint = phaseHint;
  }
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly correlationId?: string;

  constructor(status: number, code: string, message: string, correlationId?: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.correlationId = correlationId;
  }
}

async function performFetch(
  path: string,
  options?: RequestInit,
  explicitToken?: string | null,
): Promise<Response> {
  if (!API_BASE_URL) {
    throw new BackendIntegrationPendingError("Deployed backend API", "Sprint 1 Backend");
  }

  const token = explicitToken ?? getStoredAccessToken();
  const isFormData = typeof FormData !== "undefined" && options?.body instanceof FormData;
  const baseHeaders: Record<string, string> = isFormData
    ? {}
    : {
        "Content-Type": "application/json",
      };
  if (token) {
    baseHeaders.Authorization = `Bearer ${token}`;
  }

  const mergedHeaders = {
    ...baseHeaders,
    ...(options?.headers as Record<string, string> | undefined),
  };

  try {
    return await fetch(buildApiUrl(API_BASE_URL, path), {
      ...options,
      headers: mergedHeaders,
    });
  } catch {
    throw new ApiRequestError(
      0,
      "NETWORK_UNAVAILABLE",
      "Unable to reach the PramaanSetu backend API.",
    );
  }
}

let refreshInFlight: Promise<string | null> | null = null;

async function tryRefreshAccessToken(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken || !API_BASE_URL) return null;

  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    try {
      const res = await fetch(buildApiUrl(API_BASE_URL, "/api/v1/auth/refresh"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (!res.ok) {
        clearStoredSession();
        return null;
      }
      const data = (await res.json()) as {
        access_token?: string | null;
        refresh_token?: string | null;
        user?: unknown;
      };
      if (!data.access_token) {
        clearStoredSession();
        return null;
      }
      setStoredSessionTokens(
        data.access_token,
        data.refresh_token ?? refreshToken,
        data.user,
      );
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  let response = await performFetch(path, options);

  const isAuthEndpoint =
    path.startsWith("/api/v1/auth/login") ||
    path.startsWith("/api/v1/auth/register") ||
    path.startsWith("/api/v1/auth/refresh");

  if (response.status === 401 && !isAuthEndpoint && getStoredRefreshToken()) {
    const newAccessToken = await tryRefreshAccessToken();
    if (newAccessToken) {
      response = await performFetch(path, options, newAccessToken);
    }
  }

  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = `Request failed with status ${response.status}`;
    let correlationId: string | undefined;
    try {
      const parsed = (await response.json()) as Partial<ApiErrorEnvelope>;
      if (parsed.error?.code) code = parsed.error.code;
      if (parsed.error?.message) message = parsed.error.message;
      if (parsed.error?.correlation_id) correlationId = parsed.error.correlation_id;
    } catch {
      // keep default error text
    }
    throw new ApiRequestError(response.status, code, message, correlationId);
  }

  return (await response.json()) as T;
}

export async function apiFetchBlob(
  path: string,
): Promise<{ blob: Blob; filename: string | null; sha256: string | null }> {
  let response = await performFetch(path);

  if (response.status === 401 && getStoredRefreshToken()) {
    const newAccessToken = await tryRefreshAccessToken();
    if (newAccessToken) {
      response = await performFetch(path, undefined, newAccessToken);
    }
  }

  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = `Document request failed with status ${response.status}`;
    let correlationId: string | undefined;
    try {
      const parsed = (await response.json()) as Partial<ApiErrorEnvelope>;
      if (parsed.error?.code) code = parsed.error.code;
      if (parsed.error?.message) message = parsed.error.message;
      if (parsed.error?.correlation_id) correlationId = parsed.error.correlation_id;
    } catch {
      // keep default error text
    }
    throw new ApiRequestError(response.status, code, message, correlationId);
  }

  const disp = response.headers.get("Content-Disposition") ?? "";
  const match = disp.match(/filename="?([^"]+)"?/i);
  const sha256 = response.headers.get("X-PramaanSetu-Document-Sha256");
  const blob = await response.blob();
  return { blob, filename: match?.[1] ?? null, sha256 };
}
