import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileText,
  FolderOpen,
  LayoutGrid,
  List,
  Plus,
  Share2,
  ShieldCheck,
  UserCheck,
  XCircle,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { z } from "zod";
import { useOptionalAuth } from "@/app/useAuth";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ActivityTimeline } from "@/components/shared/ActivityTimeline";
import {
  PatientAccessRequestsLive,
  PatientActivityLive,
  PatientDashboardLive,
  PatientReportDetailLive,
  PatientReportsLive,
  PatientSharedLive,
} from "@/pages/patient/PatientLiveViews";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { DocumentPreviewModal } from "@/components/shared/DocumentPreviewModal";
import { PageHeader } from "@/components/shared/PageHeader";
import { QrCodeDisplay } from "@/components/shared/QrCodeDisplay";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { Pagination, SearchFilterBar } from "@/components/ui/SearchPagination";
import { EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { DEV_USERS } from "@/fixtures/devFixtures";
import { formatDateTime, formatFileSize, formatShortDate } from "@/lib/fileValidation";
import {
  getAccessRequests,
  getAuditEvents,
  getPatientReports,
  getSharingGrants,
} from "@/services/pramaanService";
import type { AccessRequest, MedicalReport, SharingGrant } from "@/types/domain";

const shareFormSchema = z.object({
  reportId: z.string().min(1, "Select a medical report."),
  recipientLabel: z.string().min(2, "Enter recipient doctor or clinic name."),
  recipientEmail: z.string().email("Enter a valid recipient email.").or(z.literal("")),
  purpose: z.string().min(5, "Specify a clear clinical purpose for access."),
  expiresAt: z.string().min(1, "Select an expiration date."),
  canDownload: z.boolean(),
});

type ShareFormValues = z.infer<typeof shareFormSchema>;

export function PatientDashboardPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <PatientDashboardLive user={auth.user} />;
  }
  return <PatientDashboardFixture />;
}

function PatientDashboardFixture() {
  const activeUser = DEV_USERS.PATIENT;
  const reports = getPatientReports();
  const grants = getSharingGrants();
  const requests = getAccessRequests();
  const activity = getAuditEvents();

  const verifiedCount = reports.filter(
    (r) =>
      r.lifecycleStatus === "ACTIVE" && r.currentVersion.anchorStatus === "CONFIRMED",
  ).length;
  const activeGrants = grants.filter((g) => g.status === "ACTIVE").length;
  const pendingRequests = requests.filter((r) => r.status === "PENDING").length;

  const categories = Array.from(new Set(reports.map((r) => r.reportCategory)));

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title={`Welcome, ${activeUser?.fullName.replace(/\s*\(.*?\)/g, "") ?? "Patient"}`}
        description="Manage your verified medical reports, review access requests, and govern sharing grants."
        breadcrumbs={[{ label: "Patient" }, { label: "Dashboard" }]}
        actions={
          <>
            <Link to="/patient/shared">
              <Button variant="royal" size="sm">
                <Share2 className="h-4 w-4" />
                Share a Report
              </Button>
            </Link>
            <Link to="/verify">
              <Button variant="outline" size="sm">
                <ShieldCheck className="h-4 w-4" />
                Public Verifier
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Reports"
          value={reports.length}
          hint="Synthetic development records"
          icon={<FileText className="h-5 w-5" />}
          tone="navy"
        />
        <SummaryCard
          label="Verified & Anchored"
          value={verifiedCount}
          hint="Confirmed on fixture registry"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Active Sharing Grants"
          value={activeGrants}
          hint="Time-limited permissions"
          icon={<Share2 className="h-5 w-5" />}
          tone="royal"
        />
        <SummaryCard
          label="Pending Access Requests"
          value={pendingRequests}
          hint="Awaiting your consent"
          icon={<UserCheck className="h-5 w-5" />}
          tone="amber"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Medical Reports</CardTitle>
            <Link
              to="/patient/reports"
              className="text-xs font-semibold text-royal hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {reports.slice(0, 3).map((report) => (
              <Link
                key={report.id}
                to={`/patient/reports/${report.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4 transition-colors hover:bg-periwinkle/20"
              >
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-navy">
                    {report.reportTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-charcoal/70">
                    {report.institutionName} • {formatShortDate(report.reportDate)}
                  </p>
                </div>
                <StatusBadge status={report.lifecycleStatus} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Report Categories</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <Link
                  key={cat}
                  to={`/patient/reports?category=${encodeURIComponent(cat)}`}
                  className="rounded-full border border-navy/12 bg-cloud px-3.5 py-1.5 text-xs font-semibold text-navy hover:bg-periwinkle/35"
                >
                  {cat}
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline
                items={activity.slice(0, 3).map((ev) => ({
                  id: ev.id,
                  title: ev.action.replace(/_/g, " "),
                  detail: ev.detail,
                  timestamp: ev.createdAt,
                  status: ev.outcome,
                }))}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

export function PatientReportsPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <PatientReportsLive />;
  }
  return <PatientReportsFixture />;
}

function PatientReportsFixture() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reports = getPatientReports();

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [categoryFilter, setCategoryFilter] = useState(
    searchParams.get("category") ?? "ALL",
  );
  const [issuerFilter, setIssuerFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const categories = Array.from(new Set(reports.map((r) => r.reportCategory)));
  const issuers = Array.from(new Set(reports.map((r) => r.institutionName)));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const matchesQuery =
        !q ||
        r.reportTitle.toLowerCase().includes(q) ||
        r.verificationId.toLowerCase().includes(q) ||
        r.institutionName.toLowerCase().includes(q);
      const matchesCategory =
        categoryFilter === "ALL" || r.reportCategory === categoryFilter;
      const matchesIssuer = issuerFilter === "ALL" || r.institutionName === issuerFilter;
      const matchesStatus = statusFilter === "ALL" || r.lifecycleStatus === statusFilter;
      const matchesDate = !dateFrom || r.reportDate >= dateFrom;
      return (
        matchesQuery && matchesCategory && matchesIssuer && matchesStatus && matchesDate
      );
    });
  }, [reports, search, categoryFilter, issuerFilter, statusFilter, dateFrom]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: ColumnDef<MedicalReport>[] = [
    {
      key: "title",
      header: "Report",
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.reportTitle}</p>
          <p className="font-mono text-xs text-charcoal/60">{r.verificationId}</p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (r) => <span className="text-charcoal/80">{r.reportCategory}</span>,
    },
    {
      key: "issuer",
      header: "Issuing Institution",
      render: (r) => <span className="text-charcoal/80">{r.institutionName}</span>,
    },
    {
      key: "date",
      header: "Issue Date",
      render: (r) => (
        <span className="tabular-nums text-charcoal/75">
          {formatShortDate(r.reportDate)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.lifecycleStatus} />,
    },
  ];

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="My Medical Reports"
        description="Search, filter, preview, and share your cryptographically anchored medical reports."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "My Reports" },
        ]}
        actions={
          <div className="inline-flex rounded-full border border-navy/15 bg-white p-1">
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === "list" ? "bg-navy text-white" : "text-navy"
              }`}
              aria-label="List view"
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                viewMode === "grid" ? "bg-navy text-white" : "text-navy"
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Grid
            </button>
          </div>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by report title, verification ID, or institution..."
      >
        <Select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[140px]"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by issuer"
          value={issuerFilter}
          onChange={(e) => {
            setIssuerFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[160px]"
        >
          <option value="ALL">All Issuers</option>
          {issuers.map((i) => (
            <option key={i} value={i}>
              {i}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by verification status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[140px]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING_ANCHOR">Pending Anchor</option>
          <option value="REVOKED">Revoked</option>
        </Select>

        <Input
          type="date"
          aria-label="Filter from date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value);
            setPage(1);
          }}
          className="w-auto"
        />
      </SearchFilterBar>

      <div className="mt-5">
        {viewMode === "list" ? (
          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => navigate(`/patient/reports/${r.id}`)}
          />
        ) : paged.length === 0 ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="No matching reports"
            description="No synthetic fixture reports match your current filter selection."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paged.map((r) => (
              <Card
                key={r.id}
                className="flex flex-col justify-between p-5 transition-transform hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-periwinkle/35 px-2.5 py-0.5 text-xs font-semibold text-navy">
                      {r.reportCategory}
                    </span>
                    <StatusBadge status={r.lifecycleStatus} />
                  </div>
                  <h2 className="mt-3 font-display text-base font-bold text-navy">
                    {r.reportTitle}
                  </h2>
                  <p className="mt-1 text-xs text-charcoal/70">{r.institutionName}</p>
                  <p className="mt-2 font-mono text-xs text-royal">{r.verificationId}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-navy/10 pt-3">
                  <span className="text-xs text-charcoal/65">
                    {formatShortDate(r.reportDate)}
                  </span>
                  <Link to={`/patient/reports/${r.id}`}>
                    <Button variant="outline" size="sm">
                      Open Details
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={filtered.length}
          onPageChange={setPage}
        />
      </div>
    </DashboardLayout>
  );
}

export function PatientReportDetailPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <PatientReportDetailLive />;
  }
  return <PatientReportDetailFixture />;
}

function PatientReportDetailFixture() {
  const { reportId } = useParams();
  const { showToast } = useToast();
  const [previewOpen, setPreviewOpen] = useState(false);

  const report = getPatientReports().find((r) => r.id === reportId);

  if (!report) {
    return (
      <DashboardLayout portal="patient">
        <EmptyState
          title="Report not found"
          description="The requested report identifier does not exist in development fixtures."
          actionLabel="Back to My Reports"
          onAction={() => window.history.back()}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title={report.reportTitle}
        description={`${report.institutionName} • Issued ${formatShortDate(report.reportDate)}`}
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "My Reports", to: "/patient/reports" },
          { label: report.verificationId },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)}>
              <Eye className="h-4 w-4" />
              Preview Document
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                showToast({
                  variant: "info",
                  title: "Encrypted download requires Phases 2–4 backend",
                  description:
                    "Decrypted file streaming from private Supabase Storage is pending backend integration.",
                })
              }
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
            <Link to={`/verify/${report.verificationId}`}>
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
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Document Integrity & Registration Details</CardTitle>
                <div className="flex items-center gap-2">
                  <StatusBadge status={report.lifecycleStatus} />
                  <StatusBadge status={report.currentVersion.anchorStatus} />
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Verification ID</dt>
                  <dd className="mt-1 font-mono font-semibold text-navy">
                    {report.verificationId}
                  </dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Current Version</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    v{report.currentVersion.versionNumber} •{" "}
                    {formatFileSize(report.currentVersion.fileSizeBytes)}
                  </dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Issuer Reference</dt>
                  <dd className="mt-1 font-mono text-navy">{report.referenceNumber}</dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Fixture Commitment Ref</dt>
                  <dd className="mt-1 font-mono text-xs text-navy">
                    {report.currentVersion.onchainCommitmentRef}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl bg-cloud p-3.5 text-xs">
                <p className="font-semibold text-navy">Committed SHA-256 Digest</p>
                <p className="mt-1 break-all font-mono text-charcoal/80">
                  {report.currentVersion.documentSha256}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Version & Report History</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline
                items={report.versions.map((ver) => ({
                  id: ver.id,
                  title: `Version ${ver.versionNumber} (${ver.fileName})`,
                  detail:
                    ver.correctionNote ??
                    `Anchor status: ${ver.anchorStatus} • Commitment: ${ver.onchainCommitmentRef}`,
                  timestamp: ver.createdAt,
                  status: ver.versionStatus,
                }))}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <QrCodeDisplay verificationId={report.verificationId} />
        </div>
      </div>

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

export function PatientSharedPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <PatientSharedLive />;
  }
  return <PatientSharedFixture />;
}

function PatientSharedFixture() {
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const reports = getPatientReports();
  const [grants, setGrants] = useState<SharingGrant[]>(getSharingGrants);
  const [revokeTarget, setRevokeTarget] = useState<SharingGrant | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ShareFormValues>({
    resolver: zodResolver(shareFormSchema),
    defaultValues: {
      reportId: searchParams.get("reportId") ?? reports[0]?.id ?? "",
      recipientLabel: "",
      recipientEmail: "",
      purpose: "",
      expiresAt: "",
      canDownload: true,
    },
  });

  const onCreateShare = (values: ShareFormValues) => {
    const matchedReport = reports.find((r) => r.id === values.reportId);
    const newGrant: SharingGrant = {
      id: `dev-grant-${Date.now()}`,
      reportId: values.reportId,
      reportTitle: matchedReport?.reportTitle ?? "Selected Medical Report",
      verificationId: matchedReport?.verificationId ?? "PS-DEMO",
      patientUserId: "dev-user-patient-01",
      recipientLabel: values.recipientLabel,
      recipientEmail: values.recipientEmail || undefined,
      grantType: values.recipientEmail ? "DOCTOR_CONSENT" : "PATIENT_SHARE_LINK",
      purpose: values.purpose,
      shareToken: `dev-preview-link-${Math.random().toString(36).slice(2, 8)}`,
      canDownload: values.canDownload,
      maxViews: 5,
      viewCount: 0,
      status: "ACTIVE",
      validFrom: new Date().toISOString(),
      expiresAt: new Date(values.expiresAt).toISOString(),
      revokedAt: null,
    };
    setGrants((prev) => [newGrant, ...prev]);
    reset({ ...values, recipientLabel: "", recipientEmail: "", purpose: "" });
    showToast({
      variant: "info",
      title: "Preview sharing grant created locally",
      description:
        "Server-side consent enforcement & encrypted token authorization will be wired in Phase 7.",
    });
  };

  const handleRevoke = () => {
    if (!revokeTarget) return;
    setGrants((prev) =>
      prev.map((g) =>
        g.id === revokeTarget.id
          ? { ...g, status: "REVOKED", revokedAt: new Date().toISOString() }
          : g,
      ),
    );
    showToast({
      variant: "success",
      title: "Sharing grant revoked (Dev Preview)",
      description: `Revoked access for ${revokeTarget.recipientLabel}.`,
    });
  };

  const grouped = {
    active: grants.filter((g) => g.status === "ACTIVE"),
    expired: grants.filter((g) => g.status === "EXPIRED"),
    revoked: grants.filter((g) => g.status === "REVOKED"),
  };

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Sharing Management"
        description="Create time-limited consent grants, generate sharing links, and revoke active permissions."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Shared Access" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-royal" />
              Create Sharing Grant
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onCreateShare)} className="space-y-4" noValidate>
              <div>
                <Label htmlFor="share-report">Select Report</Label>
                <Select id="share-report" className="mt-1.5" {...register("reportId")}>
                  {reports.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.verificationId} — {r.reportTitle}
                    </option>
                  ))}
                </Select>
                {errors.reportId ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.reportId.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="share-recipient">Recipient Name or Clinic</Label>
                <Input
                  id="share-recipient"
                  placeholder="e.g. Dr. Ananya Rao / Cardiology Dept"
                  className="mt-1.5"
                  {...register("recipientLabel")}
                />
                {errors.recipientLabel ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.recipientLabel.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="share-email">
                  Recipient Email (Optional for link-only)
                </Label>
                <Input
                  id="share-email"
                  type="email"
                  placeholder="doctor@clinic.org"
                  className="mt-1.5"
                  {...register("recipientEmail")}
                />
                {errors.recipientEmail ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.recipientEmail.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="share-purpose">Access Purpose</Label>
                <Textarea
                  id="share-purpose"
                  placeholder="e.g. Second opinion consultation"
                  className="mt-1.5"
                  {...register("purpose")}
                />
                {errors.purpose ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.purpose.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="share-expiry">Expiration Date</Label>
                <Input
                  id="share-expiry"
                  type="date"
                  className="mt-1.5"
                  {...register("expiresAt")}
                />
                {errors.expiresAt ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.expiresAt.message}
                  </p>
                ) : null}
              </div>

              <label className="flex items-center gap-2.5 text-sm text-navy">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-navy/30 text-royal"
                  {...register("canDownload")}
                />
                Allow encrypted document download (otherwise view-only)
              </label>

              <Button type="submit" variant="royal" className="w-full">
                Create Time-Limited Grant
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-7">
          {(
            [
              { title: "Active Grants", items: grouped.active },
              { title: "Expired Grants", items: grouped.expired },
              { title: "Revoked Grants", items: grouped.revoked },
            ] as const
          ).map((section) => (
            <Card key={section.title}>
              <CardHeader>
                <CardTitle className="text-base">
                  {section.title} ({section.items.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {section.items.length === 0 ? (
                  <p className="text-xs text-charcoal/65">No grants in this category.</p>
                ) : (
                  section.items.map((grant) => (
                    <div
                      key={grant.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-navy">
                            {grant.recipientLabel}
                          </p>
                          <StatusBadge status={grant.status} />
                        </div>
                        <p className="text-xs text-charcoal/75">{grant.reportTitle}</p>
                        <p className="text-xs text-charcoal/65">
                          Purpose: {grant.purpose} •{" "}
                          {grant.canDownload ? "View & Download" : "View Only"} • Expires{" "}
                          {formatShortDate(grant.expiresAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {grant.shareToken && grant.status === "ACTIVE" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              const url = `${window.location.origin}/share/${grant.shareToken}`;
                              await navigator.clipboard?.writeText(url).catch(() => {});
                              showToast({
                                variant: "success",
                                title: "Share link copied",
                                description: url,
                              });
                            }}
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Copy Link
                          </Button>
                        ) : null}
                        {grant.status === "ACTIVE" ? (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setRevokeTarget(grant)}
                          >
                            Revoke
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
        title="Revoke Sharing Grant?"
        description={`Immediately revoke access for ${revokeTarget?.recipientLabel ?? "this recipient"}? Server-side token invalidation will enforce this in Phase 7.`}
        confirmLabel="Revoke Access"
        destructive
      />
    </DashboardLayout>
  );
}

export function PatientAccessRequestsPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <PatientAccessRequestsLive />;
  }
  return <PatientAccessRequestsFixture />;
}

function PatientAccessRequestsFixture() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<AccessRequest[]>(getAccessRequests);

  const handleDecision = (id: string, decision: "APPROVED" | "REJECTED") => {
    setRequests((prev) =>
      prev.map((req) =>
        req.id === id
          ? { ...req, status: decision, respondedAt: new Date().toISOString() }
          : req,
      ),
    );
    showToast({
      variant: decision === "APPROVED" ? "success" : "info",
      title: `Request ${decision.toLowerCase()} (Dev Preview)`,
      description:
        "Backend authorization and sharing_grants creation will execute in Phase 7.",
    });
  };

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Doctor Access Requests"
        description="Review incoming clinician requests and decide whether to grant time-bounded report access."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Access Requests" },
        ]}
      />

      <div className="space-y-4">
        {requests.map((req) => (
          <Card key={req.id}>
            <CardContent className="flex flex-col justify-between gap-4 p-6 lg:flex-row lg:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-navy">
                    {req.requesterDoctorName}
                  </h2>
                  <StatusBadge status={req.status} />
                </div>
                <p className="text-sm text-charcoal/80">{req.requesterInstitutionName}</p>
                <p className="text-xs text-charcoal/70">
                  <strong>Requested Report:</strong> {req.reportTitle} (
                  {req.verificationId})
                </p>
                <p className="text-xs text-charcoal/70">
                  <strong>Reason:</strong> {req.purpose} • <strong>Duration:</strong>{" "}
                  {req.requestedDurationHours} hours
                </p>
                <p className="text-[11px] text-charcoal/55">
                  Requested {formatDateTime(req.createdAt)}
                </p>
              </div>

              {req.status === "PENDING" ? (
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    variant="teal"
                    size="sm"
                    onClick={() => handleDecision(req.id, "APPROVED")}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Approve Consent
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDecision(req.id, "REJECTED")}
                  >
                    <XCircle className="h-4 w-4" />
                    Reject
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </DashboardLayout>
  );
}

export function PatientActivityPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <PatientActivityLive />;
  }
  const events = getAuditEvents();

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Record Activity & Access Audit"
        description="Chronological log of report issuance, consent decisions, and verification lookups."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Activity" },
        ]}
      />
      <Card>
        <CardContent className="p-6">
          <ActivityTimeline
            items={events.map((ev) => ({
              id: ev.id,
              title: `${ev.action.replace(/_/g, " ")} — ${ev.resourceId}`,
              detail: `${ev.actorDisplay}: ${ev.detail}`,
              timestamp: ev.createdAt,
              status: ev.outcome,
            }))}
          />
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
