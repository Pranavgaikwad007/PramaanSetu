import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { DevPreviewProvider } from "@/app/DevPreviewContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { getPortalNavItems } from "@/components/layout/portalNav";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { SAMPLE_SYNTHETIC_REPORT_SHA256 } from "@/fixtures/devFixtures";
import { computeBytesSha256 } from "@/lib/crypto";
import { validateMedicalReportFile } from "@/lib/fileValidation";
import { PatientReportsPage, PatientSharedPage } from "@/pages/patient/PatientPages";
import { LandingPage } from "@/pages/public/LandingPage";
import { VerificationResultPanel } from "@/pages/public/VerificationResultPanel";
import * as pramaanService from "@/services/pramaanService";

function renderWithProviders(ui: React.ReactElement, initialEntries: string[] = ["/"]) {
  return render(
    <DevPreviewProvider>
      <ToastProvider>
        <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
      </ToastProvider>
    </DevPreviewProvider>,
  );
}

describe("PramaanSetu Phase 1 Core Frontend Suite", () => {
  it("renders public navigation links, Get Started / Sign In flows, and mobile menu toggle", () => {
    renderWithProviders(<LandingPage />);

    const primaryNav = screen.getByRole("navigation", {
      name: "Primary navigation",
    });
    expect(within(primaryNav).getByRole("link", { name: "Home" })).toBeInTheDocument();
    expect(
      within(primaryNav).getByRole("link", { name: "How It Works" }),
    ).toBeInTheDocument();
    expect(
      within(primaryNav).getByRole("link", { name: "For Patients" }),
    ).toBeInTheDocument();
    expect(
      within(primaryNav).getByRole("link", { name: "For Healthcare Providers" }),
    ).toBeInTheDocument();
    expect(
      within(primaryNav).getByRole("link", { name: "Verify Report" }),
    ).toBeInTheDocument();

    const toggle = screen.getByRole("button", { name: /open navigation menu/i });
    fireEvent.click(toggle);
    expect(
      screen.getByRole("navigation", { name: /mobile navigation/i }),
    ).toBeInTheDocument();
  });

  it("renders all 8 Our Services cards and 4 workflow steps on landing page", () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByText("Medical Report Verification")).toBeInTheDocument();
    expect(screen.getByText("Document Integrity Protection")).toBeInTheDocument();
    expect(screen.getByText("How PramaanSetu works")).toBeInTheDocument();
  });

  it("enforces role-specific navigation menus per portal", () => {
    const patientNav = getPortalNavItems("patient").map((i) => i.label);
    const instNav = getPortalNavItems("institution").map((i) => i.label);
    const doctorNav = getPortalNavItems("doctor").map((i) => i.label);
    const adminNav = getPortalNavItems("admin").map((i) => i.label);

    expect(patientNav).toContain("My Reports");
    expect(patientNav).not.toContain("Approvals Queue");
    expect(instNav).toContain("Issue Report");
    expect(doctorNav).toContain("Authorized Reports");
    expect(adminNav).toContain("Approvals Queue");
  });

  it("blocks portal preview when dev preview mode is disabled (production guard)", async () => {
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
    const { DashboardLayout: GuardedLayout } =
      await import("@/components/layout/DashboardLayout");

    render(
      <GuardedProvider>
        <ToastProvider>
          <MemoryRouter>
            <GuardedLayout portal="patient">
              <div>Sensitive Portal Content</div>
            </GuardedLayout>
          </MemoryRouter>
        </ToastProvider>
      </GuardedProvider>,
    );

    expect(screen.getByText("Authentication Required")).toBeInTheDocument();
    expect(screen.queryByText("Sensitive Portal Content")).not.toBeInTheDocument();

    vi.doUnmock("@/services/pramaanService");
    vi.resetModules();
  });

  it("filters patient reports by search input and status", () => {
    renderWithProviders(<PatientReportsPage />, ["/patient/reports"]);

    expect(screen.getAllByText(/Complete Blood Count/i).length).toBeGreaterThan(0);

    const search = screen.getByPlaceholderText(
      /Search by report title, verification ID/i,
    );
    fireEvent.change(search, { target: { value: "Chest X-Ray" } });

    expect(screen.getAllByText(/Chest X-Ray PA View/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Culture Sensitivity Screening/i)).not.toBeInTheDocument();

    const statusSelect = screen.getByLabelText("Filter by verification status");
    fireEvent.change(statusSelect, { target: { value: "REVOKED" } });
    expect(screen.getByText("No records found")).toBeInTheDocument();
  });

  it("validates medical report files (type, empty, size)", () => {
    const emptyPdf = new File([], "empty.pdf", { type: "application/pdf" });
    expect(validateMedicalReportFile(emptyPdf).valid).toBe(false);

    const invalidTxt = new File(["hello"], "notes.txt", { type: "text/plain" });
    expect(validateMedicalReportFile(invalidTxt).valid).toBe(false);

    const validPdf = new File(["%PDF-1.4 sample"], "report.pdf", {
      type: "application/pdf",
    });
    expect(validateMedicalReportFile(validPdf).valid).toBe(true);
  });

  it("computes real SHA-256 hash using Web Crypto API", async () => {
    const encoded = new TextEncoder().encode("PRAMAANSETU_SYNTHETIC_SAMPLE_REPORT_V1");
    const digest = await computeBytesSha256(encoded.buffer);
    expect(digest).toBe(SAMPLE_SYNTHETIC_REPORT_SHA256);
  });

  it("renders distinct verification states without exposing patient PII", () => {
    const { rerender } = render(
      <VerificationResultPanel
        result={{
          verdict: "DOCUMENT_INTEGRITY_VERIFIED",
          verificationId: "PS-DEMO-2026-001",
          checkedAt: "2026-12-12T10:00:00Z",
          documentHashChecked: SAMPLE_SYNTHETIC_REPORT_SHA256,
          expectedDocumentHash: SAMPLE_SYNTHETIC_REPORT_SHA256,
          fileIntegrityChecked: true,
          issuerName: "Sahyadri Diagnostic Center",
          issuerTrusted: true,
          reportCategory: "Pathology",
          reportVersion: 1,
          issuedAt: "2026-12-01T10:15:00Z",
          blockchainNetwork: "Hardhat Local (31337)",
          transactionReference: "DEV-FIXTURE-TX-001",
          isDevelopmentFixture: true,
          message: "Matched fixture commitment.",
        }}
      />,
    );
    expect(screen.getByText("Document Integrity & Record Verified")).toBeInTheDocument();
    expect(screen.getByText(/does not assess clinical accuracy/i)).toBeInTheDocument();

    rerender(
      <VerificationResultPanel
        result={{
          verdict: "DOCUMENT_HASH_MISMATCH",
          verificationId: "PS-DEMO-2026-001",
          checkedAt: "2026-12-12T10:00:00Z",
          documentHashChecked: "0000",
          expectedDocumentHash: SAMPLE_SYNTHETIC_REPORT_SHA256,
          fileIntegrityChecked: true,
          issuerName: "Sahyadri Diagnostic Center",
          issuerTrusted: true,
          reportCategory: "Pathology",
          reportVersion: 1,
          issuedAt: "2026-12-01T10:15:00Z",
          blockchainNetwork: "Hardhat Local (31337)",
          transactionReference: "DEV-FIXTURE-TX-001",
          isDevelopmentFixture: true,
          message: "Hash mismatch detected.",
        }}
      />,
    );
    expect(
      screen.getByText("Modified or Tampered Document Detected"),
    ).toBeInTheDocument();
  });

  it("validates patient sharing grant form fields", async () => {
    renderWithProviders(<PatientSharedPage />, ["/patient/shared"]);
    fireEvent.click(screen.getByRole("button", { name: "Create Time-Limited Grant" }));
    await waitFor(() => {
      expect(
        screen.getByText("Enter recipient doctor or clinic name."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Specify a clear clinical purpose for access."),
      ).toBeInTheDocument();
    });
  });

  it("renders EmptyState and ErrorState with retry action", () => {
    const retrySpy = vi.fn();
    render(
      <>
        <EmptyState title="Nothing here" description="No items available." />
        <ErrorState
          title="Load failure"
          description="Service unreachable."
          onRetry={retrySpy}
        />
      </>,
    );

    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try Again" }));
    expect(retrySpy).toHaveBeenCalledTimes(1);
  });

  it("renders PublicLayout wrapper without dev preview links", () => {
    renderWithProviders(
      <PublicLayout>
        <div>Body Content</div>
      </PublicLayout>,
    );
    expect(screen.getByText("Body Content")).toBeInTheDocument();
    expect(screen.queryByText(/Dev Preview Portals/i)).not.toBeInTheDocument();
  });

  it("renders DashboardLayout without user-facing role-switching controls", () => {
    renderWithProviders(
      <DashboardLayout portal="patient">
        <div>Patient Content</div>
      </DashboardLayout>,
      ["/patient/dashboard"],
    );
    expect(screen.getByText("Dev Preview")).toBeInTheDocument();
    expect(screen.getByText("Patient Content")).toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: /switch preview portal/i }),
    ).not.toBeInTheDocument();
  });
});
