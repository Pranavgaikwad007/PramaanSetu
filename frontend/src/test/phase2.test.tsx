import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DevPreviewProvider } from "@/app/DevPreviewContext";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { DevPortalsPage } from "@/pages/dev/DevPortalsPage";
import { ApiRequestError, buildApiUrl, resolveApiBaseUrl } from "@/services/apiClient";
import { fetchBackendHealth, fetchBackendReadiness } from "@/services/health";

describe("PramaanSetu Phase 2 Backend Integration & Error Handling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("constructs API URLs without duplicating /api/v1", () => {
    expect(resolveApiBaseUrl("http://localhost:8000/api/v1/", false)).toBe(
      "http://localhost:8000",
    );
    expect(resolveApiBaseUrl("https://api.pramaansetu.org/api/v1", true)).toBe(
      "https://api.pramaansetu.org",
    );
    expect(buildApiUrl("http://localhost:8000/api/v1/", "/api/v1/health")).toBe(
      "http://localhost:8000/api/v1/health",
    );
    expect(buildApiUrl("https://api.pramaansetu.org/", "/api/v1/ready")).toBe(
      "https://api.pramaansetu.org/api/v1/ready",
    );
  });

  it("parses structured backend error envelopes cleanly", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: {
          code: "AUTHENTICATION_REQUIRED",
          message: "Authentication is required.",
          correlation_id: "req_abc123",
        },
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    await expect(fetchBackendHealth()).rejects.toMatchObject({
      name: "ApiRequestError",
      status: 401,
      code: "AUTHENTICATION_REQUIRED",
      message: "Authentication is required.",
      correlationId: "req_abc123",
    });
  });

  it("handles 503 unavailable readiness payloads without throwing raw network errors", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({
        status: "unavailable",
        service: "PramaanSetu API",
        environment: "development",
        version: "0.2.0",
        timestamp: "2026-12-12T12:00:00Z",
        checks: {
          database: {
            status: "unavailable",
            detail: "Database connectivity check failed.",
          },
        },
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const readiness = await fetchBackendReadiness();
    expect(readiness.status).toBe("unavailable");
    expect(readiness.checks.database?.detail).toBe("Database connectivity check failed.");
  });

  it("renders accurate network error state on network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await expect(fetchBackendHealth()).rejects.toBeInstanceOf(ApiRequestError);

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={queryClient}>
        <DevPreviewProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dev/portals"]}>
              <DevPortalsPage />
            </MemoryRouter>
          </ToastProvider>
        </DevPreviewProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Backend liveness unavailable/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Unable to reach the PramaanSetu backend readiness endpoint/i),
      ).toBeInTheDocument();
    });
  });
});
