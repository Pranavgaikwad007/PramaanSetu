import { apiRequest } from "@/services/apiClient";

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
  version: string;
}

export async function fetchBackendHealth(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>("/api/v1/health");
}
