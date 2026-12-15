import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "@/app/AuthContext";
import { DevPreviewProvider } from "@/app/DevPreviewContext";
import { ProtectedPortalRoute } from "@/components/layout/ProtectedPortalRoute";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { Skeleton } from "@/components/ui/States";
import { ToastProvider } from "@/components/ui/ToastProvider";

const LandingPage = lazy(() =>
  import("@/pages/public/LandingPage").then((m) => ({ default: m.LandingPage })),
);
const GetStartedPage = lazy(() =>
  import("@/pages/public/PortalSelectionPages").then((m) => ({
    default: m.GetStartedPage,
  })),
);
const SignInSelectorPage = lazy(() =>
  import("@/pages/public/PortalSelectionPages").then((m) => ({
    default: m.SignInSelectorPage,
  })),
);
const VerifyPage = lazy(() =>
  import("@/pages/public/VerifyPage").then((m) => ({ default: m.VerifyPage })),
);
const AboutPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.AboutPage })),
);
const HowItWorksPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.HowItWorksPage })),
);
const ForPatientsPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.ForPatientsPage })),
);
const ForProvidersPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.ForProvidersPage })),
);
const ContactPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.ContactPage })),
);
const PrivacyPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.TermsPage })),
);
const ShareTokenPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.ShareTokenPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/public/PublicPages").then((m) => ({ default: m.NotFoundPage })),
);

// Development-only portal preview directory
const DevPortalsPage = lazy(() =>
  import("@/pages/dev/DevPortalsPage").then((m) => ({ default: m.DevPortalsPage })),
);

// Shared Auth Callbacks
const ResetPasswordPage = lazy(() =>
  import("@/pages/auth/AuthPages").then((m) => ({ default: m.ResetPasswordPage })),
);
const VerifyEmailPage = lazy(() =>
  import("@/pages/auth/AuthPages").then((m) => ({ default: m.VerifyEmailPage })),
);

// Separate Role-Specific Auth Pages
const PatientLoginPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({ default: m.PatientLoginPage })),
);
const PatientRegisterPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.PatientRegisterPage,
  })),
);
const PatientForgotPasswordPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.PatientForgotPasswordPage,
  })),
);

const DoctorLoginPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({ default: m.DoctorLoginPage })),
);
const DoctorRegisterPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({ default: m.DoctorRegisterPage })),
);
const DoctorForgotPasswordPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.DoctorForgotPasswordPage,
  })),
);
const DoctorPendingVerificationPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.DoctorPendingVerificationPage,
  })),
);

const InstitutionLoginPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.InstitutionLoginPage,
  })),
);
const InstitutionRegisterPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.InstitutionRegisterPage,
  })),
);
const InstitutionForgotPasswordPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.InstitutionForgotPasswordPage,
  })),
);
const InstitutionPendingApprovalPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({
    default: m.InstitutionPendingApprovalPage,
  })),
);

const AdminLoginPage = lazy(() =>
  import("@/pages/auth/RoleAuthPages").then((m) => ({ default: m.AdminLoginPage })),
);

// Common Portal Pages
const PortalNotificationsPage = lazy(() =>
  import("@/components/shared/PortalCommonPages").then((m) => ({
    default: m.PortalNotificationsPage,
  })),
);
const PortalSettingsPage = lazy(() =>
  import("@/components/shared/PortalCommonPages").then((m) => ({
    default: m.PortalSettingsPage,
  })),
);

// Patient Portal
const PatientDashboardPage = lazy(() =>
  import("@/pages/patient/PatientPages").then((m) => ({
    default: m.PatientDashboardPage,
  })),
);
const PatientReportsPage = lazy(() =>
  import("@/pages/patient/PatientPages").then((m) => ({
    default: m.PatientReportsPage,
  })),
);
const PatientRequestReportPage = lazy(() =>
  import("@/pages/patient/PatientRequestReportPage").then((m) => ({
    default: m.PatientRequestReportPage,
  })),
);
const PatientReportDetailPage = lazy(() =>
  import("@/pages/patient/PatientPages").then((m) => ({
    default: m.PatientReportDetailPage,
  })),
);
const PatientSharedPage = lazy(() =>
  import("@/pages/patient/PatientPages").then((m) => ({
    default: m.PatientSharedPage,
  })),
);
const PatientAccessRequestsPage = lazy(() =>
  import("@/pages/patient/PatientPages").then((m) => ({
    default: m.PatientAccessRequestsPage,
  })),
);
const PatientActivityPage = lazy(() =>
  import("@/pages/patient/PatientPages").then((m) => ({
    default: m.PatientActivityPage,
  })),
);

// Institution Portal
const InstitutionDashboardPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionDashboardPage,
  })),
);
const InstitutionPatientsPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionPatientsPage,
  })),
);
const InstitutionRequestsPage = lazy(() =>
  import("@/pages/institution/InstitutionRequestsPage").then((m) => ({
    default: m.InstitutionRequestsPage,
  })),
);
const InstitutionPatientDetailPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionPatientDetailPage,
  })),
);
const InstitutionReportsPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionReportsPage,
  })),
);
const InstitutionIssueReportPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionIssueReportPage,
  })),
);
const InstitutionReportDetailPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionReportDetailPage,
  })),
);
const InstitutionTransactionsPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionTransactionsPage,
  })),
);
const InstitutionTeamPage = lazy(() =>
  import("@/pages/institution/InstitutionPages").then((m) => ({
    default: m.InstitutionTeamPage,
  })),
);

// Doctor Portal
const DoctorDashboardPage = lazy(() =>
  import("@/pages/doctor/DoctorPages").then((m) => ({
    default: m.DoctorDashboardPage,
  })),
);
const DoctorRequestAccessPage = lazy(() =>
  import("@/pages/doctor/DoctorPages").then((m) => ({
    default: m.DoctorRequestAccessPage,
  })),
);
const DoctorAccessRequestsPage = lazy(() =>
  import("@/pages/doctor/DoctorPages").then((m) => ({
    default: m.DoctorAccessRequestsPage,
  })),
);
const DoctorAuthorizedReportsPage = lazy(() =>
  import("@/pages/doctor/DoctorPages").then((m) => ({
    default: m.DoctorAuthorizedReportsPage,
  })),
);
const DoctorAuthorizedReportDetailPage = lazy(() =>
  import("@/pages/doctor/DoctorPages").then((m) => ({
    default: m.DoctorAuthorizedReportDetailPage,
  })),
);
const DoctorVerificationHistoryPage = lazy(() =>
  import("@/pages/doctor/DoctorPages").then((m) => ({
    default: m.DoctorVerificationHistoryPage,
  })),
);

// Super Admin Portal
const AdminDashboardPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminDashboardPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({ default: m.AdminUsersPage })),
);
const AdminInstitutionsPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminInstitutionsPage,
  })),
);
const AdminInstitutionDetailPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminInstitutionDetailPage,
  })),
);
const AdminApprovalsPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminApprovalsPage,
  })),
);
const AdminReportsMonitorPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminReportsMonitorPage,
  })),
);
const AdminTransactionsPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminTransactionsPage,
  })),
);
const AdminAuditLogsPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminAuditLogsPage,
  })),
);
const AdminSecurityPage = lazy(() =>
  import("@/pages/admin/AdminPages").then((m) => ({
    default: m.AdminSecurityPage,
  })),
);

const queryClient = new QueryClient();

function PageLoadingFallback() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-8">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/get-started" element={<GetStartedPage />} />
        <Route path="/sign-in" element={<SignInSelectorPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/for-patients" element={<ForPatientsPage />} />
        <Route path="/for-providers" element={<ForProvidersPage />} />
        <Route path="/verify" element={<VerifyPage />} />
        <Route path="/verify/:verificationId" element={<VerifyPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/share/:token" element={<ShareTokenPage />} />

        {/* Development-only Portal Preview Directory */}
        <Route path="/dev/portals" element={<DevPortalsPage />} />

        {/* Role-Specific Authentication Routes (outside DashboardLayout) */}
        <Route path="/patient/login" element={<PatientLoginPage />} />
        <Route path="/patient/register" element={<PatientRegisterPage />} />
        <Route path="/patient/forgot-password" element={<PatientForgotPasswordPage />} />

        <Route path="/doctor/login" element={<DoctorLoginPage />} />
        <Route path="/doctor/register" element={<DoctorRegisterPage />} />
        <Route path="/doctor/forgot-password" element={<DoctorForgotPasswordPage />} />
        <Route
          path="/doctor/pending-verification"
          element={<DoctorPendingVerificationPage />}
        />

        <Route path="/institution/login" element={<InstitutionLoginPage />} />
        <Route path="/institution/register" element={<InstitutionRegisterPage />} />
        <Route
          path="/institution/forgot-password"
          element={<InstitutionForgotPasswordPage />}
        />
        <Route
          path="/institution/pending-approval"
          element={<InstitutionPendingApprovalPage />}
        />

        <Route path="/admin/login" element={<AdminLoginPage />} />

        {/* Shared Auth Callback Routes & Compatibility Redirects */}
        <Route path="/auth/verify-email" element={<VerifyEmailPage />} />
        <Route path="/auth/reset-password" element={<ResetPasswordPage />} />
        <Route path="/auth/login" element={<Navigate to="/sign-in" replace />} />
        <Route path="/auth/register" element={<Navigate to="/get-started" replace />} />
        <Route
          path="/auth/select-role"
          element={<Navigate to="/get-started" replace />}
        />
        <Route
          path="/auth/forgot-password"
          element={<Navigate to="/patient/forgot-password" replace />}
        />
        <Route
          path="/auth/institution-onboarding"
          element={<Navigate to="/institution/register" replace />}
        />
        <Route
          path="/auth/pending-approval"
          element={<Navigate to="/institution/pending-approval" replace />}
        />

        {/* Patient Portal */}
        <Route
          path="/patient/dashboard"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientDashboardPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/reports"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientReportsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/request-report"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientRequestReportPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/reports/:reportId"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientReportDetailPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/shared"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientSharedPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/access-requests"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientAccessRequestsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/activity"
          element={
            <ProtectedPortalRoute portal="patient">
              <PatientActivityPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/notifications"
          element={
            <ProtectedPortalRoute portal="patient">
              <PortalNotificationsPage portal="patient" />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/patient/settings"
          element={
            <ProtectedPortalRoute portal="patient">
              <PortalSettingsPage portal="patient" />
            </ProtectedPortalRoute>
          }
        />

        {/* Institution Portal */}
        <Route
          path="/institution/dashboard"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionDashboardPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/patients"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionPatientsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/requests"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionRequestsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/patients/:patientId"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionPatientDetailPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/reports"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionReportsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/reports/new"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionIssueReportPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/reports/:reportId"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionReportDetailPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/transactions"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionTransactionsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/team"
          element={
            <ProtectedPortalRoute portal="institution">
              <InstitutionTeamPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/notifications"
          element={
            <ProtectedPortalRoute portal="institution">
              <PortalNotificationsPage portal="institution" />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/institution/settings"
          element={
            <ProtectedPortalRoute portal="institution">
              <PortalSettingsPage portal="institution" />
            </ProtectedPortalRoute>
          }
        />

        {/* Doctor Portal */}
        <Route
          path="/doctor/dashboard"
          element={
            <ProtectedPortalRoute portal="doctor">
              <DoctorDashboardPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/request-access"
          element={
            <ProtectedPortalRoute portal="doctor">
              <DoctorRequestAccessPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/access-requests"
          element={
            <ProtectedPortalRoute portal="doctor">
              <DoctorAccessRequestsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/authorized-reports"
          element={
            <ProtectedPortalRoute portal="doctor">
              <DoctorAuthorizedReportsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/authorized-reports/:reportId"
          element={
            <ProtectedPortalRoute portal="doctor">
              <DoctorAuthorizedReportDetailPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/verification-history"
          element={
            <ProtectedPortalRoute portal="doctor">
              <DoctorVerificationHistoryPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/notifications"
          element={
            <ProtectedPortalRoute portal="doctor">
              <PortalNotificationsPage portal="doctor" />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/doctor/settings"
          element={
            <ProtectedPortalRoute portal="doctor">
              <PortalSettingsPage portal="doctor" />
            </ProtectedPortalRoute>
          }
        />

        {/* Super Admin Portal */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminDashboardPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminUsersPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/institutions"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminInstitutionsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/institutions/:institutionId"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminInstitutionDetailPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/approvals"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminApprovalsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/reports"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminReportsMonitorPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/transactions"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminTransactionsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminAuditLogsPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/security"
          element={
            <ProtectedPortalRoute portal="admin">
              <AdminSecurityPage />
            </ProtectedPortalRoute>
          }
        />
        <Route
          path="/admin/settings"
          element={
            <ProtectedPortalRoute portal="admin">
              <PortalSettingsPage portal="admin" />
            </ProtectedPortalRoute>
          }
        />

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <DevPreviewProvider>
            <ToastProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </ToastProvider>
          </DevPreviewProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
