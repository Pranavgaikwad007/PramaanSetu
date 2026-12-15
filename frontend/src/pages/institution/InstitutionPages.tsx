import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Cpu,
  FilePlus2,
  FileText,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { z } from "zod";
import { useOptionalAuth } from "@/app/useAuth";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import {
  InstitutionDashboardLive,
  InstitutionIssueReportLive,
  InstitutionPatientsLive,
  InstitutionReportDetailLive,
  InstitutionReportsLive,
  InstitutionTeamLive,
  InstitutionTransactionsLive,
} from "@/pages/institution/InstitutionLiveViews";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { DocumentPreviewModal } from "@/components/shared/DocumentPreviewModal";
import { FileDropzone } from "@/components/shared/FileDropzone";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { TransactionDetailsCard } from "@/components/shared/TransactionDetailsCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { Pagination, SearchFilterBar } from "@/components/ui/SearchPagination";
import { EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { computeFileSha256 } from "@/lib/crypto";
import { formatFileSize, formatShortDate } from "@/lib/fileValidation";
import {
  getInstitutionReports,
  getInstitutions,
  getTeamMembers,
  getTransactions,
} from "@/services/pramaanService";
import type { MedicalReport } from "@/types/domain";

const issuanceSchema = z.object({
  patientReference: z.string().min(4, "Enter patient reference ID or registered email."),
  reportCategory: z.string().min(2, "Select a report category."),
  reportTitle: z.string().min(4, "Enter a clear report title."),
  reportDate: z.string().min(1, "Select issue date."),
  referenceNumber: z.string().min(3, "Enter laboratory/hospital reference number."),
});

type IssuanceValues = z.infer<typeof issuanceSchema>;

export function InstitutionDashboardPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionDashboardLive />;
  }
  return <InstitutionDashboardFixture />;
}

function InstitutionDashboardFixture() {
  const institution = getInstitutions()[0];
  const reports = getInstitutionReports();
  const txs = getTransactions();

  const confirmedCount = txs.filter((t) => t.status === "CONFIRMED").length;
  const pendingCount = txs.filter(
    (t) => t.status === "QUEUED" || t.status === "SUBMITTED",
  ).length;
  const failedCount = txs.filter((t) => t.status === "FAILED").length;

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title={institution?.name ?? "Institution Portal"}
        description="Manage patient report issuance, cryptographic anchoring status, and institutional staff."
        breadcrumbs={[{ label: "Institution" }, { label: "Dashboard" }]}
        actions={
          <Link to="/institution/reports/new">
            <Button variant="royal" size="sm">
              <FilePlus2 className="h-4 w-4" />
              Issue Medical Report
            </Button>
          </Link>
        }
      />

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-teal/20 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3">
          <Building2 className="h-5 w-5 text-teal" />
          <div>
            <p className="text-sm font-bold text-navy">
              Institutional Verification Status
            </p>
            <p className="text-xs text-charcoal/70">
              Registration: {institution?.registrationNumber} • Signer:{" "}
              {institution?.issuerWalletAddress}
            </p>
          </div>
        </div>
        <StatusBadge status={institution?.approvalStatus ?? "APPROVED"} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Reports Issued"
          value={reports.length}
          icon={<FileText className="h-5 w-5" />}
          tone="navy"
        />
        <SummaryCard
          label="Confirmed Registrations"
          value={confirmedCount}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Pending Blockchain Tx"
          value={pendingCount}
          icon={<Cpu className="h-5 w-5" />}
          tone="amber"
        />
        <SummaryCard
          label="Failed Transactions"
          value={failedCount}
          icon={<AlertTriangle className="h-5 w-5" />}
          tone="crimson"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Report Issuance</CardTitle>
            <Link
              to="/institution/reports"
              className="text-xs font-semibold text-royal hover:underline"
            >
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {reports.slice(0, 4).map((r) => (
              <Link
                key={r.id}
                to={`/institution/reports/${r.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-3.5 hover:bg-periwinkle/20"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-navy">
                    {r.reportTitle}
                  </p>
                  <p className="text-xs text-charcoal/70">
                    {r.patientDisplayName} • {r.verificationId}
                  </p>
                </div>
                <StatusBadge status={r.lifecycleStatus} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-navy">
              Recent Blockchain Transactions (Fixtures)
            </h2>
            <Link
              to="/institution/transactions"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Monitor All
            </Link>
          </div>
          {txs.slice(0, 2).map((tx) => (
            <TransactionDetailsCard key={tx.id} tx={tx} canRetry />
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
}

export function InstitutionPatientsPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionPatientsLive />;
  }
  return <InstitutionPatientsFixture />;
}

function InstitutionPatientsFixture() {
  const { showToast } = useToast();
  const reports = getInstitutionReports();
  const [search, setSearch] = useState("");
  const [associateId, setAssociateId] = useState("");

  const patients = useMemo(() => {
    const unique = new Map<
      string,
      { id: string; name: string; refCode: string; count: number }
    >();
    for (const r of reports) {
      const existing = unique.get(r.patientUserId);
      if (existing) {
        existing.count += 1;
      } else {
        unique.set(r.patientUserId, {
          id: r.patientUserId,
          name: r.patientDisplayName,
          refCode: r.patientReferenceCode,
          count: 1,
        });
      }
    }
    const list = Array.from(unique.values());
    const q = search.trim().toLowerCase();
    return q
      ? list.filter(
          (p) => p.name.toLowerCase().includes(q) || p.refCode.toLowerCase().includes(q),
        )
      : list;
  }, [reports, search]);

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Associated Patients"
        description="Only patients associated with reports issued by your institution are visible."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Patients" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search associated patients by name or reference code..."
          />
          {patients.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No matching patients"
              description="No associated patient records match your search query."
            />
          ) : (
            <div className="space-y-3">
              {patients.map((p) => (
                <Card key={p.id}>
                  <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                    <div>
                      <p className="font-display text-base font-bold text-navy">
                        {p.name}
                      </p>
                      <p className="text-xs text-charcoal/70">
                        Reference: <span className="font-mono">{p.refCode}</span> •{" "}
                        {p.count} issued report(s)
                      </p>
                    </div>
                    <Link to={`/institution/patients/${p.id}`}>
                      <Button variant="outline" size="sm">
                        View Report History
                      </Button>
                    </Link>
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
              Associate Patient
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="assoc-patient">Patient Reference or Verified Email</Label>
            <Input
              id="assoc-patient"
              value={associateId}
              onChange={(e) => setAssociateId(e.target.value)}
              placeholder="e.g. PS-PAT-DEMO-104"
            />
            <Button
              variant="royal"
              size="sm"
              className="w-full"
              onClick={() =>
                showToast({
                  variant: "info",
                  title: "Patient association requires Phase 2–3 backend",
                  description:
                    "Verified patient lookup enforces strict institutional scoping server-side.",
                })
              }
            >
              Lookup & Associate
            </Button>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function InstitutionPatientDetailPage() {
  const { patientId } = useParams();
  const reports = getInstitutionReports().filter((r) => r.patientUserId === patientId);

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title={reports[0]?.patientDisplayName ?? "Patient Record History"}
        description={`Patient Reference: ${reports[0]?.patientReferenceCode ?? patientId}`}
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Patients", to: "/institution/patients" },
          { label: "History" },
        ]}
        actions={
          <Link to="/institution/reports/new">
            <Button variant="royal" size="sm">
              Issue New Report
            </Button>
          </Link>
        }
      />

      {reports.length === 0 ? (
        <EmptyState
          title="No reports found for patient"
          description="Unrelated patient records are never exposed."
        />
      ) : (
        <div className="space-y-3">
          {reports.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-semibold text-navy">{r.reportTitle}</p>
                  <p className="text-xs text-charcoal/70">
                    {r.verificationId} • {formatShortDate(r.reportDate)}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <StatusBadge status={r.lifecycleStatus} />
                  <Link to={`/institution/reports/${r.id}`}>
                    <Button variant="outline" size="sm">
                      Manage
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

export function InstitutionReportsPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionReportsLive />;
  }
  return <InstitutionReportsFixture />;
}

function InstitutionReportsFixture() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const reports = getInstitutionReports();

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const matchesQ =
        !q ||
        r.reportTitle.toLowerCase().includes(q) ||
        r.verificationId.toLowerCase().includes(q) ||
        r.patientDisplayName.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "ALL" ||
        r.lifecycleStatus === statusFilter ||
        r.currentVersion.anchorStatus === statusFilter;
      return matchesQ && matchesStatus;
    });
  }, [reports, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: ColumnDef<MedicalReport>[] = [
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
      key: "version",
      header: "Version",
      render: (r) => <span>v{r.currentVersion.versionNumber}</span>,
    },
    {
      key: "lifecycle",
      header: "Report Status",
      render: (r) => <StatusBadge status={r.lifecycleStatus} />,
    },
    {
      key: "anchor",
      header: "Blockchain Anchor",
      render: (r) => <StatusBadge status={r.currentVersion.anchorStatus} />,
    },
  ];

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Issued Reports"
        description="Track drafts, pending anchors, confirmed registrations, superseded versions, and revocations."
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

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search issued reports, verification ID, or patient..."
      >
        <Select
          aria-label="Filter issued reports by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[165px]"
        >
          <option value="ALL">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PENDING_ANCHOR">Pending Registration</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="FAILED">Failed Registration</option>
          <option value="SUPERSEDED">Superseded</option>
          <option value="REVOKED">Revoked</option>
        </Select>
      </SearchFilterBar>

      <div className="mt-5">
        <DataTable
          data={paged}
          columns={columns}
          keyExtractor={(r) => r.id}
          onRowClick={(r) => navigate(`/institution/reports/${r.id}`)}
        />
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

export function InstitutionIssueReportPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionIssueReportLive />;
  }
  return <InstitutionIssueReportFixture />;
}

function InstitutionIssueReportFixture() {
  const [step, setStep] = useState(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [computedSha256, setComputedSha256] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const {
    register,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<IssuanceValues>({
    resolver: zodResolver(issuanceSchema),
    defaultValues: {
      patientReference: "PS-PAT-DEMO-104",
      reportCategory: "Pathology",
      reportTitle: "",
      reportDate: "2026-12-12",
      referenceNumber: "",
    },
  });

  const handleFileSelected = async (file: File | null) => {
    setSelectedFile(file);
    setComputedSha256(null);
    if (!file) return;
    try {
      const digest = await computeFileSha256(file);
      setComputedSha256(digest);
    } catch {
      setComputedSha256(null);
    }
  };

  const nextStep = async () => {
    if (step === 1) {
      const ok = await trigger(["patientReference"]);
      if (ok) setStep(2);
      return;
    }
    if (step === 2) {
      const ok = await trigger([
        "reportCategory",
        "reportTitle",
        "reportDate",
        "referenceNumber",
      ]);
      if (ok) setStep(3);
      return;
    }
    if (step === 3) {
      if (!selectedFile) return;
      setStep(4);
      return;
    }
    if (step < 6) {
      setStep((s) => s + 1);
    }
  };

  const values = getValues();

  const stepLabels = [
    "1. Patient",
    "2. Report Info",
    "3. Document",
    "4. Review",
    "5. Confirm",
    "6. Status",
  ];

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Issue Medical Report"
        description="Six-step institutional issuance workflow with file validation, local SHA-256 fingerprinting, and future backend anchoring."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Issued Reports", to: "/institution/reports" },
          { label: "Issue Report" },
        ]}
      />

      {/* Stepper */}
      <ol className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {stepLabels.map((label, idx) => {
          const stepNum = idx + 1;
          const active = step === stepNum;
          const done = step > stepNum;
          return (
            <li
              key={label}
              className={`rounded-2xl border px-3 py-2.5 text-xs font-semibold ${
                active
                  ? "border-royal bg-royal text-white"
                  : done
                    ? "border-teal/30 bg-[var(--color-success-bg)] text-teal"
                    : "border-navy/10 bg-white text-charcoal/65"
              }`}
            >
              {label}
            </li>
          );
        })}
      </ol>

      <Card>
        <CardContent className="p-6 sm:p-8">
          {step === 1 ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-navy">
                Step 1: Select or Associate Patient
              </h2>
              <div>
                <Label htmlFor="issue-patient">Patient Reference ID or Email</Label>
                <Input
                  id="issue-patient"
                  className="mt-1.5"
                  {...register("patientReference")}
                />
                {errors.patientReference ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.patientReference.message}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-navy">
                Step 2: Enter Report Information
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="issue-cat">Report Category</Label>
                  <Select
                    id="issue-cat"
                    className="mt-1.5"
                    {...register("reportCategory")}
                  >
                    <option value="Pathology">Pathology</option>
                    <option value="Radiology">Radiology</option>
                    <option value="Biochemistry">Biochemistry</option>
                    <option value="Microbiology">Microbiology</option>
                    <option value="Discharge Summary">Discharge Summary</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="issue-date">Issue Date</Label>
                  <Input
                    id="issue-date"
                    type="date"
                    className="mt-1.5"
                    {...register("reportDate")}
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="issue-title">Report Title</Label>
                <Input
                  id="issue-title"
                  placeholder="e.g. Thyroid Function Panel (Synthetic)"
                  className="mt-1.5"
                  {...register("reportTitle")}
                />
                {errors.reportTitle ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.reportTitle.message}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor="issue-ref">Reference Number</Label>
                <Input
                  id="issue-ref"
                  placeholder="e.g. LAB-REF-2026-901"
                  className="mt-1.5"
                  {...register("referenceNumber")}
                />
                {errors.referenceNumber ? (
                  <p role="alert" className="mt-1 text-xs text-red-700">
                    {errors.referenceNumber.message}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-navy">
                Step 3: Upload Medical Document
              </h2>
              <FileDropzone file={selectedFile} onFileSelected={handleFileSelected} />
              {selectedFile ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-cloud p-4 text-xs">
                  <div>
                    <p className="font-semibold text-navy">Local SHA-256 Digest Ready</p>
                    <p className="mt-1 break-all font-mono text-charcoal/75">
                      {computedSha256 ?? "Calculating..."}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewOpen(true)}
                  >
                    Preview Document
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-navy">
                Step 4: Review Document Details
              </h2>
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Patient Reference</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    {values.patientReference}
                  </dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Category & Date</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    {values.reportCategory} • {values.reportDate}
                  </dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">Report Title</dt>
                  <dd className="mt-1 font-semibold text-navy">{values.reportTitle}</dd>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <dt className="text-xs text-charcoal/60">File</dt>
                  <dd className="mt-1 font-semibold text-navy">
                    {selectedFile?.name} (
                    {selectedFile ? formatFileSize(selectedFile.size) : "—"})
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}

          {step === 5 ? (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-bold text-navy">
                Step 5: Confirm Issuance
              </h2>
              <p className="text-sm text-charcoal/80">
                Confirming issuance submits the file for server-side AES-256-GCM
                encryption, private storage upload, and salted blockchain commitment
                anchoring.
              </p>
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
                <strong>Phase 1 Notice:</strong> Proceeding to Step 6 demonstrates the
                registration status state without fabricating a real blockchain
                transaction hash. Real upload & anchoring run in Phases 4–5.
              </div>
            </div>
          ) : null}

          {step === 6 ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-7 w-7 text-teal" />
                <div>
                  <h2 className="font-display text-xl font-bold text-navy">
                    Step 6: Issuance Queued (Backend Integration Pending)
                  </h2>
                  <p className="text-xs text-charcoal/70">
                    Local SHA-256 fingerprint verified; server encryption & on-chain
                    transaction submission await Phases 4–5.
                  </p>
                </div>
              </div>
              <div className="rounded-2xl bg-cloud p-4 text-xs">
                <p>
                  <strong>Status:</strong> Awaiting Phase 4–5 Backend Execution
                </p>
                <p className="mt-1 break-all font-mono">
                  <strong>Computed SHA-256:</strong> {computedSha256}
                </p>
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-navy/10 pt-5">
            <Button
              variant="outline"
              disabled={step === 1 || step === 6}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
            >
              Previous Step
            </Button>
            {step < 6 ? (
              <Button
                variant="royal"
                disabled={step === 3 && !selectedFile}
                onClick={nextStep}
              >
                {step === 5 ? "Confirm & View Status" : "Continue"}
              </Button>
            ) : (
              <Link to="/institution/reports">
                <Button variant="primary">Return to Issued Reports</Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>

      <DocumentPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={values.reportTitle || selectedFile?.name || "Uploaded Medical Document"}
        localFile={selectedFile}
      />
    </DashboardLayout>
  );
}

export function InstitutionReportDetailPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionReportDetailLive />;
  }
  return <InstitutionReportDetailFixture />;
}

function InstitutionReportDetailFixture() {
  const { reportId } = useParams();
  const { showToast } = useToast();
  const [correctOpen, setCorrectOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [correctionNote, setCorrectionNote] = useState("");
  const report = getInstitutionReports().find((r) => r.id === reportId);

  if (!report) {
    return (
      <DashboardLayout portal="institution">
        <EmptyState
          title="Report not found"
          description="No issued report matched this identifier."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title={report.reportTitle}
        description={`Patient: ${report.patientDisplayName} • ${report.verificationId}`}
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Issued Reports", to: "/institution/reports" },
          { label: report.verificationId },
        ]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setCorrectOpen(true)}>
              <RefreshCw className="h-4 w-4" />
              Issue Correction Version
            </Button>
            <Button variant="danger" size="sm" onClick={() => setRevokeOpen(true)}>
              Revoke Report
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Version & Anchor Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={report.lifecycleStatus} />
            <StatusBadge status={report.currentVersion.anchorStatus} />
          </div>
          <p className="font-mono text-xs text-charcoal/75">
            SHA-256: {report.currentVersion.documentSha256}
          </p>
        </CardContent>
      </Card>

      <Dialog
        open={correctOpen}
        onClose={() => setCorrectOpen(false)}
        title="Issue Superseding Correction Version"
        description="Creates version n+1 and marks the prior version SUPERSEDED on-chain in Phase 5."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="corr-note">Correction Reason</Label>
            <Textarea
              id="corr-note"
              value={correctionNote}
              onChange={(e) => setCorrectionNote(e.target.value)}
              placeholder="Explain what clinical or metadata item is corrected"
              className="mt-1.5"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCorrectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="royal"
              onClick={() => {
                setCorrectOpen(false);
                showToast({
                  variant: "info",
                  title: "Version supersession requires Phases 4–5 backend",
                  description: "Real supersession anchors supersedeReport() on-chain.",
                });
              }}
            >
              Submit Correction (Phase 4–5)
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={revokeOpen}
        onClose={() => setRevokeOpen(false)}
        onConfirm={() =>
          showToast({
            variant: "info",
            title: "Report revocation requires Phase 5 backend",
            description: "On-chain revokeReport() execution is scheduled for Phase 5.",
          })
        }
        title="Revoke Medical Report?"
        description="Revoking invalidates this report for all future public verifications. Requires Phase 5 smart contract execution."
        confirmLabel="Queue Revocation"
        destructive
      />
    </DashboardLayout>
  );
}

export function InstitutionTransactionsPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionTransactionsLive />;
  }
  const txs = getTransactions();

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Blockchain Transaction Monitor"
        description="Clearly labeled synthetic development fixtures showing queued, confirmed, and failed anchor states."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Transactions" },
        ]}
      />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {txs.map((tx) => (
          <TransactionDetailsCard key={tx.id} tx={tx} canRetry />
        ))}
      </div>
    </DashboardLayout>
  );
}

export function InstitutionTeamPage() {
  const auth = useOptionalAuth();
  if (auth?.user) {
    return <InstitutionTeamLive />;
  }
  return <InstitutionTeamFixture />;
}

function InstitutionTeamFixture() {
  const members = getTeamMembers();
  const { showToast } = useToast();
  const [inviteEmail, setInviteEmail] = useState("");

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Institutional Team & Issuers"
        description="Manage staff authorized to prepare and issue reports under your verified institution."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Team" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-8">
          {members.map((m) => (
            <Card key={m.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div>
                  <p className="font-semibold text-navy">{m.memberName}</p>
                  <p className="text-xs text-charcoal/70">{m.memberEmail}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={m.membershipRole} />
                  <StatusBadge status={m.status} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="h-fit lg:col-span-4">
          <CardHeader>
            <CardTitle className="text-base">Invite Staff Member</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Label htmlFor="invite-email">Staff Institutional Email</Label>
            <Input
              id="invite-email"
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="staff@hospital.org"
            />
            <Button
              variant="royal"
              size="sm"
              className="w-full"
              onClick={() =>
                showToast({
                  variant: "info",
                  title: "Team invitations require Phase 3 backend",
                  description:
                    "Institutional membership invitations will persist in PostgreSQL.",
                })
              }
            >
              Send Invitation
            </Button>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
