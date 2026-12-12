import {
  API_BASE_URL,
  ApiRequestError,
  BackendIntegrationPendingError,
  apiRequest,
  buildApiUrl,
} from "@/services/apiClient";

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  version: string;
  timestamp: string;
}

export interface DependencyCheck {
  status: string;
  latency_ms?: number | null;
  tls_status?: string | null;
  detail?: string | null;
}

export interface ReadinessResponse {
  status: string;
  service: string;
  environment: string;
  version: string;
  timestamp: string;
  checks: Record<string, DependencyCheck>;
}

export async function fetchBackendHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/api/v1/health");
}

export async function fetchBackendReadiness(): Promise<ReadinessResponse> {
  if (!API_BASE_URL) {
    throw new BackendIntegrationPendingError("Backend readiness check", "Phases 2–10");
  }

  let response: Response;
  try {
    response = await fetch(buildApiUrl(API_BASE_URL, "/api/v1/ready"), {
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    throw new ApiRequestError(
      0,
      "NETWORK_UNAVAILABLE",
      "Unable to reach the PramaanSetu backend readiness endpoint.",
    );
  }

  if (response.status === 200 || response.status === 503) {
    try {
      const payload = (await response.json()) as ReadinessResponse;
      if (payload?.checks?.database) {
        return payload;
      }
    } catch {
      // fall through to generic error below
    }
  }

  throw new ApiRequestError(
    response.status,
    "READINESS_ERROR",
    `Backend readiness probe failed with status ${response.status}.`,
  );
}
