import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Clock,
  Eye,
  FileCheck2,
  FolderLock,
  History,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router";
import { z } from "zod";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { DocumentPreviewModal } from "@/components/shared/DocumentPreviewModal";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { SearchFilterBar } from "@/components/ui/SearchPagination";
import { EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { formatDateTime, formatShortDate } from "@/lib/fileValidation";
import {
  getAccessRequests,
  getAuditEvents,
  getPatientReports,
  getSharingGrants,
} from "@/services/pramaanService";
import type { AccessRequest } from "@/types/domain";

const requestAccessSchema = z.object({
  patientIdentifier: z.string().min(4, "Enter patient reference code or verified email."),
  verificationId: z.string().min(4, "Enter target report Verification ID."),
  durationHours: z.enum(["24", "72", "168", "336"]),
  purpose: z.string().min(8, "Describe the clinical purpose for accessing this record."),
});

type RequestAccessValues = z.infer<typeof requestAccessSchema>;

export function DoctorDashboardPage() {
  const requests = getAccessRequests();
  const grants = getSharingGrants().filter(
    (g) => g.grantType === "DOCTOR_CONSENT" && g.status === "ACTIVE",
  );
  const reports = getPatientReports();

  const authorizedReports = reports.filter((r) =>
    grants.some((g) => g.reportId === r.id),
  );

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Clinician Portal"
        description="Access patient medical reports strictly within active, patient-approved consent windows."
        breadcrumbs={[{ label: "Doctor" }, { label: "Dashboard" }]}
        actions={
          <Link to="/doctor/request-access">
            <Button variant="royal" size="sm">
              <FolderLock className="h-4 w-4" />
              Request Report Access
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Authorized Reports"
          value={authorizedReports.length}
          hint="Active patient consent"
          icon={<FileCheck2 className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Pending Requests"
          value={requests.filter((r) => r.status === "PENDING").length}
          icon={<Clock className="h-5 w-5" />}
          tone="amber"
        />
        <SummaryCard
          label="Approved Requests"
          value={requests.filter((r) => r.status === "APPROVED").length}
          icon={<UserCheck className="h-5 w-5" />}
          tone="royal"
        />
        <SummaryCard
          label="Rejected Requests"
          value={requests.filter((r) => r.status === "REJECTED").length}
          icon={<History className="h-5 w-5" />}
          tone="navy"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Currently Authorized Reports</CardTitle>
            <Link
              to="/doctor/authorized-reports"
              className="text-xs font-semibold text-royal hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {authorizedReports.map((r) => {
              const grant = grants.find((g) => g.reportId === r.id);
              return (
                <Link
                  key={r.id}
                  to={`/doctor/authorized-reports/${r.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4 hover:bg-periwinkle/20"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-navy">{r.reportTitle}</p>
                    <p className="text-xs text-charcoal/70">
                      Patient: {r.patientDisplayName} • Expires{" "}
                      {grant ? formatShortDate(grant.expiresAt) : "—"}
                    </p>
                  </div>
                  <StatusBadge status="ACTIVE" />
                </Link>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Access Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4"
              >
                <div>
                  <p className="font-semibold text-navy">{req.reportTitle}</p>
                  <p className="text-xs text-charcoal/70">
                    {req.patientDisplayName} • {req.requestedDurationHours}h
                  </p>
                </div>
                <StatusBadge status={req.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function DoctorRequestAccessPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RequestAccessValues>({
    resolver: zodResolver(requestAccessSchema),
    defaultValues: {
      patientIdentifier: "PS-PAT-DEMO-104",
      verificationId: "PS-DEMO-2026-001",
      durationHours: "72",
      purpose: "",
    },
  });

  const onSubmit = (values: RequestAccessValues) => {
    showToast({
      variant: "info",
      title: "Access request validated (Phase 7 backend pending)",
      description: `Consent request for ${values.verificationId} (${values.durationHours}h) will notify the patient once Phase 7 APIs are connected.`,
    });
    navigate("/doctor/access-requests");
  };

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Request Patient Consent"
        description="Doctors cannot browse unrestricted patient records. Submit a purpose-scoped, time-limited request for explicit patient approval."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Request Access" },
        ]}
      />

      <Card className="max-w-2xl">
        <CardContent className="p-6 sm:p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <Label htmlFor="doc-patient-id">Patient Reference ID or Email</Label>
              <Input
                id="doc-patient-id"
                className="mt-1.5"
                {...register("patientIdentifier")}
              />
              {errors.patientIdentifier ? (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.patientIdentifier.message}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="doc-ver-id">Report Verification ID</Label>
                <Input
                  id="doc-ver-id"
                  className="mt-1.5 font-mono"
                  {...register("verificationId")}
                />
                {errors.verificationId ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.verificationId.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="doc-duration">Requested Duration</Label>
                <Select
                  id="doc-duration"
                  className="mt-1.5"
                  {...register("durationHours")}
                >
                  <option value="24">24 Hours</option>
                  <option value="72">72 Hours (3 Days)</option>
                  <option value="168">7 Days</option>
                  <option value="336">14 Days</option>
                </Select>
              </div>
            </div>

            <div>
              <Label htmlFor="doc-purpose">Clinical Access Purpose</Label>
              <Textarea
                id="doc-purpose"
                placeholder="State the clinical consultation or review purpose..."
                className="mt-1.5"
                {...register("purpose")}
              />
              {errors.purpose ? (
                <p role="alert" className="mt-1 text-xs text-red-700">
                  {errors.purpose.message}
                </p>
              ) : null}
            </div>

            <Button type="submit" variant="royal">
              Submit Access Request
            </Button>
          </form>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}

export function DoctorAccessRequestsPage() {
  const requests = getAccessRequests();
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = useMemo(
    () =>
      statusFilter === "ALL"
        ? requests
        : requests.filter((r) => r.status === statusFilter),
    [requests, statusFilter],
  );

  const columns: ColumnDef<AccessRequest>[] = [
    {
      key: "report",
      header: "Report",
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.reportTitle}</p>
          <p className="font-mono text-xs text-charcoal/60">{r.verificationId}</p>
        </div>
      ),
    },
    {
      key: "patient",
      header: "Patient",
      render: (r) => <span>{r.patientDisplayName}</span>,
    },
    {
      key: "purpose",
      header: "Purpose",
      render: (r) => <span className="text-xs text-charcoal/75">{r.purpose}</span>,
    },
    {
      key: "duration",
      header: "Duration",
      render: (r) => <span>{r.requestedDurationHours}h</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
  ];

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="My Access Requests"
        description="Track pending, approved, and rejected patient consent requests."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Access Requests" },
        ]}
        actions={
          <Link to="/doctor/request-access">
            <Button variant="royal" size="sm">
              New Request
            </Button>
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {(["ALL", "PENDING", "APPROVED", "REJECTED"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              statusFilter === status
                ? "bg-navy text-white"
                : "border border-navy/15 bg-white text-navy hover:bg-periwinkle/20"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      <DataTable
        data={filtered}
        columns={columns}
        keyExtractor={(r) => r.id}
        emptyTitle="No requests in this status"
        emptyDescription="Submit a patient consent request to access restricted records."
      />
    </DashboardLayout>
  );
}

export function DoctorAuthorizedReportsPage() {
  const [search, setSearch] = useState("");
  const grants = getSharingGrants().filter(
    (g) => g.grantType === "DOCTOR_CONSENT" && g.status === "ACTIVE",
  );
  const reports = getPatientReports().filter((r) =>
    grants.some((g) => g.reportId === r.id),
  );

  const filtered = reports.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      r.reportTitle.toLowerCase().includes(q) ||
      r.patientDisplayName.toLowerCase().includes(q) ||
      r.verificationId.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Authorized Medical Reports"
        description="Only reports with an active, unexpired patient consent grant appear here."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Authorized Reports" },
        ]}
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search authorized reports..."
      />

      <div className="mt-5 space-y-3">
        {filtered.length === 0 ? (
          <EmptyState
            title="No authorized reports"
            description="Request patient consent to view specific diagnostic reports."
          />
        ) : (
          filtered.map((report) => {
            const grant = grants.find((g) => g.reportId === report.id);
            return (
              <Card key={report.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold text-navy">
                        {report.reportTitle}
                      </h2>
                      <StatusBadge status={report.lifecycleStatus} />
                    </div>
                    <p className="mt-1 text-xs text-charcoal/75">
                      Patient: {report.patientDisplayName} • Issuer:{" "}
                      {report.institutionName}
                    </p>
                    <p className="mt-1 text-xs text-amber-800">
                      Access expires: {grant ? formatDateTime(grant.expiresAt) : "—"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/doctor/authorized-reports/${report.id}`}>
                      <Button variant="royal" size="sm">
                        <Eye className="h-4 w-4" />
                        Inspect Report
                      </Button>
                    </Link>
                    <Link to={`/verify/${report.verificationId}`}>
                      <Button variant="outline" size="sm">
                        <ShieldCheck className="h-4 w-4" />
                        Verify
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </DashboardLayout>
  );
}

export function DoctorAuthorizedReportDetailPage() {
  const { reportId } = useParams();
  const [previewOpen, setPreviewOpen] = useState(false);

  const grant = getSharingGrants().find(
    (g) =>
      g.reportId === reportId &&
      g.grantType === "DOCTOR_CONSENT" &&
      g.status === "ACTIVE",
  );
  const report = getPatientReports().find((r) => r.id === reportId);

  if (!report || !grant) {
    return (
      <DashboardLayout portal="doctor">
        <EmptyState
          title="Consent Required"
          description="You do not hold an active patient consent grant for this report."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title={report.reportTitle}
        description={`Patient: ${report.patientDisplayName} • Consent expires ${formatDateTime(grant.expiresAt)}`}
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Authorized Reports", to: "/doctor/authorized-reports" },
          { label: report.verificationId },
        ]}
        actions={
          <>
            <Button variant="royal" size="sm" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" />
              Document Preview
            </Button>
            <Link to={`/verify/${report.verificationId}`}>
              <Button variant="outline" size="sm">
                <ShieldCheck className="h-4 w-4" />
                Verify Integrity
              </Button>
            </Link>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Consent & Provenance Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <strong className="text-navy">Purpose:</strong> {grant.purpose}
          </p>
          <p>
            <strong className="text-navy">Views Recorded:</strong> {grant.viewCount}
            {grant.maxViews ? ` / ${grant.maxViews}` : ""}
          </p>
          <p>
            <strong className="text-navy">Download Allowed:</strong>{" "}
            {grant.canDownload ? "Yes (Phase 4–7 backend)" : "View Only"}
          </p>
          <p className="font-mono text-xs text-charcoal/70">
            Committed SHA-256: {report.currentVersion.documentSha256}
          </p>
        </CardContent>
      </Card>

      <DocumentPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={report.reportTitle}
        fixtureSummary={report.summaryPreviewText}
        mimeType={report.currentVersion.mimeType}
        fileSizeBytes={report.currentVersion.fileSizeBytes}
        verificationId={report.verificationId}
        lifecycleStatus={report.lifecycleStatus}
      />
    </DashboardLayout>
  );
}

export function DoctorVerificationHistoryPage() {
  const events = getAuditEvents().filter(
    (ev) => ev.action.includes("VERIF") || ev.action.includes("CONSENT"),
  );

  return (
    <DashboardLayout portal="doctor">
      <PageHeader
        title="Verification & Access History"
        description="Traceable checks and consent events associated with clinical reviews."
        breadcrumbs={[
          { label: "Doctor", to: "/doctor/dashboard" },
          { label: "Verification History" },
        ]}
      />
      <Card>
        <CardContent className="p-6">
          <ActivityTimeline
            items={events.map((e) => ({
              id: e.id,
              title: `${e.action.replace(/_/g, " ")} (${e.resourceId})`,
              detail: e.detail,
              timestamp: e.createdAt,
              status: e.outcome,
            }))}
          />
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
