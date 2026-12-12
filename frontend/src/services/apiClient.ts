import type { ApiErrorEnvelope } from "@/types/domain";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") || "http://localhost:8000";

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

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!response.ok) {
    let code = "HTTP_ERROR";
    let message = `Request failed with status ${response.status}`;
    try {
      const parsed = (await response.json()) as Partial<ApiErrorEnvelope>;
      if (parsed.error?.code) code = parsed.error.code;
      if (parsed.error?.message) message = parsed.error.message;
    } catch {
      // keep default error text
    }
    throw new ApiRequestError(response.status, code, message);
  }

  return (await response.json()) as T;
}
