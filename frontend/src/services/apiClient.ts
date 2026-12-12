import type { ApiErrorEnvelope } from "@/types/domain";

const LOCALHOST_PATTERN = /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i;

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

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  if (!API_BASE_URL) {
    throw new BackendIntegrationPendingError("Deployed backend API", "Phases 2–10");
  }

  let response: Response;
  try {
    response = await fetch(buildApiUrl(API_BASE_URL, path), {
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
      ...options,
    });
  } catch {
    throw new ApiRequestError(
      0,
      "NETWORK_UNAVAILABLE",
      "Unable to reach the PramaanSetu backend API.",
    );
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
