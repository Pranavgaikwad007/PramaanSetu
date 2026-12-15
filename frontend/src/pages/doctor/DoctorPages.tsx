import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Clock,
  Download,
  Eye,
  FileCheck2,
  FolderLock,
  History,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { useOptionalAuth } from "@/app/useAuth";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import { DocumentPreviewModal } from "@/components/shared/DocumentPreviewModal";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { triggerBlobDownload } from "@/lib/downloadBlob";
import { formatDateTime, formatFileSize, formatShortDate } from "@/lib/fileValidation";
import { portalApi } from "@/services/portalApi";

export function DoctorDashboardPage() {
  const auth = useOptionalAuth();
  const doctorQuery = useQuery({
    queryKey: ["doctor-profile"],
    queryFn: portalApi.getMyDoctorProfile,
    enabled: Boolean(auth?.user),
    refetchInterval: 5000,
  });

  const authorizedQuery = useQuery({
    queryKey: ["doctor-authorized-reports"],
    queryFn: portalApi.getDoctorAuthorizedReports,
    enabled: Boolean(auth?.user),
    refetchInterval: 10000,
  });

  const requestsQuery = useQuery({
    queryKey: ["doctor-access-requests"],
    queryFn: portalApi.getAccessRequests,
    enabled: Boolean(auth?.user),
    refetchInterval: 10000,
  });

  const profile = doctorQuery.data ?? auth?.user?.doctor_profile ?? null;
  const verificationStatus = profile?.verification_status ?? "PENDING_VERIFICATION";
  const authorizedReports = authorizedQuery.data ?? [];
  const accessRequests = requestsQuery.data ?? [];
  const pendingCount = accessRequests.filter((r) => r.status === "PENDING").length;
  const approvedCount = accessRequests.filter((r) => r.status === "APPROVED").length;

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title={auth?.user ? `Welcome, ${auth.user.full_name}` : "Clinician Portal"}
        description="Verified medical registration and explicit patient consent govern access to patient records."
        breadcrumbs={[{ label: "Doctor" }, { label: "Dashboard" }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void doctorQuery.refetch();
                void authorizedQuery.refetch();
                void requestsQuery.refetch();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh Status
            </Button>
            <Link to="/doctor/request-access">
              <Button variant="royal" size="sm">
                <FolderLock className="h-4 w-4" />
                Request Access
              </Button>
            </Link>
          </>
        }
      />

      {doctorQuery.isError ? (
        <div className="mb-6">
          <ErrorState
            title="Unable to verify doctor profile status"
            description={
              doctorQuery.error instanceof Error
                ? doctorQuery.error.message
                : "Backend query failed."
            }
            onRetry={() => void doctorQuery.refetch()}
          />
        </div>
      ) : null}

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/12 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <Stethoscope className="h-5 w-5 text-royal" />
          <div>
            <p className="text-sm font-bold text-navy">
              Clinician Credential Verification Status
            </p>
            <p className="text-xs text-charcoal/70">
              {profile
                ? `${profile.specialization} • Reg: ${profile.medical_registration_number} (${profile.registering_council})`
                : "Loading registration credentials..."}
            </p>
          </div>
        </div>
        <StatusBadge status={verificationStatus} />
      </div>

      {verificationStatus !== "VERIFIED" ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Restricted Access Mode ({verificationStatus.replace(/_/g, " ")})
            </p>
            <p className="mt-0.5">
              Unverified doctors cannot view private patient medical reports or receive
              clinical consent grants until verified by a Super Administrator.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Authorized Reports"
          value={authorizedReports.length}
          hint="Active patient consent grants"
          icon={<FileCheck2 className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Pending Access Requests"
          value={pendingCount}
          hint="Awaiting patient consent"
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
        />
        <SummaryCard
          label="Approved Access Requests"
          value={approvedCount}
          hint="Consent decisions granted"
          icon={<UserCheck className="h-5 w-5" />}
          tone="royal"
        />
        <SummaryCard
          label="Verification Portal"
          value="Live"
          hint="Public SHA-256 check available"
          icon={<History className="h-5 w-5" />}
          tone="navy"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Authorized Patient Reports</CardTitle>
            <Link
              to="/doctor/authorized-reports"
              className="text-xs font-semibold text-royal hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {authorizedQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : authorizedReports.length === 0 ? (
              <EmptyState
                icon={<FileCheck2 className="h-6 w-6" />}
                title="No authorized patient reports"
                description={
                  verificationStatus === "VERIFIED"
                    ? "Zero patient medical reports are currently shared with your clinician account."
                    : "Complete administrator verification and obtain explicit patient consent before viewing records."
                }
              />
            ) : (
              <div className="space-y-3">
                {authorizedReports.map((r) => (
                  <Link
                    key={r.id}
                    to={`/doctor/authorized-reports/${r.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4 transition-colors hover:bg-periwinkle/20"
                  >
                    <div>
                      <p className="font-semibold text-navy">{r.report_title}</p>
                      <p className="text-xs text-charcoal/70">
                        Patient: {r.patient_name ?? "Patient"} • {r.verification_id}
                      </p>
                    </div>
                    <StatusBadge status={r.lifecycle_status} />
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Clinician Profile Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm text-charcoal/80">
            <p>
              <strong>Name:</strong> {auth?.user?.full_name ?? "—"}
            </p>
            <p>
              <strong>Email:</strong> {auth?.user?.email ?? "—"}
            </p>
            <p>
              <strong>Medical Registration:</strong>{" "}
              <span className="font-mono">
                {profile?.medical_registration_number ?? "—"}
              </span>
            </p>
            <p>
              <strong>Registering Council:</strong> {profile?.registering_council ?? "—"}
            </p>
            <p>
              <strong>Specialization:</strong> {profile?.specialization ?? "—"}
            </p>
            <p>
              <strong>Affiliated Facility:</strong>{" "}
              {profile?.affiliated_institution_name ?? "Independent / Not Specified"}
            </p>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function DoctorRequestAccessPage() {
  const auth = useOptionalAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [verificationId, setVerificationId] = useState("");
  const [purpose, setPurpose] = useState("");
  const [durationHours, setDurationHours] = useState(48);

  const doctorQuery = useQuery({
    queryKey: ["doctor-profile"],
    queryFn: portalApi.getMyDoctorProfile,
    enabled: Boolean(auth?.user),
  });

  const isVerified =
    (doctorQuery.data?.verification_status ??
      auth?.user?.doctor_profile?.verification_status) === "VERIFIED";

  const createMutation = useMutation({
    mutationFn: () =>
      portalApi.createAccessRequest({
        verificationId: verificationId.trim(),
        purpose: purpose.trim(),
        requestedDurationHours: durationHours,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["doctor-access-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-access-requests"] });
      showToast({
        variant: "success",
        title: "Access request submitted",
        description: `Consent request for ${created.verification_id ?? verificationId} sent to patient.`,
      });
      navigate("/doctor/access-requests");
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Access request failed",
        description: err instanceof Error ? err.message : "Could not submit request.",
      });
    },
  });

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Request Access to Patient Report"
        description="Submit a time-limited clinical consent request using the report's Verification ID."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Request Access" },
        ]}
      />

      {!isVerified ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            Administrator verification of your medical credentials is required before
            requesting patient consent.
          </p>
        </div>
      ) : null}

      <Card className="max-w-2xl">
        <CardContent className="p-6 sm:p-8">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
          >
            <div>
              <Label htmlFor="doc-req-vid">Report Verification ID</Label>
              <Input
                id="doc-req-vid"
                className="mt-1.5 font-mono uppercase"
                placeholder="e.g. PS-2026-ABCD-EFGH"
                value={verificationId}
                onChange={(e) => setVerificationId(e.target.value)}
                required
              />
            </div>

            <div>
              <Label htmlFor="doc-req-duration">Requested Access Window</Label>
              <Select
                id="doc-req-duration"
                className="mt-1.5"
                value={String(durationHours)}
                onChange={(e) => setDurationHours(Number(e.target.value))}
              >
                <option value="24">24 Hours</option>
                <option value="48">48 Hours</option>
                <option value="72">72 Hours (3 Days)</option>
                <option value="168">7 Days</option>
              </Select>
            </div>

            <div>
              <Label htmlFor="doc-req-purpose">Clinical Purpose</Label>
              <Textarea
                id="doc-req-purpose"
                className="mt-1.5"
                placeholder="Explain why clinical access is needed (visible to the patient)"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              variant="royal"
              disabled={
                !isVerified ||
                verificationId.trim().length < 4 ||
                purpose.trim().length < 5 ||
                createMutation.isPending
              }
            >
              <FolderLock className="h-4 w-4" />
              {createMutation.isPending
                ? "Submitting..."
                : "Send Patient Consent Request"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}

export function DoctorAccessRequestsPage() {
  const auth = useOptionalAuth();
  const requestsQuery = useQuery({
    queryKey: ["doctor-access-requests"],
    queryFn: portalApi.getAccessRequests,
    enabled: Boolean(auth?.user),
    refetchInterval: 5000,
  });

  const items = requestsQuery.data ?? [];

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Access Request History"
        description="Track patient consent approvals, declines, and active authorization durations."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Access Requests" },
        ]}
        actions={
          <Link to="/doctor/request-access">
            <Button variant="royal" size="sm">
              <FolderLock className="h-4 w-4" />
              New Access Request
            </Button>
          </Link>
        }
      />
      {requestsQuery.isLoading ? (
        <Skeleton className="h-44 w-full" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-6 w-6" />}
          title="No clinician access requests yet"
          description="Submit a request using a report's Verification ID to ask for explicit patient consent."
        />
      ) : (
        <div className="space-y-3">
          {items.map((req) => (
            <Card key={req.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-bold text-navy">
                      Patient: {req.patient_name}
                    </p>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="mt-1 text-xs text-charcoal/75">
                    {req.report_title ?? "Medical Report"} •{" "}
                    <span className="font-mono">
                      {req.verification_id ?? "Pending consent"}
                    </span>{" "}
                    • Requested {req.requested_duration_hours}h
                  </p>
                  <p className="mt-1 text-xs text-charcoal/70">{req.purpose}</p>
                </div>
                {req.status === "APPROVED" && req.report_id ? (
                  <Link to={`/doctor/authorized-reports/${req.report_id}`}>
                    <Button variant="teal" size="sm">
                      Open Report
                    </Button>
                  </Link>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function DoctorAuthorizedReportsPage() {
  const auth = useOptionalAuth();
  const authorizedQuery = useQuery({
    queryKey: ["doctor-authorized-reports"],
    queryFn: portalApi.getDoctorAuthorizedReports,
    enabled: Boolean(auth?.user),
    refetchInterval: 10000,
  });
  const reports = authorizedQuery.data ?? [];

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Authorized Medical Reports"
        description="Reports strictly shared with you via active non-expired patient consent grants."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Authorized Reports" },
        ]}
      />

      {authorizedQuery.isLoading ? (
        <Skeleton className="h-44 w-full" />
      ) : authorizedQuery.isError ? (
        <ErrorState
          title="Unable to fetch authorized reports"
          description={
            authorizedQuery.error instanceof Error
              ? authorizedQuery.error.message
              : "Backend request failed."
          }
          onRetry={() => void authorizedQuery.refetch()}
        />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FileCheck2 className="h-6 w-6" />}
          title="Zero authorized patient reports"
          description="Only reports explicitly authorized for your clinician account by the patient appear here."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-bold text-navy">
                      {r.report_title}
                    </p>
                    <StatusBadge status={r.lifecycle_status} />
                  </div>
                  <p className="mt-1 text-xs text-charcoal/75">
                    Patient:{" "}
                    <span className="font-semibold text-navy">
                      {r.patient_name ?? "Patient"}
                    </span>{" "}
                    • {r.institution_name ?? "Healthcare Institution"} •{" "}
                    {formatShortDate(r.report_date)}
                  </p>
                  <p className="mt-0.5 font-mono text-xs text-royal">
                    {r.verification_id}
                    {r.grant_expires_at
                      ? ` • Consent expires ${formatDateTime(r.grant_expires_at)}`
                      : ""}
                  </p>
                </div>
                <Link to={`/doctor/authorized-reports/${r.id}`}>
                  <Button variant="royal" size="sm">
                    Inspect Report
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function DoctorAuthorizedReportDetailPage() {
  const { reportId } = useParams();
  const { showToast } = useToast();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);

  const reportQuery = useQuery({
    queryKey: ["doctor-report-detail", reportId],
    queryFn: () => portalApi.getReportDetail(reportId ?? ""),
    enabled: Boolean(reportId),
  });

  const handleOpenDocument = async (download: boolean) => {
    if (!reportId || !reportQuery.data) return;
    setIsLoadingFile(true);
    try {
      const { blob, filename } = await portalApi.getReportDocumentBlob(
        reportId,
        download,
      );
      const name =
        filename ?? reportQuery.data.current_version?.original_filename ?? "report.pdf";
      if (download) {
        triggerBlobDownload(blob, name);
      } else {
        const mime =
          reportQuery.data.current_version?.mime_type ?? (blob.type || "application/pdf");
        setPreviewFile(new File([blob], name, { type: mime }));
        setPreviewOpen(true);
      }
    } catch (err) {
      showToast({
        variant: "error",
        title: "Access denied or decryption failed",
        description: err instanceof Error ? err.message : "Could not retrieve report.",
      });
    } finally {
      setIsLoadingFile(false);
    }
  };

  if (reportQuery.isLoading) {
    return (
      <DashboardLayout portal="doctor">
        <Skeleton className="h-64 w-full" />
      </DashboardLayout>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <DashboardLayout portal="doctor">
        <ErrorState
          title="Unable to access report"
          description={
            reportQuery.error instanceof Error
              ? reportQuery.error.message
              : "Consent may have been revoked or expired."
          }
          onRetry={() => void reportQuery.refetch()}
        />
      </DashboardLayout>
    );
  }

  const report = reportQuery.data;
  const canDownload = report.can_download !== false;

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title={report.report_title}
        description={`Patient: ${report.patient_name ?? "Patient"} • Issued by ${report.institution_name ?? "Healthcare Institution"}`}
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Authorized Reports", to: "/doctor/authorized-reports" },
          { label: report.verification_id },
        ]}
        actions={
          <>
            <Button
              variant="royal"
              size="sm"
              disabled={isLoadingFile}
              onClick={() => void handleOpenDocument(false)}
            >
              <Eye className="h-4 w-4" />
              View Encrypted Report
            </Button>
            {canDownload ? (
              <Button
                variant="outline"
                size="sm"
                disabled={isLoadingFile}
                onClick={() => void handleOpenDocument(true)}
              >
                <Download className="h-4 w-4" />
                Download
              </Button>
            ) : (
              <span className="rounded-full bg-cloud px-3 py-1.5 text-xs font-semibold text-charcoal/70">
                View-Only Consent
              </span>
            )}
            <Link to={`/verify/${report.verification_id}`}>
              <Button variant="teal" size="sm">
                <ShieldCheck className="h-4 w-4" />
                Verify Integrity
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Report & Consent Metadata</CardTitle>
            <StatusBadge status={report.lifecycle_status} />
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-cloud p-3">
                <dt className="text-xs text-charcoal/60">Verification ID</dt>
                <dd className="mt-1 font-mono font-semibold text-navy">
                  {report.verification_id}
                </dd>
              </div>
              <div className="rounded-xl bg-cloud p-3">
                <dt className="text-xs text-charcoal/60">Consent Window Ends</dt>
                <dd className="mt-1 text-xs font-semibold text-navy">
                  {report.grant_expires_at
                    ? formatDateTime(report.grant_expires_at)
                    : "Active"}
                </dd>
              </div>
            </dl>
            {report.current_version ? (
              <div className="rounded-xl bg-cloud p-3.5 text-xs">
                <p className="font-semibold text-navy">
                  Version {report.current_version.version_number} (
                  {formatFileSize(report.current_version.file_size_bytes)}) SHA-256
                </p>
                <p className="mt-1 break-all font-mono text-charcoal/80">
                  {report.current_version.document_sha256}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Version History</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityTimeline
              items={(report.versions ?? []).map((v) => ({
                id: v.id,
                title: `Version ${v.version_number}`,
                detail: v.correction_note ?? v.original_filename,
                timestamp: v.created_at,
                status: v.version_status,
              }))}
            />
          </CardContent>
        </Card>
      </div>

      <DocumentPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={report.report_title}
        localFile={previewFile}
        mimeType={report.current_version?.mime_type}
        fileSizeBytes={report.current_version?.file_size_bytes}
        verificationId={report.verification_id}
        lifecycleStatus={report.lifecycle_status}
      />
    </DashboardLayout>
  );
}

export function DoctorVerificationHistoryPage() {
  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Public Report Verification"
        description="Verify any report's cryptographic SHA-256 fingerprint and issuer authorization without requesting patient PII."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Verify Report" },
        ]}
        actions={
          <Link to="/verify">
            <Button variant="royal" size="sm">
              <ShieldCheck className="h-4 w-4" />
              Open Public Verification Portal
            </Button>
          </Link>
        }
      />
      <EmptyState
        icon={<History className="h-6 w-6" />}
        title="Launch the Cryptographic Verifier"
        description="Use the Public Verification Portal with a Verification ID, PDF copy, or QR scan to validate report integrity anytime."
      />
    </DashboardLayout>
  );
}
