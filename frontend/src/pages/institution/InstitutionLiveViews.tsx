import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  FileCheck2,
  FilePlus2,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import { DocumentPreviewModal } from "@/components/shared/DocumentPreviewModal";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { PageHeader } from "@/components/shared/PageHeader";
import { QrCodeDisplay } from "@/components/shared/QrCodeDisplay";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { computeFileSha256 } from "@/lib/crypto";
import { triggerBlobDownload } from "@/lib/downloadBlob";
import { formatDateTime, formatFileSize, formatShortDate } from "@/lib/fileValidation";
import { portalApi } from "@/services/portalApi";
import type { MedicalReportApiItem } from "@/types/api";

export function InstitutionDashboardLive() {
  const instQuery = useQuery({
    queryKey: ["institution-me"],
    queryFn: portalApi.getMyInstitution,
    refetchInterval: 5000,
  });

  const requestsQuery = useQuery({
    queryKey: ["institution-report-requests"],
    queryFn: portalApi.getInstitutionReportRequests,
    refetchInterval: 5000,
  });

  const patientsQuery = useQuery({
    queryKey: ["institution-patients"],
    queryFn: portalApi.getInstitutionPatients,
    refetchInterval: 10000,
  });

  const reportsQuery = useQuery({
    queryKey: ["institution-reports"],
    queryFn: portalApi.getInstitutionReports,
    refetchInterval: 10000,
  });

  const institution = instQuery.data;
  const requests = requestsQuery.data ?? [];
  const patients = patientsQuery.data ?? [];
  const reports = reportsQuery.data ?? [];
  const pendingRequests = requests.filter(
    (r) => r.status === "PENDING" || r.status === "PROCESSING",
  );
  const isApproved = institution?.approval_status === "APPROVED";

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title={institution?.name ?? "Institution Portal"}
        description="Manage incoming patient report requests, patient associations, and verification status."
        breadcrumbs={[{ label: "Institution" }, { label: "Dashboard" }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void instQuery.refetch();
                void requestsQuery.refetch();
                void patientsQuery.refetch();
                void reportsQuery.refetch();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Link to="/institution/requests">
              <Button variant="royal" size="sm">
                <FileCheck2 className="h-4 w-4" />
                Report Requests ({requests.length})
              </Button>
            </Link>
          </>
        }
      />

      {instQuery.isError ? (
        <ErrorState
          title="Unable to load institution workspace"
          description={
            instQuery.error instanceof Error
              ? instQuery.error.message
              : "Backend query failed."
          }
          onRetry={() => void instQuery.refetch()}
        />
      ) : null}

      {institution ? (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal/20 bg-white px-5 py-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-teal" />
            <div>
              <p className="text-sm font-bold text-navy">
                {institution.name} ({institution.institution_type.replace(/_/g, " ")})
              </p>
              <p className="text-xs text-charcoal/70">
                Registration: {institution.registration_number} •{" "}
                {institution.official_email}
              </p>
            </div>
          </div>
          <StatusBadge status={institution.approval_status} />
        </div>
      ) : null}

      {institution && !isApproved ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Pending Super Administrator Approval ({institution.approval_status})
            </p>
            <p className="mt-0.5">
              Patients cannot submit report requests to your institution and report
              issuance remains restricted until an administrator approves your onboarding.
              This dashboard updates automatically once approved.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Incoming Requests"
          value={requests.length}
          hint={`${pendingRequests.length} pending or processing`}
          icon={<FileCheck2 className="h-5 w-5" />}
          tone="amber"
        />
        <SummaryCard
          label="Associated Patients"
          value={patients.length}
          hint="Verified patient links"
          icon={<Users className="h-5 w-5" />}
          tone="royal"
        />
        <SummaryCard
          label="Issued Reports"
          value={reports.length}
          hint="Sprint 2 upload pending"
          icon={<FileText className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Blockchain Anchors"
          value={0}
          hint="Sprint 2 Smart Contract"
          icon={<Cpu className="h-5 w-5" />}
          tone="navy"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Incoming Report Requests</CardTitle>
            <Link
              to="/institution/requests"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Manage All Requests
            </Link>
          </CardHeader>
          <CardContent>
            {requestsQuery.isLoading ? (
              <Skeleton className="h-36 w-full" />
            ) : requests.length === 0 ? (
              <EmptyState
                icon={<FileCheck2 className="h-6 w-6" />}
                title="No report requests received yet"
                description="Requests addressed specifically to your institution ID will appear here live."
              />
            ) : (
              <div className="space-y-3">
                {requests.slice(0, 5).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4"
                  >
                    <div>
                      <p className="font-semibold text-navy">{req.report_type}</p>
                      <p className="text-xs text-charcoal/70">
                        {req.patient_name} • Test Date: {formatShortDate(req.test_date)}
                      </p>
                    </div>
                    <StatusBadge status={req.status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Associated Patients ({patients.length})</CardTitle>
            <Link
              to="/institution/patients"
              className="text-xs font-semibold text-royal hover:underline"
            >
              View Directory
            </Link>
          </CardHeader>
          <CardContent>
            {patients.length === 0 ? (
              <p className="text-sm text-charcoal/65">
                Zero associated patients yet. Verify association directly from incoming
                requests once approved.
              </p>
            ) : (
              <div className="space-y-2.5">
                {patients.slice(0, 5).map((p) => (
                  <div
                    key={p.patient_user_id}
                    className="flex items-center justify-between rounded-xl bg-cloud p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-navy">{p.full_name}</p>
                      <p className="font-mono text-[11px] text-charcoal/60">
                        {p.patient_reference_code ?? p.email}
                      </p>
                    </div>
                    <StatusBadge status={p.association_status} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function InstitutionPatientsLive() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [patientUuid, setPatientUuid] = useState("");

  const patientsQuery = useQuery({
    queryKey: ["institution-patients"],
    queryFn: portalApi.getInstitutionPatients,
    refetchInterval: 5000,
  });

  const assocMutation = useMutation({
    mutationFn: portalApi.associateInstitutionPatient,
    onSuccess: (assoc) => {
      setPatientUuid("");
      void queryClient.invalidateQueries({ queryKey: ["institution-patients"] });
      showToast({
        variant: "success",
        title: "Patient associated",
        description: `${assoc.full_name} added to your institution patient roster.`,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Association failed",
        description: err instanceof Error ? err.message : "Could not associate patient.",
      });
    },
  });

  const patients = patientsQuery.data ?? [];

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Associated Patients"
        description="Patients strictly associated with your institution."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Patients" },
        ]}
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {patientsQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : patients.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No associated patients yet (0)"
              description="Verify patient associations from incoming report requests or associate a patient UUID directly."
            />
          ) : (
            <div className="space-y-3">
              {patients.map((p) => (
                <Card key={p.patient_user_id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                      <p className="font-display text-base font-bold text-navy">
                        {p.full_name}
                      </p>
                      <p className="text-xs text-charcoal/70">
                        {p.email} • Ref:{" "}
                        <span className="font-mono">
                          {p.patient_reference_code ?? "N/A"}
                        </span>
                      </p>
                    </div>
                    <StatusBadge status={p.association_status} />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
        <Card className="h-fit lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-royal" />
              Associate Patient UUID
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="inst-assoc-uuid">Patient User UUID</Label>
            <Input
              id="inst-assoc-uuid"
              value={patientUuid}
              onChange={(e) => setPatientUuid(e.target.value)}
              placeholder="UUID of registered patient"
            />
            <Button
              variant="royal"
              size="sm"
              className="w-full"
              disabled={!patientUuid.trim() || assocMutation.isPending}
              onClick={() => assocMutation.mutate(patientUuid.trim())}
            >
              Verify & Associate
            </Button>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function InstitutionReportsLive() {
  const reportsQuery = useQuery({
    queryKey: ["institution-reports"],
    queryFn: portalApi.getInstitutionReports,
    refetchInterval: 10000,
  });
  const reports = reportsQuery.data ?? [];

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Issued Medical Reports"
        description="Encrypted medical reports issued exclusively by your healthcare institution."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Issued Reports" },
        ]}
        actions={
          <Link to="/institution/reports/new">
            <Button variant="royal" size="sm">
              <FilePlus2 className="h-4 w-4" />
              Issue Report
            </Button>
          </Link>
        }
      />
      {reportsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : reportsQuery.isError ? (
        <ErrorState
          title="Unable to load issued reports"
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
          title="No reports issued yet (0)"
          description="Verify a patient association and upload an encrypted PDF or image report to issue a verifiable record."
          actionLabel="Issue New Report"
          onAction={() => {
            window.location.assign("/institution/reports/new");
          }}
        />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-display text-base font-bold text-navy">
                    {r.report_title}
                  </p>
                  <p className="mt-0.5 text-xs text-charcoal/70">
                    Patient:{" "}
                    <span className="font-semibold text-navy">
                      {r.patient_name ?? "Patient"}
                    </span>{" "}
                    • {r.report_category} • {formatShortDate(r.report_date)}
                  </p>
                  <p className="mt-1 font-mono text-xs text-royal">{r.verification_id}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={r.lifecycle_status} />
                  <Link to={`/institution/reports/${r.id}`}>
                    <Button variant="outline" size="sm">
                      Open Details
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

const REPORT_CATEGORIES = [
  "Pathology",
  "Hematology",
  "Radiology",
  "Cardiology",
  "Microbiology",
  "Biochemistry",
  "Discharge Summary",
  "General Diagnostic",
];

export function InstitutionIssueReportLive() {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const requestIdParam = searchParams.get("requestId") ?? "";
  const patientIdParam = searchParams.get("patientId") ?? "";
  const titleParam = searchParams.get("title") ?? "";
  const dateParam = searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  const refParam = searchParams.get("ref") ?? "";

  const [patientUserId, setPatientUserId] = useState(patientIdParam);
  const [reportTitle, setReportTitle] = useState(titleParam);
  const [reportCategory, setReportCategory] = useState("Pathology");
  const [reportDate, setReportDate] = useState(dateParam);
  const [referenceNumber, setReferenceNumber] = useState(refParam);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localSha256, setLocalSha256] = useState<string | null>(null);
  const [issuedReport, setIssuedReport] = useState<MedicalReportApiItem | null>(null);

  useEffect(() => {
    if (patientIdParam) setPatientUserId(patientIdParam);
    if (titleParam) setReportTitle(titleParam);
    if (dateParam) setReportDate(dateParam);
    if (refParam) setReferenceNumber(refParam);
  }, [patientIdParam, titleParam, dateParam, refParam]);

  const instQuery = useQuery({
    queryKey: ["institution-me"],
    queryFn: portalApi.getMyInstitution,
  });

  const patientsQuery = useQuery({
    queryKey: ["institution-patients"],
    queryFn: portalApi.getInstitutionPatients,
  });

  const activePatients = (patientsQuery.data ?? []).filter(
    (p) => p.association_status === "ACTIVE",
  );
  const isApproved = instQuery.data?.approval_status === "APPROVED";

  const handleFileChange = async (file: File | null) => {
    setSelectedFile(file);
    setLocalSha256(null);
    if (!file) return;
    try {
      const digest = await computeFileSha256(file);
      setLocalSha256(digest);
    } catch {
      setLocalSha256(null);
    }
  };

  const issueMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error("Select a PDF, PNG, or JPEG document file.");
      if (!patientUserId.trim()) throw new Error("Select an associated patient.");
      const fd = new FormData();
      fd.append("patient_user_id", patientUserId.trim());
      fd.append("report_title", reportTitle.trim());
      fd.append("report_category", reportCategory);
      fd.append("report_date", reportDate);
      if (referenceNumber.trim()) fd.append("reference_number", referenceNumber.trim());
      if (requestIdParam) fd.append("report_request_id", requestIdParam);
      fd.append("file", selectedFile);
      return portalApi.issueReport(fd);
    },
    onSuccess: (created) => {
      setIssuedReport(created);
      void queryClient.invalidateQueries({ queryKey: ["institution-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["institution-report-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-reports"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-report-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "success",
        title: "Encrypted report issued",
        description: `Verification ID ${created.verification_id} generated and encrypted with AES-256-GCM.`,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Report issuance failed",
        description: err instanceof Error ? err.message : "Could not issue report.",
      });
    },
  });

  if (issuedReport) {
    return (
      <DashboardLayout portal="institution">
        <PageHeader
          title="Medical Report Issued & Encrypted"
          description="AES-256-GCM encrypted report stored in private Supabase Storage; SHA-256 integrity registered."
          breadcrumbs={[
            { label: "Institution", to: "/institution/dashboard" },
            { label: "Issued Reports", to: "/institution/reports" },
            { label: issuedReport.verification_id },
          ]}
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-8">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-teal">
                <CheckCircle2 className="h-5 w-5" />
                {issuedReport.report_title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-xs text-charcoal/60">Verification ID</p>
                  <p className="mt-1 font-mono font-bold text-navy">
                    {issuedReport.verification_id}
                  </p>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-xs text-charcoal/60">Patient</p>
                  <p className="mt-1 font-semibold text-navy">
                    {issuedReport.patient_name ?? issuedReport.patient_user_id}
                  </p>
                </div>
              </div>
              {issuedReport.current_version ? (
                <div className="rounded-xl bg-cloud p-3.5 text-xs">
                  <p className="font-semibold text-navy">Server SHA-256 Digest</p>
                  <p className="mt-1 break-all font-mono text-charcoal/80">
                    {issuedReport.current_version.document_sha256}
                  </p>
                </div>
              ) : null}
              <div className="flex flex-wrap gap-3 pt-2">
                <Link to={`/institution/reports/${issuedReport.id}`}>
                  <Button variant="royal">Open Report Record</Button>
                </Link>
                <Link to={`/verify/${issuedReport.verification_id}`}>
                  <Button variant="teal">Open Public Verifier</Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={() => {
                    setIssuedReport(null);
                    setSelectedFile(null);
                    setLocalSha256(null);
                  }}
                >
                  Issue Another Report
                </Button>
              </div>
            </CardContent>
          </Card>
          <div className="lg:col-span-4">
            <QrCodeDisplay verificationId={issuedReport.verification_id} />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Issue Encrypted Medical Report"
        description="Encrypts the PDF/image with AES-256-GCM, computes SHA-256 integrity fingerprint, and fulfills any linked request."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Issued Reports", to: "/institution/reports" },
          { label: "Issue Report" },
        ]}
      />

      {instQuery.data && !isApproved ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            Your institution is currently{" "}
            <strong>{instQuery.data.approval_status}</strong>. Administrator approval is
            required before issuing medical reports.
          </p>
        </div>
      ) : null}

      <Card>
        <CardContent className="p-6 sm:p-8">
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              issueMutation.mutate();
            }}
          >
            {requestIdParam ? (
              <div className="rounded-xl border border-royal/25 bg-periwinkle/20 px-4 py-3 text-xs text-navy">
                Issuing this report will automatically link it to report request{" "}
                <span className="font-mono font-semibold">{requestIdParam}</span> and
                transition its status to <strong>FULFILLED</strong>.
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="issue-pat-select">Associated Patient</Label>
                <Select
                  id="issue-pat-select"
                  className="mt-1.5"
                  value={patientUserId}
                  onChange={(e) => setPatientUserId(e.target.value)}
                  required
                >
                  <option value="">Select verified patient...</option>
                  {activePatients.map((p) => (
                    <option key={p.patient_user_id} value={p.patient_user_id}>
                      {p.full_name} ({p.patient_reference_code ?? p.email})
                    </option>
                  ))}
                </Select>
                {activePatients.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-800">
                    Verify a patient association on{" "}
                    <Link to="/institution/requests" className="font-semibold underline">
                      Report Requests
                    </Link>{" "}
                    or{" "}
                    <Link to="/institution/patients" className="font-semibold underline">
                      Patients
                    </Link>{" "}
                    first.
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="issue-category">Report Category</Label>
                <Select
                  id="issue-category"
                  className="mt-1.5"
                  value={reportCategory}
                  onChange={(e) => setReportCategory(e.target.value)}
                >
                  {REPORT_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <Label htmlFor="issue-title">Report Title</Label>
                <Input
                  id="issue-title"
                  className="mt-1.5"
                  placeholder="e.g. Complete Blood Count (CBC)"
                  value={reportTitle}
                  onChange={(e) => setReportTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="issue-date">Report / Test Date</Label>
                <Input
                  id="issue-date"
                  type="date"
                  className="mt-1.5"
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="issue-ref">
                Lab / Hospital Reference Number (Optional)
              </Label>
              <Input
                id="issue-ref"
                className="mt-1.5"
                placeholder="e.g. LAB-2026-8841"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
              />
            </div>

            <div>
              <Label>Medical Document File (PDF, PNG, or JPEG • max 10 MiB)</Label>
              <div className="mt-2">
                <FileDropzone
                  file={selectedFile}
                  onFileSelected={(f) => {
                    void handleFileChange(f);
                  }}
                />
              </div>
              {localSha256 ? (
                <p className="mt-2 break-all rounded-xl bg-cloud p-3 font-mono text-xs text-navy">
                  Local SHA-256: {localSha256}
                </p>
              ) : null}
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button
                type="submit"
                variant="royal"
                disabled={
                  !isApproved ||
                  !patientUserId ||
                  !reportTitle.trim() ||
                  !selectedFile ||
                  issueMutation.isPending
                }
              >
                <FilePlus2 className="h-4 w-4" />
                {issueMutation.isPending
                  ? "Encrypting & Issuing..."
                  : "Encrypt, Upload & Issue Report"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}

export function InstitutionReportDetailLive() {
  const { reportId } = useParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [correctionNote, setCorrectionNote] = useState("");
  const [correctionFile, setCorrectionFile] = useState<File | null>(null);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState("");

  const reportQuery = useQuery({
    queryKey: ["institution-report-detail", reportId],
    queryFn: () => portalApi.getReportDetail(reportId ?? ""),
    enabled: Boolean(reportId),
  });

  const correctMutation = useMutation({
    mutationFn: async () => {
      if (!reportId || !correctionFile)
        throw new Error("Choose a replacement PDF/image file.");
      const fd = new FormData();
      fd.append("correction_note", correctionNote.trim());
      fd.append("file", correctionFile);
      return portalApi.issueReportVersion(reportId, fd);
    },
    onSuccess: () => {
      setCorrectOpen(false);
      setCorrectionNote("");
      setCorrectionFile(null);
      void queryClient.invalidateQueries({
        queryKey: ["institution-report-detail", reportId],
      });
      void queryClient.invalidateQueries({ queryKey: ["institution-reports"] });
      showToast({
        variant: "success",
        title: "Corrected version issued",
        description: "New immutable report version uploaded and active.",
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Correction upload failed",
        description: err instanceof Error ? err.message : "Could not issue version.",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: () => portalApi.revokeReport(reportId ?? "", revokeReason.trim()),
    onSuccess: () => {
      setRevokeOpen(false);
      setRevokeReason("");
      void queryClient.invalidateQueries({
        queryKey: ["institution-report-detail", reportId],
      });
      void queryClient.invalidateQueries({ queryKey: ["institution-reports"] });
      showToast({
        variant: "warning",
        title: "Medical report revoked",
        description: "Public verifiers and doctors will now see this report as REVOKED.",
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Revocation failed",
        description: err instanceof Error ? err.message : "Could not revoke report.",
      });
    },
  });

  const handleFetchDocument = async (download: boolean) => {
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
        title: "Unable to open document",
        description: err instanceof Error ? err.message : "Decryption failed.",
      });
    } finally {
      setIsLoadingFile(false);
    }
  };

  if (reportQuery.isLoading) {
    return (
      <DashboardLayout portal="institution">
        <Skeleton className="h-64 w-full" />
      </DashboardLayout>
    );
  }

  if (reportQuery.isError || !reportQuery.data) {
    return (
      <DashboardLayout portal="institution">
        <ErrorState
          title="Unable to load medical report"
          description={
            reportQuery.error instanceof Error ? reportQuery.error.message : "Not found."
          }
          onRetry={() => void reportQuery.refetch()}
        />
      </DashboardLayout>
    );
  }

  const report = reportQuery.data;

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title={report.report_title}
        description={`Patient: ${report.patient_name ?? "Patient"} • ${report.verification_id}`}
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Issued Reports", to: "/institution/reports" },
          { label: report.verification_id },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={isLoadingFile}
              onClick={() => void handleFetchDocument(false)}
            >
              <Eye className="h-4 w-4" />
              View File
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isLoadingFile}
              onClick={() => void handleFetchDocument(true)}
            >
              <Download className="h-4 w-4" />
              Download
            </Button>
            {report.lifecycle_status !== "REVOKED" ? (
              <>
                <Button variant="royal" size="sm" onClick={() => setCorrectOpen(true)}>
                  <RefreshCw className="h-4 w-4" />
                  New Version
                </Button>
                <Button variant="danger" size="sm" onClick={() => setRevokeOpen(true)}>
                  <ShieldAlert className="h-4 w-4" />
                  Revoke
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Cryptographic & Lifecycle Summary</CardTitle>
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
                  <dt className="text-xs text-charcoal/60">Current Version</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    v{report.current_version?.version_number ?? 1}
                    {report.current_version
                      ? ` • ${formatFileSize(report.current_version.file_size_bytes)}`
                      : ""}
                  </dd>
                </div>
              </dl>
              {report.current_version ? (
                <div className="rounded-xl bg-cloud p-3.5 text-xs">
                  <p className="font-semibold text-navy">SHA-256 Fingerprint</p>
                  <p className="mt-1 break-all font-mono text-charcoal/80">
                    {report.current_version.document_sha256}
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
              <CardTitle>Append-Only Version History</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline
                items={(report.versions ?? []).map((v) => ({
                  id: v.id,
                  title: `Version ${v.version_number} (${v.original_filename})`,
                  detail:
                    v.correction_note ?? `SHA-256: ${v.document_sha256.slice(0, 18)}...`,
                  timestamp: v.created_at,
                  status: v.version_status,
                }))}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <QrCodeDisplay verificationId={report.verification_id} />
          <Link to={`/verify/${report.verification_id}`} className="block">
            <Button variant="teal" className="w-full">
              <ShieldCheck className="h-4 w-4" />
              Test Public Verification
            </Button>
          </Link>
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

      <Dialog
        open={correctOpen}
        onClose={() => setCorrectOpen(false)}
        title="Issue Corrected Report Version"
        description="Prior versions remain preserved in immutable history and marked SUPERSEDED."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="inst-corr-note">Correction Reason</Label>
            <Textarea
              id="inst-corr-note"
              className="mt-1.5"
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="Explain what was updated or corrected (min 5 characters)"
            />
          </div>
          <FileDropzone file={correctionFile} onFileSelected={setCorrectionFile} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCorrectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="royal"
              disabled={
                correctionNote.trim().length < 5 ||
                !correctionFile ||
                correctMutation.isPending
              }
              onClick={() => correctMutation.mutate()}
            >
              {correctMutation.isPending ? "Uploading..." : "Upload Corrected Version"}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        title="Revoke Medical Report"
        description="Marks the report REVOKED across public verification and clinical access."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="inst-rev-reason">Revocation Reason</Label>
            <Textarea
              id="inst-rev-reason"
              className="mt-1.5"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              placeholder="e.g. Sample mislabeling discovered during QA review"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRevokeOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={revokeReason.trim().length < 5 || revokeMutation.isPending}
              onClick={() => revokeMutation.mutate()}
            >
              {revokeMutation.isPending ? "Revoking..." : "Confirm Revocation"}
            </Button>
          </div>
        </div>
      </Dialog>
    </DashboardLayout>
  );
}

export function InstitutionTransactionsLive() {
  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Blockchain Anchoring Transactions"
        description="On-chain report commitment registrations activate in Sprint 2 / Phase 5."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Transactions" },
        ]}
      />
      <EmptyState
        icon={<Cpu className="h-6 w-6" />}
        title="No blockchain transactions yet"
        description="No synthetic or simulated blockchain hashes are displayed. Smart contract integration activates in Sprint 2."
      />
    </DashboardLayout>
  );
}

export function InstitutionTeamLive() {
  const membersQuery = useQuery({
    queryKey: ["institution-members"],
    queryFn: portalApi.getInstitutionMembers,
  });
  const members = membersQuery.data ?? [];

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Institutional Team Members"
        description="Authorized representatives and staff linked to your institution."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Team" },
        ]}
      />
      {membersQuery.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : members.length === 0 ? (
        <EmptyState
          title="No team members listed"
          description="Active members for your institution appear here."
        />
      ) : (
        <div className="space-y-3">
          {members.map((m) => (
            <Card key={m.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-semibold text-navy">
                    {m.designation ?? m.membership_role}
                  </p>
                  <p className="font-mono text-xs text-charcoal/65">
                    User ID: {m.user_id} • Added {formatDateTime(m.created_at)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.membership_role} />
                  <StatusBadge status={m.status} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
