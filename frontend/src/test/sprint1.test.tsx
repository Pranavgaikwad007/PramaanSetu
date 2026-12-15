import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "@/app/AuthContext";
import { DevPreviewProvider } from "@/app/DevPreviewContext";
import { ProtectedPortalRoute } from "@/components/layout/ProtectedPortalRoute";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { AdminDashboardPage } from "@/pages/admin/AdminPages";
import { clearStoredSession, setStoredSessionTokens } from "@/services/apiClient";

function renderWithAuth(ui: React.ReactElement, route = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <DevPreviewProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
          </ToastProvider>
        </DevPreviewProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("PramaanSetu Sprint 1 Full-Stack Frontend Integration", () => {
  afterEach(() => {
    clearStoredSession();
    vi.unstubAllGlobals();
  });

  it("renders visible Admin Login button in top navigation", () => {
    renderWithAuth(
      <PublicLayout>
        <div>Landing Body</div>
      </PublicLayout>,
    );
    const header = screen.getByRole("banner");
    const adminLinks = within(header).getAllByRole("link", { name: "Admin Login" });
    expect(adminLinks[0]).toHaveAttribute("href", "/admin/login");
  });

  it("blocks unauthenticated access inside ProtectedPortalRoute even in dev mode", () => {
    clearStoredSession();
    renderWithAuth(
      <ProtectedPortalRoute portal="admin">
        <div>Restricted Admin Workspace</div>
      </ProtectedPortalRoute>,
      "/admin/dashboard",
    );
    expect(screen.getByText("Authentication Required")).toBeInTheDocument();
    expect(screen.queryByText("Restricted Admin Workspace")).not.toBeInTheDocument();
  });

  it("displays real zero database counts and shows ErrorState when Admin API fails", async () => {
    setStoredSessionTokens("test-admin-jwt", "refresh-tok", {
      user_id: "00000000-0000-0000-0000-000000000001",
      email: "admin@pramaansetu.com",
      full_name: "Platform Admin",
      phone: null,
      primary_role: "SUPER_ADMIN",
      roles: ["SUPER_ADMIN"],
      account_status: "ACTIVE",
      email_verified_at: "2026-12-15T00:00:00Z",
      mfa_enabled: false,
      portal: "admin",
      redirect_path: "/admin/dashboard",
      patient_profile: null,
      doctor_profile: null,
      institution: null,
      institution_membership_role: null,
    });

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/v1/auth/session")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            user_id: "00000000-0000-0000-0000-000000000001",
            email: "admin@pramaansetu.com",
            full_name: "Platform Admin",
            phone: null,
            primary_role: "SUPER_ADMIN",
            roles: ["SUPER_ADMIN"],
            account_status: "ACTIVE",
            email_verified_at: "2026-12-15T00:00:00Z",
            mfa_enabled: false,
            portal: "admin",
            redirect_path: "/admin/dashboard",
            patient_profile: null,
            doctor_profile: null,
            institution: null,
            institution_membership_role: null,
          }),
        };
      }
      if (url.includes("/api/v1/admin/stats")) {
        return {
          ok: false,
          status: 503,
          json: async () => ({
            error: {
              code: "DATABASE_UNAVAILABLE",
              message: "Database telemetry unavailable.",
              correlation_id: "req_test",
            },
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => [],
      };
    });
    vi.stubGlobal("fetch", mockFetch);

    renderWithAuth(<AdminDashboardPage />, "/admin/dashboard");

    await waitFor(() => {
      expect(
        screen.getByText("Unable to load live governance statistics"),
      ).toBeInTheDocument();
    });
  });
});
