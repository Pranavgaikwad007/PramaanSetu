import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { DevPreviewProvider } from "@/app/DevPreviewContext";
import { ToastProvider } from "@/components/ui/ToastProvider";
import {
  AdminLoginPage,
  DoctorLoginPage,
  DoctorPendingVerificationPage,
  DoctorRegisterPage,
  InstitutionLoginPage,
  InstitutionPendingApprovalPage,
  InstitutionRegisterPage,
  PatientLoginPage,
  PatientRegisterPage,
} from "@/pages/auth/RoleAuthPages";
import { DevPortalsPage } from "@/pages/dev/DevPortalsPage";
import { GetStartedPage, SignInSelectorPage } from "@/pages/public/PortalSelectionPages";
import { resolveApiBaseUrl } from "@/services/apiClient";
import * as pramaanService from "@/services/pramaanService";

function renderPage(ui: React.ReactElement, route = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <DevPreviewProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </ToastProvider>
      </DevPreviewProvider>
    </QueryClientProvider>,
  );
}

describe("PramaanSetu Phase 1.1 Separate Portals & Auth Suite", () => {
  it("renders /get-started with Patient, Doctor, and Hospital/Lab portals and no Admin option", () => {
    renderPage(<GetStartedPage />, "/get-started");
    expect(screen.getByText("Patient Portal")).toBeInTheDocument();
    expect(screen.getByText("Doctor Portal")).toBeInTheDocument();
    expect(
      screen.getByText("Hospital & Diagnostic Laboratory Portal"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Verify a Report" })).toBeInTheDocument();
    expect(screen.queryByText(/Super Admin/i)).not.toBeInTheDocument();
  });

  it("renders /sign-in directing users to role-specific login routes", () => {
    renderPage(<SignInSelectorPage />, "/sign-in");
    expect(screen.getByRole("link", { name: /Patient Sign In/i })).toHaveAttribute(
      "href",
      "/patient/login",
    );
    expect(screen.getByRole("link", { name: /Doctor Sign In/i })).toHaveAttribute(
      "href",
      "/doctor/login",
    );
    expect(screen.getByRole("link", { name: /Institution Sign In/i })).toHaveAttribute(
      "href",
      "/institution/login",
    );
  });

  it("renders separate login pages with password toggle and validation", async () => {
    const { unmount } = renderPage(<PatientLoginPage />, "/patient/login");
    expect(screen.getByText("Patient Sign In")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Register as Patient" })).toHaveAttribute(
      "href",
      "/patient/register",
    );
    const pwInput = screen.getByLabelText("Password");
    expect(pwInput).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show Password" }));
    expect(pwInput).toHaveAttribute("type", "text");
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    unmount();

    const doc = renderPage(<DoctorLoginPage />, "/doctor/login");
    expect(screen.getByText("Doctor Sign In")).toBeInTheDocument();
    doc.unmount();

    const inst = renderPage(<InstitutionLoginPage />, "/institution/login");
    expect(screen.getByText("Hospital & Laboratory Sign In")).toBeInTheDocument();
    inst.unmount();
  });

  it("renders AdminLoginPage with MFA field and zero public registration link", async () => {
    renderPage(<AdminLoginPage />, "/admin/login");
    expect(screen.getByText("Administrator Sign In")).toBeInTheDocument();
    expect(screen.getByLabelText(/Authenticator MFA Code/i)).toBeInTheDocument();
    expect(screen.queryByText(/Create an account/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Register/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Governance Email Address/i), {
      target: { value: "admin@example.invalid" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass1" },
    });
    fireEvent.change(screen.getByLabelText(/Authenticator MFA Code/i), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(
      await screen.findByText(/Enter a valid 6-digit authenticator MFA code/i),
    ).toBeInTheDocument();
  });

  it("validates Patient registration fields including mobile and password confirmation", async () => {
    renderPage(<PatientRegisterPage />, "/patient/register");
    fireEvent.change(screen.getByLabelText("Full Name"), {
      target: { value: "Aarav Test" },
    });
    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "aarav@example.invalid" },
    });
    fireEvent.change(screen.getByLabelText("Mobile Number"), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "StrongPass1" },
    });
    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "Mismatch1" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create Patient Account" }));

    await waitFor(() => {
      expect(screen.getByText("Enter a valid mobile number.")).toBeInTheDocument();
      expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
    });
  });

  it("renders Doctor registration with medical council/registration fields and pending verification page", async () => {
    const { unmount } = renderPage(<DoctorRegisterPage />, "/doctor/register");
    expect(screen.getByLabelText("Medical Registration Number")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Registering Medical Council / Authority"),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Specialization")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Submit Doctor Registration" }));
    expect(
      await screen.findByText("Medical registration number is required."),
    ).toBeInTheDocument();
    unmount();

    renderPage(<DoctorPendingVerificationPage />, "/doctor/pending-verification");
    expect(screen.getByText("Doctor Verification Pending")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Email verification alone does not establish verified doctor status/i,
      ),
    ).toBeInTheDocument();
  });

  it("steps through Institution multi-step onboarding validation and pending approval view", async () => {
    const { unmount } = renderPage(<InstitutionRegisterPage />, "/institution/register");
    expect(screen.getByText("Step 1: Institution Information")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Institution name is required.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Institution Name"), {
      target: { value: "Sahyadri Diagnostic Demo" },
    });
    fireEvent.change(screen.getByLabelText("Official Email Address"), {
      target: { value: "info@sahyadri.invalid" },
    });
    fireEvent.change(screen.getByLabelText("Contact Number"), {
      target: { value: "+91 20 12345678" },
    });
    fireEvent.change(screen.getByLabelText("Institution Registration Number"), {
      target: { value: "REG-2026-99" },
    });
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "100 Medical Campus Road, Pune" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      await screen.findByText("Step 2: Authorized Representative"),
    ).toBeInTheDocument();
    unmount();

    renderPage(<InstitutionPendingApprovalPage />, "/institution/pending-approval");
    expect(screen.getByText("Institution Approval Pending")).toBeInTheDocument();
  });

  it("renders /dev/portals only in dev mode and blocks it when dev preview is disabled", async () => {
    const devView = renderPage(<DevPortalsPage />, "/dev/portals");
    expect(screen.getByText("Development Portal Previews")).toBeInTheDocument();
    devView.unmount();

    vi.resetModules();
    vi.doMock("@/services/pramaanService", async (importOriginal) => {
      const actual = await importOriginal<typeof pramaanService>();
      return {
        ...actual,
        IS_DEV_FIXTURE_MODE: false,
      };
    });

    const { DevPreviewProvider: GuardedProvider } =
      await import("@/app/DevPreviewContext");
    const { DevPortalsPage: GuardedDevPortals } =
      await import("@/pages/dev/DevPortalsPage");

    const guardedClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={guardedClient}>
        <GuardedProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={["/dev/portals"]}>
              <GuardedDevPortals />
            </MemoryRouter>
          </ToastProvider>
        </GuardedProvider>
      </QueryClientProvider>,
    );

    expect(screen.getByText("Route Unavailable")).toBeInTheDocument();
    expect(screen.queryByText("Development Portal Previews")).not.toBeInTheDocument();

    vi.doUnmock("@/services/pramaanService");
    vi.resetModules();
  });

  it("prevents localhost backend requests in production builds", () => {
    expect(resolveApiBaseUrl("http://localhost:8000", false)).toBe(
      "http://localhost:8000",
    );
    expect(resolveApiBaseUrl(undefined, false)).toBe("http://localhost:8000");
    expect(resolveApiBaseUrl("http://localhost:8000", true)).toBeNull();
    expect(resolveApiBaseUrl("http://127.0.0.1:8000", true)).toBeNull();
    expect(resolveApiBaseUrl(undefined, true)).toBeNull();
    expect(resolveApiBaseUrl("https://api.pramaansetu.org/", true)).toBe(
      "https://api.pramaansetu.org",
    );
  });
});
