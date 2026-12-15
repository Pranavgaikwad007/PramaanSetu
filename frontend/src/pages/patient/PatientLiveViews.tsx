import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  FileText,
  Info,
  RefreshCw,
  Share2,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import { DocumentPreviewModal } from "@/components/shared/DocumentPreviewModal";
import { PageHeader } from "@/components/shared/PageHeader";
import { QrCodeDisplay } from "@/components/shared/QrCodeDisplay";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Label, Select } from "@/components/ui/FormControls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { triggerBlobDownload } from "@/lib/downloadBlob";
import { formatDateTime, formatFileSize, formatShortDate } from "@/lib/fileValidation";
import { portalApi } from "@/services/portalApi";
import type { AuthenticatedUserSummary } from "@/types/api";

export function PatientDashboardLive({ user }: { user: AuthenticatedUserSummary }) {
  const reportsQuery = useQuery({
    queryKey: ["patient-reports"],
    queryFn: portalApi.getMyPatientReports,
    refetchInterval: 10000,
  });

  const requestsQuery = useQuery({
    queryKey: ["patient-report-requests"],
    queryFn: portalApi.getMyReportRequests,
    refetchInterval: 5000,
  });

  const sharesQuery = useQuery({
    queryKey: ["patient-shares"],
    queryFn: portalApi.getMyShares,
    refetchInterval: 10000,
  });

  const accessRequestsQuery = useQuery({
    queryKey: ["patient-access-requests"],
    queryFn: portalApi.getAccessRequests,
    refetchInterval: 5000,
  });

  const auditQuery = useQuery({
    queryKey: ["patient-audit-events"],
    queryFn: () => portalApi.getAuditEvents(1, 5),
    refetchInterval: 10000,
  });

  const reports = reportsQuery.data ?? [];
  const requests = requestsQuery.data ?? [];
  const shares = sharesQuery.data ?? [];
  const accessRequests = accessRequestsQuery.data ?? [];
  const auditItems = auditQuery.data?.items ?? [];

  const openRequestsCount = requests.filter(
    (r) => r.status === "PENDING" || r.status === "PROCESSING",
  ).length;
  const activeSharesCount = shares.filter((s) => s.status === "ACTIVE").length;
  const pendingDoctorRequestsCount = accessRequests.filter(
    (a) => a.status === "PENDING",
  ).length;

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title={`Welcome, ${user.full_name}`}
        description={
          user.patient_profile
            ? `Patient Reference: ${user.patient_profile.patient_reference_code} • Manage report requests and verified medical records.`
            : "Manage report requests and verified medical records."
        }
        breadcrumbs={[{ label: "Patient" }, { label: "Dashboard" }]}
        actions={
          <>
            <Link to="/patient/request-report">
              <Button variant="royal" size="sm">
                <FilePlus2 className="h-4 w-4" />
                Request Report
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void reportsQuery.refetch();
                void requestsQuery.refetch();
                void sharesQuery.refetch();
                void accessRequestsQuery.refetch();
                void auditQuery.refetch();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
          </>
        }
      />

      {reportsQuery.isError || requestsQuery.isError ? (
        <div className="mb-6">
          <ErrorState
            title="Unable to load patient dashboard data"
            description="Check backend API connectivity and try again."
            onRetry={() => {
              void reportsQuery.refetch();
              void requestsQuery.refetch();
            }}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="My Reports"
          value={reports.length}
          hint="Encrypted records issued to you"
          icon={<FileText className="h-5 w-5" />}
          tone="royal"
        />
        <SummaryCard
          label="Open Report Requests"
          value={openRequestsCount}
          hint={`${requests.length} total requests sent`}
          icon={<FilePlus2 className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Active Doctor Shares"
          value={activeSharesCount}
          hint={`${shares.length} total consent grants`}
          icon={<Share2 className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Pending Doctor Requests"
          value={pendingDoctorRequestsCount}
          hint="Awaiting your consent decision"
          icon={<UserCheck className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Report Request History ({requests.length})</CardTitle>
            <Link
              to="/patient/request-report"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Request New Report
            </Link>
          </CardHeader>
          <CardContent>
            {requestsQuery.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : requests.length === 0 ? (
              <EmptyState
                icon={<FilePlus2 className="h-6 w-6" />}
                title="No report requests yet"
                description="Need a diagnostic report from an approved hospital or lab? Submit a request directly."
                actionLabel="Request a Report"
                onAction={() => {
                  window.location.href = "/patient/request-report";
                }}
              />
            ) : (
              <div className="space-y-3">
                {requests.slice(0, 5).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4"
                  >
                    <div>
                      <p className="font-display text-sm font-bold text-navy">
                        {req.report_type}
                      </p>
                      <p className="mt-0.5 text-xs text-charcoal/70">
                        {req.institution_name} • Test Date:{" "}
                        {formatShortDate(req.test_date)}
                      </p>
                      {req.status_note ? (
                        <p className="mt-1 text-[11px] text-charcoal/65">
                          Note: {req.status_note}
                        </p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={req.status} />
                      {req.linked_report_id ? (
                        <Link to={`/patient/reports/${req.linked_report_id}`}>
                          <Button variant="outline" size="sm">
                            Open Report
                          </Button>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>My Medical Reports ({reports.length})</CardTitle>
              <Link
                to="/patient/reports"
                className="text-xs font-semibold text-royal hover:underline"
              >
                View All
              </Link>
            </CardHeader>
            <CardContent>
              {reports.length === 0 ? (
                <p className="text-sm text-charcoal/65">
                  Zero medical reports have been issued to your account yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {reports.slice(0, 3).map((r) => (
                    <Link
                      key={r.id}
                      to={`/patient/reports/${r.id}`}
                      className="flex items-center justify-between rounded-xl bg-cloud p-3 text-xs transition-colors hover:bg-periwinkle/25"
                    >
                      <div>
                        <p className="font-semibold text-navy">{r.report_title}</p>
                        <p className="font-mono text-[11px] text-charcoal/60">
                          {r.verification_id}
                        </p>
                      </div>
                      <StatusBadge status={r.lifecycle_status} />
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Account Activity</CardTitle>
            </CardHeader>
            <CardContent>
              {auditItems.length === 0 ? (
                <p className="text-sm text-charcoal/65">No activity recorded yet.</p>
              ) : (
                <ActivityTimeline
                  items={auditItems.map((ev) => ({
                    id: ev.id,
                    title: ev.action.replace(/_/g, " "),
                    detail: `${ev.resource_type} • ${ev.outcome}`,
                    timestamp: ev.created_at,
                    status: ev.outcome,
                  }))}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

export function PatientReportsLive() {
  const { showToast } = useToast();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const reportsQuery = useQuery({
    queryKey: ["patient-reports"],
    queryFn: portalApi.getMyPatientReports,
    refetchInterval: 10000,
  });

  const reports = reportsQuery.data ?? [];

  const handleQuickDownload = async (reportId: string, defaultName: string) => {
    setDownloadingId(reportId);
    try {
      const { blob, filename } = await portalApi.getReportDocumentBlob(reportId, true);
      triggerBlobDownload(blob, filename ?? defaultName);
    } catch (err) {
      showToast({
        variant: "error",
        title: "Download failed",
        description: err instanceof Error ? err.message : "Could not download file.",
      });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="My Medical Reports"
        description="Verified encrypted medical reports issued directly to your PramaanSetu patient identity."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "My Reports" },
        ]}
        actions={
          <Link to="/patient/request-report">
            <Button variant="royal" size="sm">
              <FilePlus2 className="h-4 w-4" />
              Request Report
            </Button>
          </Link>
        }
      />

      {reportsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : reportsQuery.isError ? (
        <ErrorState
          title="Unable to load your reports"
          description={
            reportsQuery.error instanceof Error
              ? reportsQuery.error.message
              : "Backend query failed."
          }
          onRetry={() => void reportsQuery.refetch()}
        />
      ) : reports.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No issued medical reports yet (0)"
          description="Your report vault starts empty. Request a report from an approved hospital or diagnostic lab, and issued records will appear here once uploaded."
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
                  <p className="mt-1 text-xs text-charcoal/70">
                    {r.institution_name ?? "Healthcare Institution"} • {r.report_category}{" "}
                    • {formatShortDate(r.report_date)}
                  </p>
                  <p className="mt-1 font-mono text-xs text-royal">{r.verification_id}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/patient/reports/${r.id}`}>
                    <Button variant="outline" size="sm">
                      Open Details
                    </Button>
                  </Link>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloadingId === r.id}
                    onClick={() =>
                      void handleQuickDownload(
                        r.id,
                        r.current_version?.original_filename ?? "medical-report.pdf",
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                  <Link to={`/patient/shared?reportId=${r.id}`}>
                    <Button variant="royal" size="sm">
                      <Share2 className="h-3.5 w-3.5" />
                      Share
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function PatientReportDetailLive() {
  const { reportId } = useParams();
  const { showToast } = useToast();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);

  const reportQuery = useQuery({
    queryKey: ["patient-report-detail", reportId],
    queryFn: () => portalApi.getReportDetail(reportId ?? ""),
    enabled: Boolean(reportId),
  });

  const handleOpenDocument = async (download: boolean) => {
    if (!reportId || !reportQuery.data) return;
    setIsLoadingDoc(true);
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
        title: "Unable to decrypt report document",
        description: err instanceof Error ? err.message : "Retrieval failed.",
      });
    } finally {
      setIsLoadingDoc(false);
    }
  };

  if (reportQuery.isLoading) {
    return (
      <DashboardLayout portal="patient">
        <Skeleton className="h-64 w-full" />
      </DashboardLayout>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <DashboardLayout portal="patient">
        <ErrorState
          title="Unable to load medical report"
          description={
            reportQuery.error instanceof Error
              ? reportQuery.error.message
              : "Report not found."
          }
          onRetry={() => void reportQuery.refetch()}
        />
      </DashboardLayout>
    );
  }

  const report = reportQuery.data;

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title={report.report_title}
        description={`${report.institution_name ?? "Healthcare Institution"} • Issued ${formatShortDate(report.report_date)}`}
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "My Reports", to: "/patient/reports" },
          { label: report.verification_id },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isLoadingDoc}
              onClick={() => void handleOpenDocument(false)}
            >
              <Eye className="h-4 w-4" />
              View PDF / Image
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isLoadingDoc}
              onClick={() => void handleOpenDocument(true)}
            >
              <Download className="h-4 w-4" />
              Download
            </Button>
            <Link to={`/patient/shared?reportId=${report.id}`}>
              <Button variant="royal" size="sm">
                <Share2 className="h-4 w-4" />
                Share Report
              </Button>
            </Link>
            <Link to={`/verify/${report.verification_id}`}>
              <Button variant="teal" size="sm">
                <ShieldCheck className="h-4 w-4" />
                Verify
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Document Integrity & Registration Details</CardTitle>
              <div className="flex items-center gap-2">
                <StatusBadge status={report.lifecycle_status} />
                {report.current_version ? (
                  <StatusBadge status={report.current_version.anchor_status} />
                ) : null}
              </div>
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
                  <dt className="text-xs text-charcoal/60">Current Version</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    v{report.current_version?.version_number ?? 1}
                    {report.current_version
                      ? ` • ${formatFileSize(report.current_version.file_size_bytes)}`
                      : ""}
                  </dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Issuing Institution</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    {report.institution_name ?? "Healthcare Institution"}
                  </dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Issuer Reference</dt>
                  <dd className="mt-1 font-mono text-navy">
                    {report.reference_number ?? "Not specified"}
                  </dd>
                </div>
              </dl>

              {report.current_version ? (
                <div className="rounded-xl bg-cloud p-3.5 text-xs">
                  <p className="font-semibold text-navy">Cryptographic SHA-256 Digest</p>
                  <p className="mt-1 break-all font-mono text-charcoal/80">
                    {report.current_version.document_sha256}
                  </p>
                  <p className="mt-2 font-semibold text-navy">
                    Privacy Commitment Hash (Zero-PII)
                  </p>
                  <p className="mt-1 break-all font-mono text-charcoal/70">
                    {report.current_version.onchain_commitment_hex}
                  </p>
                </div>
              ) : null}

              {report.revocation_reason ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
                  <strong>Revocation Reason:</strong> {report.revocation_reason}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Version History</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline
                items={(report.versions ?? []).map((v) => ({
                  id: v.id,
                  title: `Version ${v.version_number} (${v.original_filename})`,
                  detail:
                    v.correction_note ?? `SHA-256: ${v.document_sha256.slice(0, 20)}...`,
                  timestamp: v.created_at,
                  status: v.version_status,
                }))}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <QrCodeDisplay verificationId={report.verification_id} />
        </div>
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

export function PatientSharedLive() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const initialReportId = searchParams.get("reportId") ?? "";
  const [selectedReportId, setSelectedReportId] = useState(initialReportId);
  const [selectedDoctorId, setSelectedDoctorId] = useState("");
  const [durationHours, setDurationHours] = useState(24);
  const [canDownload, setCanDownload] = useState(true);

  useEffect(() => {
    if (initialReportId) setSelectedReportId(initialReportId);
  }, [initialReportId]);

  const reportsQuery = useQuery({
    queryKey: ["patient-reports"],
    queryFn: portalApi.getMyPatientReports,
  });

  const doctorsQuery = useQuery({
    queryKey: ["approved-doctors"],
    queryFn: portalApi.getApprovedDoctors,
  });

  const sharesQuery = useQuery({
    queryKey: ["patient-shares"],
    queryFn: portalApi.getMyShares,
    refetchInterval: 5000,
  });

  const createShareMutation = useMutation({
    mutationFn: () =>
      portalApi.createDoctorShare({
        reportId: selectedReportId,
        doctorUserId: selectedDoctorId,
        durationHours,
        canDownload,
      }),
    onSuccess: (grant) => {
      void queryClient.invalidateQueries({ queryKey: ["patient-shares"] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-authorized-reports"] });
      showToast({
        variant: "success",
        title: "Consent grant activated",
        description: `${grant.grantee_name ?? "Doctor"} can access '${grant.report_title}' until ${formatDateTime(grant.expires_at)}.`,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Unable to share report",
        description: err instanceof Error ? err.message : "Share failed.",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: portalApi.revokeShareGrant,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ["patient-shares"] });
      void queryClient.invalidateQueries({ queryKey: ["doctor-authorized-reports"] });
      showToast({
        variant: "warning",
        title: "Consent grant revoked",
        description: res.message,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Revocation failed",
        description: err instanceof Error ? err.message : "Action failed.",
      });
    },
  });

  const reports = (reportsQuery.data ?? []).filter(
    (r) => r.lifecycle_status !== "REVOKED",
  );
  const doctors = doctorsQuery.data ?? [];
  const shares = sharesQuery.data ?? [];

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Shared Reports & Patient Consent"
        description="Grant time-limited access to verified doctors or revoke active permissions immediately."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Shared Access" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="h-fit lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Share2 className="h-4 w-4 text-royal" />
              Share Report with Verified Doctor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                createShareMutation.mutate();
              }}
            >
              <div>
                <Label htmlFor="share-report-select">Select Medical Report</Label>
                <Select
                  id="share-report-select"
                  className="mt-1.5"
                  value={selectedReportId}
                  onChange={(e) => setSelectedReportId(e.target.value)}
                  required
                >
                  <option value="">Choose a report...</option>
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.report_title} ({r.verification_id})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="share-doctor-select">Verified Doctor</Label>
                <Select
                  id="share-doctor-select"
                  className="mt-1.5"
                  value={selectedDoctorId}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                  required
                >
                  <option value="">Choose an administrator-verified doctor...</option>
                  {doctors.map((d) => (
                    <option key={d.user_id} value={d.user_id}>
                      {d.full_name} — {d.specialization} ({d.medical_registration_number})
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <Label htmlFor="share-duration-select">Access Duration</Label>
                <Select
                  id="share-duration-select"
                  className="mt-1.5"
                  value={String(durationHours)}
                  onChange={(e) => setDurationHours(Number(e.target.value))}
                >
                  <option value="24">24 Hours</option>
                  <option value="72">3 Days (72 Hours)</option>
                  <option value="168">7 Days</option>
                  <option value="720">30 Days</option>
                </Select>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-navy cursor-pointer">
                <input
                  type="checkbox"
                  checked={canDownload}
                  onChange={(e) => setCanDownload(e.target.checked)}
                  className="h-4 w-4 rounded border-navy/25 text-royal"
                />
                Allow authorized doctor to download decrypted file copy
              </label>

              <div className="flex items-start gap-2 rounded-xl bg-cloud p-3 text-[11px] text-charcoal/75">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" />
                <span>
                  Revoking access blocks all future API views and downloads immediately.
                  It cannot remotely erase copies already saved by an authorized viewer
                  before revocation.
                </span>
              </div>

              <Button
                type="submit"
                variant="royal"
                className="w-full"
                disabled={
                  !selectedReportId || !selectedDoctorId || createShareMutation.isPending
                }
              >
                {createShareMutation.isPending
                  ? "Granting Access..."
                  : "Grant Time-Limited Access"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="lg:col-span-7">
          {sharesQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : shares.length === 0 ? (
            <EmptyState
              icon={<Share2 className="h-6 w-6" />}
              title="No active sharing grants (0)"
              description="Share any of your issued reports with a verified clinician using the consent form."
            />
          ) : (
            <div className="space-y-3">
              {shares.map((s) => (
                <Card key={s.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-sm font-bold text-navy">
                          {s.report_title}
                        </p>
                        <StatusBadge status={s.status} />
                      </div>
                      <p className="mt-1 text-xs text-charcoal/75">
                        Shared with{" "}
                        <span className="font-semibold text-navy">
                          {s.grantee_name ?? "Clinician"}
                        </span>
                        {s.grantee_specialization ? ` (${s.grantee_specialization})` : ""}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-charcoal/65">
                        {s.verification_id} •{" "}
                        {s.can_download ? "View & Download" : "View Only"} • Expires{" "}
                        {formatDateTime(s.expires_at)}
                      </p>
                    </div>
                    {s.status === "ACTIVE" ? (
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={revokeMutation.isPending}
                        onClick={() => revokeMutation.mutate(s.id)}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Revoke Access
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function PatientAccessRequestsLive() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const requestsQuery = useQuery({
    queryKey: ["patient-access-requests"],
    queryFn: portalApi.getAccessRequests,
    refetchInterval: 5000,
  });

  const approveMutation = useMutation({
    mutationFn: portalApi.approveAccessRequest,
    onSuccess: (grant) => {
      void queryClient.invalidateQueries({ queryKey: ["patient-access-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-shares"] });
      showToast({
        variant: "success",
        title: "Consent request approved",
        description: `${grant.grantee_name ?? "Doctor"} granted temporary access to '${grant.report_title}'.`,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Approval failed",
        description: err instanceof Error ? err.message : "Could not approve request.",
      });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: portalApi.rejectAccessRequest,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["patient-access-requests"] });
      showToast({
        variant: "warning",
        title: "Access request declined",
        description: "The doctor was notified and no report access was granted.",
      });
    },
  });

  const items = requestsQuery.data ?? [];

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Doctor Access Requests"
        description="Review and approve or reject verified clinician access requests for your issued reports."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Access Requests" },
        ]}
      />
      {requestsQuery.isLoading ? (
        <Skeleton className="h-44 w-full" />
      ) : requestsQuery.isError ? (
        <ErrorState
          title="Unable to load access requests"
          description={
            requestsQuery.error instanceof Error
              ? requestsQuery.error.message
              : "Query failed."
          }
          onRetry={() => void requestsQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No doctor access requests (0)"
          description="Requests appear here when a verified clinician asks for time-limited consent to review one of your reports."
        />
      ) : (
        <div className="space-y-3">
          {items.map((req) => (
            <Card key={req.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-bold text-navy">
                      {req.doctor_name}
                    </p>
                    <StatusBadge status={req.status} />
                  </div>
                  <p className="text-xs text-charcoal/75">
                    {req.doctor_specialization ?? "Physician"} • Report:{" "}
                    <span className="font-semibold text-navy">
                      {req.report_title ?? req.verification_id ?? "Medical Report"}
                    </span>{" "}
                    ({req.requested_duration_hours} hours)
                  </p>
                  <p className="rounded-xl bg-cloud px-3 py-2 text-xs text-charcoal/80">
                    <strong>Purpose:</strong> {req.purpose}
                  </p>
                </div>
                {req.status === "PENDING" ? (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="royal"
                      size="sm"
                      disabled={approveMutation.isPending}
                      onClick={() => approveMutation.mutate(req.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Consent
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={rejectMutation.isPending}
                      onClick={() => rejectMutation.mutate(req.id)}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Decline
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}

export function PatientActivityLive() {
  const auditQuery = useQuery({
    queryKey: ["patient-audit-events-full"],
    queryFn: () => portalApi.getAuditEvents(1, 50),
    refetchInterval: 10000,
  });

  const items = auditQuery.data?.items ?? [];

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Account Activity & Audit Log"
        description="Chronological PostgreSQL audit history scoped to your account."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Activity" },
        ]}
      />
      {auditQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : auditQuery.isError ? (
        <ErrorState
          title="Unable to load activity"
          description={
            auditQuery.error instanceof Error ? auditQuery.error.message : "Query failed."
          }
          onRetry={() => void auditQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-6 w-6" />}
          title="No activity recorded yet"
          description="Authentication and report events are logged here."
        />
      ) : (
        <Card>
          <CardContent className="p-6">
            <ActivityTimeline
              items={items.map((ev) => ({
                id: ev.id,
                title: ev.action.replace(/_/g, " "),
                detail: `${ev.resource_type} • ${ev.resource_id}`,
                timestamp: ev.created_at,
                status: ev.outcome,
              }))}
            />
          </CardContent>
        </Card>
      )}
    </DashboardLayout>
  );
}
