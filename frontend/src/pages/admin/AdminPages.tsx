import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Building2,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  FileCheck2,
  FileText,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Users,
  XCircle,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Dialog } from "@/components/ui/Dialog";
import { Label, Select, Textarea } from "@/components/ui/FormControls";
import { SearchFilterBar } from "@/components/ui/SearchPagination";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { formatDateTime, formatShortDate } from "@/lib/fileValidation";
import { portalApi } from "@/services/portalApi";
import type {
  AdminDoctorApiItem,
  AdminInstitutionApiItem,
  AdminPatientApiItem,
  AdminReportMetadataApiItem,
  AdminVerificationEventApiItem,
  AuditEventApiItem,
  ReportAccessEventApiItem,
  ReportRequestApiItem,
  SharingGrantApiItem,
} from "@/types/api";

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [selectedInstitutionId, setSelectedInstitutionId] = useState<string>("");

  const statsQuery = useQuery({
    queryKey: ["admin-stats"],
    queryFn: portalApi.getAdminStats,
    refetchInterval: 5000,
  });

  const institutionsQuery = useQuery({
    queryKey: ["admin-institutions", "ALL", ""],
    queryFn: () => portalApi.getAdminInstitutions("ALL", ""),
    refetchInterval: 5000,
  });

  const doctorsQuery = useQuery({
    queryKey: ["admin-doctors", "PENDING_VERIFICATION", ""],
    queryFn: () => portalApi.getAdminDoctors("PENDING_VERIFICATION", ""),
    refetchInterval: 5000,
  });

  const drilldownQuery = useQuery({
    queryKey: ["admin-institution-overview", selectedInstitutionId],
    queryFn: () => portalApi.getAdminInstitutionOverview(selectedInstitutionId),
    enabled: Boolean(selectedInstitutionId),
    refetchInterval: 5000,
  });

  const approveInstMutation = useMutation({
    mutationFn: portalApi.approveInstitution,
    onSuccess: (inst) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-institutions"] });
      void queryClient.invalidateQueries({ queryKey: ["approved-institutions"] });
      showToast({
        variant: "success",
        title: "Institution approved",
        description: `${inst.name} is now active for patient report requests.`,
      });
    },
  });

  const approveDoctorMutation = useMutation({
    mutationFn: portalApi.approveDoctor,
    onSuccess: (doc) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      showToast({
        variant: "success",
        title: "Doctor credentials verified",
        description: `${doc.full_name} is now verified.`,
      });
    },
  });

  const stats = statsQuery.data;
  const institutions = institutionsQuery.data ?? [];
  const pendingInstitutions = institutions.filter(
    (i) => i.approval_status === "PENDING_REVIEW",
  );
  const pendingDoctors = doctorsQuery.data ?? [];

  const handleRefreshAll = () => {
    void statsQuery.refetch();
    void institutionsQuery.refetch();
    void doctorsQuery.refetch();
    if (selectedInstitutionId) void drilldownQuery.refetch();
  };

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Platform Governance Overview"
        description="Live PostgreSQL platform counts, approvals, and institution drilldowns. Administrators never receive unrestricted access to patient medical report files."
        breadcrumbs={[{ label: "Admin" }, { label: "Overview" }]}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={handleRefreshAll}>
              <RefreshCw className="h-4 w-4" />
              Refresh Live Data
            </Button>
            <Link to="/admin/approvals">
              <Button variant="royal" size="sm">
                <ShieldCheck className="h-4 w-4" />
                Approvals Queue
              </Button>
            </Link>
          </>
        }
      />

      {statsQuery.isError ? (
        <ErrorState
          title="Unable to load live governance statistics"
          description={
            statsQuery.error instanceof Error
              ? statsQuery.error.message
              : "Database telemetry query failed."
          }
          onRetry={() => void statsQuery.refetch()}
        />
      ) : statsQuery.isLoading || !stats ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Registered Patients"
              value={stats.total_patients}
              hint="Verified PostgreSQL records"
              icon={<Users className="h-5 w-5" />}
              tone="navy"
            />
            <SummaryCard
              label="Registered Doctors"
              value={stats.total_doctors}
              hint={`${stats.approved_doctors} approved • ${stats.pending_doctors} pending`}
              icon={<Stethoscope className="h-5 w-5" />}
              tone="royal"
            />
            <SummaryCard
              label="Hospitals & Labs"
              value={stats.total_institutions}
              hint={`${stats.approved_institutions} approved • ${stats.pending_institutions} pending`}
              icon={<Building2 className="h-5 w-5" />}
              tone="teal"
            />
            <SummaryCard
              label="Total Issued Reports"
              value={stats.total_issued_reports}
              hint="Metadata count only"
              icon={<FileText className="h-5 w-5" />}
              tone="navy"
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Pending Report Requests"
              value={stats.pending_report_requests}
              hint={`${stats.processing_report_requests} in processing`}
              icon={<FileCheck2 className="h-5 w-5" />}
              tone="amber"
            />
            <SummaryCard
              label="Completed Report Requests"
              value={stats.completed_report_requests}
              hint={`${stats.rejected_report_requests} rejected`}
              icon={<CheckCircle2 className="h-5 w-5" />}
              tone="teal"
            />
            <SummaryCard
              label="Report Views"
              value={stats.report_views_count}
              hint="Recorded view events"
              icon={<Eye className="h-5 w-5" />}
              tone="royal"
            />
            <SummaryCard
              label="Report Downloads"
              value={stats.report_downloads_count}
              hint="Recorded download events"
              icon={<Download className="h-5 w-5" />}
              tone="navy"
            />
          </div>
        </>
      )}

      {/* Institution Selector Drilldown */}
      <Card className="mt-8">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Institution Scope Drilldown</CardTitle>
            <p className="mt-1 text-xs text-charcoal/70">
              Inspect a specific hospital or lab&apos;s associated patients, doctors,
              incoming report requests, non-PHI report metadata, and access activity.
            </p>
          </div>
          <Select
            aria-label="Select institution to inspect"
            value={selectedInstitutionId}
            onChange={(e) => setSelectedInstitutionId(e.target.value)}
            className="w-full sm:w-80"
          >
            <option value="">Choose a hospital or lab...</option>
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name} ({inst.approval_status})
              </option>
            ))}
          </Select>
        </CardHeader>
        <CardContent>
          {!selectedInstitutionId ? (
            <EmptyState
              icon={<Building2 className="h-6 w-6" />}
              title="Select an institution above"
              description="Choose any registered hospital or diagnostic laboratory to inspect its scoped records."
            />
          ) : drilldownQuery.isLoading ? (
            <Skeleton className="h-44 w-full" />
          ) : drilldownQuery.isError ? (
            <ErrorState
              title="Unable to load institution overview"
              description={
                drilldownQuery.error instanceof Error
                  ? drilldownQuery.error.message
                  : "Request failed."
              }
              onRetry={() => void drilldownQuery.refetch()}
            />
          ) : drilldownQuery.data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-[11px] uppercase text-charcoal/60">Status</p>
                  <div className="mt-1">
                    <StatusBadge
                      status={drilldownQuery.data.institution.approval_status}
                    />
                  </div>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-[11px] uppercase text-charcoal/60">Patients</p>
                  <p className="mt-1 font-display text-lg font-bold text-navy">
                    {drilldownQuery.data.associated_patients.length}
                  </p>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-[11px] uppercase text-charcoal/60">Doctors</p>
                  <p className="mt-1 font-display text-lg font-bold text-navy">
                    {drilldownQuery.data.affiliated_doctors.length}
                  </p>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-[11px] uppercase text-charcoal/60">Requests</p>
                  <p className="mt-1 font-display text-lg font-bold text-navy">
                    {drilldownQuery.data.report_requests.length}
                  </p>
                </div>
                <div className="rounded-xl bg-cloud p-3">
                  <p className="text-[11px] uppercase text-charcoal/60">Reports</p>
                  <p className="mt-1 font-display text-lg font-bold text-navy">
                    {drilldownQuery.data.issued_reports.length}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <Link to={`/admin/institutions/${selectedInstitutionId}`}>
                  <Button variant="outline" size="sm">
                    Open Full Institution Page
                  </Button>
                </Link>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Pending Approvals Snapshot */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Pending Institutions ({pendingInstitutions.length})</CardTitle>
            <Link
              to="/admin/approvals"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Manage All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingInstitutions.length === 0 ? (
              <p className="text-sm text-charcoal/65">
                No institutions pending approval.
              </p>
            ) : (
              pendingInstitutions.slice(0, 5).map((inst) => (
                <div
                  key={inst.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4"
                >
                  <div>
                    <p className="font-semibold text-navy">{inst.name}</p>
                    <p className="text-xs text-charcoal/70">
                      {inst.institution_type.replace(/_/g, " ")} •{" "}
                      {inst.registration_number}
                    </p>
                  </div>
                  <Button
                    variant="teal"
                    size="sm"
                    disabled={approveInstMutation.isPending}
                    onClick={() => approveInstMutation.mutate(inst.id)}
                  >
                    Approve
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Pending Doctors ({pendingDoctors.length})</CardTitle>
            <Link
              to="/admin/approvals"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Manage All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {pendingDoctors.length === 0 ? (
              <p className="text-sm text-charcoal/65">No doctors pending verification.</p>
            ) : (
              pendingDoctors.slice(0, 5).map((doc) => (
                <div
                  key={doc.doctor_profile_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4"
                >
                  <div>
                    <p className="font-semibold text-navy">{doc.full_name}</p>
                    <p className="text-xs text-charcoal/70">
                      {doc.specialization} • {doc.medical_registration_number}
                    </p>
                  </div>
                  <Button
                    variant="teal"
                    size="sm"
                    disabled={approveDoctorMutation.isPending}
                    onClick={() => approveDoctorMutation.mutate(doc.doctor_profile_id)}
                  >
                    Verify Doctor
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"patients" | "doctors">("patients");
  const [search, setSearch] = useState("");
  const [doctorStatusFilter, setDoctorStatusFilter] = useState("ALL");

  const patientsQuery = useQuery({
    queryKey: ["admin-patients", search],
    queryFn: () => portalApi.getAdminPatients(search),
    refetchInterval: 5000,
  });

  const doctorsQuery = useQuery({
    queryKey: ["admin-doctors", doctorStatusFilter, search],
    queryFn: () => portalApi.getAdminDoctors(doctorStatusFilter, search),
    refetchInterval: 5000,
  });

  const approveDoctorMutation = useMutation({
    mutationFn: portalApi.approveDoctor,
    onSuccess: (doc) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "success",
        title: "Doctor approved",
        description: `${doc.full_name} credentials marked VERIFIED.`,
      });
    },
  });

  const patientColumns: ColumnDef<AdminPatientApiItem>[] = [
    {
      key: "name",
      header: "Patient",
      render: (p) => (
        <div>
          <p className="font-semibold text-navy">{p.full_name}</p>
          <p className="text-xs text-charcoal/65">{p.email}</p>
        </div>
      ),
    },
    {
      key: "ref",
      header: "Reference Code",
      render: (p) => (
        <span className="font-mono text-xs">{p.patient_reference_code}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <StatusBadge status={p.account_status} />,
    },
    {
      key: "counts",
      header: "Reports / Requests",
      render: (p) => (
        <span className="text-xs text-charcoal/80">
          {p.report_count} reports • {p.request_count} requests
        </span>
      ),
    },
    {
      key: "created",
      header: "Registered",
      render: (p) => (
        <span className="text-xs text-charcoal/65">{formatDateTime(p.created_at)}</span>
      ),
    },
  ];

  const doctorColumns: ColumnDef<AdminDoctorApiItem>[] = [
    {
      key: "name",
      header: "Clinician",
      render: (d) => (
        <div>
          <p className="font-semibold text-navy">{d.full_name}</p>
          <p className="text-xs text-charcoal/65">{d.email}</p>
        </div>
      ),
    },
    {
      key: "reg",
      header: "Registration & Council",
      render: (d) => (
        <div>
          <p className="font-mono text-xs text-navy">{d.medical_registration_number}</p>
          <p className="text-xs text-charcoal/65">{d.registering_council}</p>
        </div>
      ),
    },
    {
      key: "spec",
      header: "Specialization",
      render: (d) => <span>{d.specialization}</span>,
    },
    {
      key: "status",
      header: "Verification",
      render: (d) => <StatusBadge status={d.verification_status} />,
    },
    {
      key: "actions",
      header: "Actions",
      render: (d) =>
        d.verification_status === "PENDING_VERIFICATION" ? (
          <Button
            variant="teal"
            size="sm"
            disabled={approveDoctorMutation.isPending}
            onClick={() => approveDoctorMutation.mutate(d.doctor_profile_id)}
          >
            Approve
          </Button>
        ) : (
          <span className="text-xs text-charcoal/55">—</span>
        ),
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Patient & Doctor Directory"
        description="Live PostgreSQL patient and clinician registries with credential verification state."
        breadcrumbs={[{ label: "Admin", to: "/admin/dashboard" }, { label: "Users" }]}
        actions={
          <div className="inline-flex rounded-full border border-navy/15 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab("patients")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "patients" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Patients ({patientsQuery.data?.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setTab("doctors")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "doctors" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Doctors ({doctorsQuery.data?.length ?? 0})
            </button>
          </div>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "patients"
            ? "Search patients by name, email, or reference code..."
            : "Search doctors by name, license number, or specialty..."
        }
      >
        {tab === "doctors" ? (
          <Select
            aria-label="Filter doctors by status"
            value={doctorStatusFilter}
            onChange={(e) => setDoctorStatusFilter(e.target.value)}
            className="w-auto min-w-[170px]"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING_VERIFICATION">Pending Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
          </Select>
        ) : null}
      </SearchFilterBar>

      <div className="mt-5">
        {tab === "patients" ? (
          patientsQuery.isLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : patientsQuery.isError ? (
            <ErrorState
              title="Unable to load registered patients"
              description={
                patientsQuery.error instanceof Error
                  ? patientsQuery.error.message
                  : "Backend error."
              }
              onRetry={() => void patientsQuery.refetch()}
            />
          ) : (patientsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="No registered patients found"
              description="Registered patient accounts appear here automatically."
            />
          ) : (
            <DataTable
              data={patientsQuery.data ?? []}
              columns={patientColumns}
              keyExtractor={(p) => p.user_id}
            />
          )
        ) : doctorsQuery.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : doctorsQuery.isError ? (
          <ErrorState
            title="Unable to load registered doctors"
            description={
              doctorsQuery.error instanceof Error
                ? doctorsQuery.error.message
                : "Backend error."
            }
            onRetry={() => void doctorsQuery.refetch()}
          />
        ) : (doctorsQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="No registered doctors found"
            description="Registered doctor applications appear here automatically."
          />
        ) : (
          <DataTable
            data={doctorsQuery.data ?? []}
            columns={doctorColumns}
            keyExtractor={(d) => d.doctor_profile_id}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminInstitutionsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const instQuery = useQuery({
    queryKey: ["admin-institutions", statusFilter, search],
    queryFn: () => portalApi.getAdminInstitutions(statusFilter, search),
    refetchInterval: 5000,
  });

  const columns: ColumnDef<AdminInstitutionApiItem>[] = [
    {
      key: "name",
      header: "Institution",
      render: (i) => (
        <div>
          <p className="font-semibold text-navy">{i.name}</p>
          <p className="text-xs text-charcoal/65">
            {i.registration_number} • {i.official_email}
          </p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (i) => <span>{i.institution_type.replace(/_/g, " ")}</span>,
    },
    {
      key: "status",
      header: "Approval",
      render: (i) => <StatusBadge status={i.approval_status} />,
    },
    {
      key: "counts",
      header: "Patients / Requests / Reports",
      render: (i) => (
        <span className="text-xs text-charcoal/80">
          {i.associated_patient_count} patients • {i.pending_request_count} open reqs •{" "}
          {i.issued_report_count} reports
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Healthcare Institutions"
        description="Registered hospitals and diagnostic laboratories with live counts and scope drilldowns."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Institutions" },
        ]}
      />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search institutions..."
      >
        <Select
          aria-label="Filter institutions by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-auto min-w-[160px]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING_REVIEW">Pending Review</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="REVOKED">Revoked</option>
        </Select>
      </SearchFilterBar>

      <div className="mt-5">
        {instQuery.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : instQuery.isError ? (
          <ErrorState
            title="Unable to load institutions"
            description={
              instQuery.error instanceof Error
                ? instQuery.error.message
                : "Backend query failed."
            }
            onRetry={() => void instQuery.refetch()}
          />
        ) : (instQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="No healthcare institutions registered"
            description="Submitted hospitals and diagnostic laboratories will appear here."
          />
        ) : (
          <DataTable
            data={instQuery.data ?? []}
            columns={columns}
            keyExtractor={(i) => i.id}
            onRowClick={(i) => navigate(`/admin/institutions/${i.id}`)}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminInstitutionDetailPage() {
  const { institutionId } = useParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const overviewQuery = useQuery({
    queryKey: ["admin-institution-overview", institutionId],
    queryFn: () => portalApi.getAdminInstitutionOverview(institutionId ?? ""),
    enabled: Boolean(institutionId),
    refetchInterval: 5000,
  });

  const approveMutation = useMutation({
    mutationFn: portalApi.approveInstitution,
    onSuccess: (inst) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-institution-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-institutions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["approved-institutions"] });
      showToast({
        variant: "success",
        title: "Institution approved",
        description: `${inst.name} is now active.`,
      });
    },
  });

  if (overviewQuery.isLoading) {
    return (
      <DashboardLayout portal="admin">
        <Skeleton className="h-64 w-full" />
      </DashboardLayout>
    );
  }

  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <DashboardLayout portal="admin">
        <ErrorState
          title="Unable to load institution details"
          description={
            overviewQuery.error instanceof Error
              ? overviewQuery.error.message
              : "Institution was not found."
          }
          onRetry={() => void overviewQuery.refetch()}
        />
      </DashboardLayout>
    );
  }

  const data = overviewQuery.data;
  const inst = data.institution;

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title={inst.name}
        description={`${inst.institution_type.replace(/_/g, " ")} • Reg: ${inst.registration_number}`}
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Institutions", to: "/admin/institutions" },
          { label: inst.name },
        ]}
        actions={
          <>
            <StatusBadge status={inst.approval_status} />
            {inst.approval_status !== "APPROVED" ? (
              <Button
                variant="teal"
                size="sm"
                disabled={approveMutation.isPending}
                onClick={() => approveMutation.mutate(inst.id)}
              >
                Approve Institution
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Associated Patients"
          value={data.associated_patients.length}
          icon={<Users className="h-5 w-5" />}
          tone="navy"
        />
        <SummaryCard
          label="Affiliated Doctors"
          value={data.affiliated_doctors.length}
          icon={<Stethoscope className="h-5 w-5" />}
          tone="royal"
        />
        <SummaryCard
          label="Report Requests"
          value={data.report_requests.length}
          icon={<FileCheck2 className="h-5 w-5" />}
          tone="amber"
        />
        <SummaryCard
          label="Issued Reports (Metadata)"
          value={data.issued_reports.length}
          icon={<FileText className="h-5 w-5" />}
          tone="teal"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Associated Patients</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.associated_patients.length === 0 ? (
              <p className="text-sm text-charcoal/65">No associated patients yet.</p>
            ) : (
              data.associated_patients.map((p) => (
                <div
                  key={p.patient_user_id}
                  className="flex items-center justify-between rounded-xl bg-cloud p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-navy">{p.full_name}</p>
                    <p className="text-charcoal/65">{p.email}</p>
                  </div>
                  <StatusBadge status={p.association_status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Incoming Report Requests</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.report_requests.length === 0 ? (
              <p className="text-sm text-charcoal/65">No report requests recorded.</p>
            ) : (
              data.report_requests.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl bg-cloud p-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-navy">{r.report_type}</p>
                    <p className="text-charcoal/65">
                      {r.patient_name} • {formatShortDate(r.test_date)}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function AdminApprovalsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [rejectInstTarget, setRejectInstTarget] =
    useState<AdminInstitutionApiItem | null>(null);
  const [rejectDocTarget, setRejectDocTarget] = useState<AdminDoctorApiItem | null>(null);
  const [reasonText, setReasonText] = useState("");

  const instQuery = useQuery({
    queryKey: ["admin-institutions", "ALL", ""],
    queryFn: () => portalApi.getAdminInstitutions("ALL", ""),
    refetchInterval: 5000,
  });

  const docsQuery = useQuery({
    queryKey: ["admin-doctors", "ALL", ""],
    queryFn: () => portalApi.getAdminDoctors("ALL", ""),
    refetchInterval: 5000,
  });

  const approveInstMutation = useMutation({
    mutationFn: portalApi.approveInstitution,
    onSuccess: (inst) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-institutions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      void queryClient.invalidateQueries({ queryKey: ["approved-institutions"] });
      showToast({
        variant: "success",
        title: "Institution approved",
        description: `${inst.name} is now approved for trusted operations.`,
      });
    },
  });

  const rejectInstMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      portalApi.rejectInstitution(id, reason),
    onSuccess: (inst) => {
      setRejectInstTarget(null);
      setReasonText("");
      void queryClient.invalidateQueries({ queryKey: ["admin-institutions"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "info",
        title: "Institution rejected",
        description: `${inst.name} status set to REJECTED.`,
      });
    },
  });

  const approveDocMutation = useMutation({
    mutationFn: portalApi.approveDoctor,
    onSuccess: (doc) => {
      void queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "success",
        title: "Doctor verified",
        description: `${doc.full_name} is now VERIFIED.`,
      });
    },
  });

  const rejectDocMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      portalApi.rejectDoctor(id, reason),
    onSuccess: (doc) => {
      setRejectDocTarget(null);
      setReasonText("");
      void queryClient.invalidateQueries({ queryKey: ["admin-doctors"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "info",
        title: "Doctor verification rejected",
        description: `${doc.full_name} status set to REJECTED.`,
      });
    },
  });

  const institutions = instQuery.data ?? [];
  const doctors = docsQuery.data ?? [];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Governance Approvals Queue"
        description="Review healthcare institution onboarding applications and clinician medical registration verifications."
        breadcrumbs={[{ label: "Admin", to: "/admin/dashboard" }, { label: "Approvals" }]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void instQuery.refetch();
              void docsQuery.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <div className="space-y-8">
        <div>
          <h2 className="mb-3 font-display text-lg font-bold text-navy">
            Healthcare Institutions ({institutions.length})
          </h2>
          {instQuery.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : institutions.length === 0 ? (
            <EmptyState
              title="No institutions queued"
              description="Registered hospitals and diagnostic labs appear here."
            />
          ) : (
            <div className="space-y-3">
              {institutions.map((inst) => (
                <Card key={inst.id}>
                  <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-navy">
                          {inst.name}
                        </h3>
                        <StatusBadge status={inst.approval_status} />
                      </div>
                      <p className="mt-1 text-xs text-charcoal/70">
                        {inst.institution_type.replace(/_/g, " ")} • Reg:{" "}
                        {inst.registration_number} • {inst.official_email}
                      </p>
                      <p className="mt-1 text-xs text-charcoal/65">
                        {inst.address_summary}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {inst.approval_status !== "APPROVED" ? (
                        <Button
                          variant="teal"
                          size="sm"
                          disabled={approveInstMutation.isPending}
                          onClick={() => approveInstMutation.mutate(inst.id)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Approve
                        </Button>
                      ) : null}
                      {inst.approval_status === "PENDING_REVIEW" ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setRejectInstTarget(inst)}
                        >
                          <XCircle className="h-4 w-4" />
                          Reject
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="mb-3 font-display text-lg font-bold text-navy">
            Doctor Credential Verification ({doctors.length})
          </h2>
          {docsQuery.isLoading ? (
            <Skeleton className="h-40 w-full" />
          ) : doctors.length === 0 ? (
            <EmptyState
              title="No doctor verification applications"
              description="Registered clinicians awaiting credential review appear here."
            />
          ) : (
            <div className="space-y-3">
              {doctors.map((doc) => (
                <Card key={doc.doctor_profile_id}>
                  <CardContent className="flex flex-col justify-between gap-4 p-5 lg:flex-row lg:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-navy">
                          {doc.full_name}
                        </h3>
                        <StatusBadge status={doc.verification_status} />
                      </div>
                      <p className="mt-1 text-xs text-charcoal/70">
                        {doc.specialization} • Reg:{" "}
                        <span className="font-mono">
                          {doc.medical_registration_number}
                        </span>{" "}
                        ({doc.registering_council})
                      </p>
                      <p className="mt-1 text-xs text-charcoal/65">{doc.email}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {doc.verification_status !== "VERIFIED" ? (
                        <Button
                          variant="teal"
                          size="sm"
                          disabled={approveDocMutation.isPending}
                          onClick={() => approveDocMutation.mutate(doc.doctor_profile_id)}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Approve Verification
                        </Button>
                      ) : null}
                      {doc.verification_status === "PENDING_VERIFICATION" ? (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setRejectDocTarget(doc)}
                        >
                          <XCircle className="h-4 w-4" />
                          Reject
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={Boolean(rejectInstTarget || rejectDocTarget)}
        onClose={() => {
          setRejectInstTarget(null);
          setRejectDocTarget(null);
          setReasonText("");
        }}
        title="Confirm Governance Rejection"
        description="State a clear reason for audit traceability (minimum 5 characters)."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="admin-reject-reason">Rejection Reason</Label>
            <Textarea
              id="admin-reject-reason"
              value={reasonText}
              onChange={(e) => setReasonText(e.target.value)}
              placeholder="Explain missing registration or verification details..."
              className="mt-1.5"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRejectInstTarget(null);
                setRejectDocTarget(null);
                setReasonText("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={reasonText.trim().length < 5}
              onClick={() => {
                if (rejectInstTarget) {
                  rejectInstMutation.mutate({
                    id: rejectInstTarget.id,
                    reason: reasonText.trim(),
                  });
                } else if (rejectDocTarget) {
                  rejectDocMutation.mutate({
                    id: rejectDocTarget.doctor_profile_id,
                    reason: reasonText.trim(),
                  });
                }
              }}
            >
              Submit Rejection
            </Button>
          </div>
        </div>
      </Dialog>
    </DashboardLayout>
  );
}

export function AdminReportsMonitorPage() {
  const [tab, setTab] = useState<
    "metadata" | "requests" | "activity" | "sharing" | "verifications"
  >("requests");
  const [search, setSearch] = useState("");

  const metadataQuery = useQuery({
    queryKey: ["admin-report-metadata", search],
    queryFn: () => portalApi.getAdminReportMetadata("ALL", search),
    refetchInterval: 5000,
  });

  const requestsQuery = useQuery({
    queryKey: ["admin-report-requests"],
    queryFn: () => portalApi.getAdminReportRequests("ALL", "ALL"),
    refetchInterval: 5000,
  });

  const eventsQuery = useQuery({
    queryKey: ["admin-report-access-events"],
    queryFn: () => portalApi.getAdminReportAccessEvents("ALL"),
    refetchInterval: 5000,
  });

  const sharesQuery = useQuery({
    queryKey: ["admin-sharing-grants"],
    queryFn: portalApi.getAdminSharingGrants,
    refetchInterval: 10000,
  });

  const verificationsQuery = useQuery({
    queryKey: ["admin-verification-events"],
    queryFn: portalApi.getAdminVerificationEvents,
    refetchInterval: 10000,
  });

  const filteredRequests = useMemo(() => {
    const items = requestsQuery.data ?? [];
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (r) =>
        r.patient_name.toLowerCase().includes(q) ||
        r.institution_name.toLowerCase().includes(q) ||
        r.report_type.toLowerCase().includes(q),
    );
  }, [requestsQuery.data, search]);

  const requestCols: ColumnDef<ReportRequestApiItem>[] = [
    {
      key: "patient",
      header: "Patient",
      render: (r) => <span className="font-semibold text-navy">{r.patient_name}</span>,
    },
    {
      key: "institution",
      header: "Institution",
      render: (r) => <span>{r.institution_name}</span>,
    },
    {
      key: "reportType",
      header: "Report Type",
      render: (r) => <span>{r.report_type}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "updated",
      header: "Updated",
      render: (r) => (
        <span className="text-xs text-charcoal/65">{formatDateTime(r.updated_at)}</span>
      ),
    },
  ];

  const metadataCols: ColumnDef<AdminReportMetadataApiItem>[] = [
    {
      key: "title",
      header: "Report Metadata (No Clinical File Access)",
      render: (m) => (
        <div>
          <p className="font-semibold text-navy">{m.report_title}</p>
          <p className="font-mono text-xs text-charcoal/65">{m.verification_id}</p>
        </div>
      ),
    },
    {
      key: "inst",
      header: "Issuing Institution",
      render: (m) => <span>{m.institution_name}</span>,
    },
    {
      key: "patient",
      header: "Patient",
      render: (m) => <span>{m.patient_name}</span>,
    },
    {
      key: "status",
      header: "Lifecycle",
      render: (m) => <StatusBadge status={m.lifecycle_status} />,
    },
  ];

  const accessCols: ColumnDef<ReportAccessEventApiItem>[] = [
    {
      key: "type",
      header: "Event",
      render: (a) => <StatusBadge status={a.event_type} />,
    },
    {
      key: "report",
      header: "Report",
      render: (a) => (
        <div>
          <p className="font-semibold text-navy">{a.report_title}</p>
          <p className="font-mono text-xs text-charcoal/65">{a.verification_id}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (a) => (
        <span>
          {a.actor_name} ({a.actor_role})
        </span>
      ),
    },
    {
      key: "time",
      header: "Timestamp",
      render: (a) => (
        <span className="text-xs text-charcoal/65">{formatDateTime(a.created_at)}</span>
      ),
    },
  ];

  const sharingCols: ColumnDef<SharingGrantApiItem>[] = [
    {
      key: "report",
      header: "Shared Report",
      render: (s) => (
        <div>
          <p className="font-semibold text-navy">{s.report_title}</p>
          <p className="font-mono text-xs text-charcoal/65">{s.verification_id}</p>
        </div>
      ),
    },
    {
      key: "parties",
      header: "Patient → Doctor",
      render: (s) => (
        <span className="text-xs">
          {s.patient_name} → <strong>{s.grantee_name ?? "Link"}</strong>
        </span>
      ),
    },
    {
      key: "status",
      header: "Consent Status",
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: "views",
      header: "Views / Expires",
      render: (s) => (
        <span className="text-xs text-charcoal/70">
          {s.view_count} views • Exp {formatShortDate(s.expires_at)}
        </span>
      ),
    },
  ];

  const verificationCols: ColumnDef<AdminVerificationEventApiItem>[] = [
    {
      key: "vid",
      header: "Verification ID",
      render: (v) => (
        <span className="font-mono font-semibold text-navy">
          {v.verification_id_input}
        </span>
      ),
    },
    {
      key: "method",
      header: "Method",
      render: (v) => <span className="text-xs">{v.verification_method}</span>,
    },
    {
      key: "verdict",
      header: "Verdict",
      render: (v) => <StatusBadge status={v.verdict} />,
    },
    {
      key: "time",
      header: "Verified At",
      render: (v) => (
        <span className="text-xs text-charcoal/65">{formatDateTime(v.verified_at)}</span>
      ),
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Reports, Requests & Access Telemetry"
        description="Privacy-preserving metadata monitor. Clinical document contents remain encrypted and restricted."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Reports Monitor" },
        ]}
        actions={
          <div className="inline-flex flex-wrap rounded-full border border-navy/15 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab("requests")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "requests" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Requests ({requestsQuery.data?.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setTab("metadata")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "metadata" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Metadata ({metadataQuery.data?.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setTab("activity")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "activity" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Views/Downloads ({eventsQuery.data?.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setTab("sharing")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "sharing" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Sharing Grants ({sharesQuery.data?.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setTab("verifications")}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === "verifications" ? "bg-navy text-white" : "text-navy"
              }`}
            >
              Verifications ({verificationsQuery.data?.length ?? 0})
            </button>
          </div>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by patient, institution, or report..."
      />

      <div className="mt-5">
        {tab === "requests" ? (
          filteredRequests.length === 0 ? (
            <EmptyState
              title="No report requests recorded"
              description="Patient report requests addressed to approved institutions appear here."
            />
          ) : (
            <DataTable
              data={filteredRequests}
              columns={requestCols}
              keyExtractor={(r) => r.id}
            />
          )
        ) : tab === "metadata" ? (
          (metadataQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="No issued medical reports yet"
              description="Report issuance metadata appears here once approved institutions upload reports."
            />
          ) : (
            <DataTable
              data={metadataQuery.data ?? []}
              columns={metadataCols}
              keyExtractor={(m) => m.id}
            />
          )
        ) : tab === "activity" ? (
          (eventsQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="No report views or downloads recorded"
              description="Actual view and download telemetry will appear here when reports are accessed."
            />
          ) : (
            <DataTable
              data={eventsQuery.data ?? []}
              columns={accessCols}
              keyExtractor={(a) => a.id}
            />
          )
        ) : tab === "sharing" ? (
          (sharesQuery.data ?? []).length === 0 ? (
            <EmptyState
              title="No sharing grants recorded"
              description="Patient-controlled clinician consent grants appear here."
            />
          ) : (
            <DataTable
              data={sharesQuery.data ?? []}
              columns={sharingCols}
              keyExtractor={(s) => s.id}
            />
          )
        ) : (verificationsQuery.data ?? []).length === 0 ? (
          <EmptyState
            title="No public verification lookups yet"
            description="Public verification verdicts appear here (without patient PII)."
          />
        ) : (
          <DataTable
            data={verificationsQuery.data ?? []}
            columns={verificationCols}
            keyExtractor={(v) => v.id}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminTransactionsPage() {
  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Blockchain Transaction Monitor"
        description="Smart contract anchoring integration is scheduled for Sprint 2 / Phase 5."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Transactions" },
        ]}
      />
      <EmptyState
        icon={<Cpu className="h-6 w-6" />}
        title="Blockchain Monitoring Scheduled for Sprint 2"
        description="No fabricated transaction hashes or simulated anchors are displayed. Smart contract issuer authorization and commitment transactions activate in Sprint 2."
      />
    </DashboardLayout>
  );
}

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState("");
  const auditQuery = useQuery({
    queryKey: ["admin-audit-events", search],
    queryFn: () => portalApi.getAuditEvents(1, 50, search),
    refetchInterval: 5000,
  });

  const columns: ColumnDef<AuditEventApiItem>[] = [
    {
      key: "action",
      header: "Action",
      render: (e) => (
        <div>
          <p className="font-semibold text-navy">{e.action.replace(/_/g, " ")}</p>
          <p className="text-xs text-charcoal/65">
            {e.resource_type} • {e.resource_id}
          </p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Actor Role",
      render: (e) => <span className="font-mono text-xs">{e.actor_role}</span>,
    },
    {
      key: "outcome",
      header: "Outcome",
      render: (e) => <StatusBadge status={e.outcome} />,
    },
    {
      key: "time",
      header: "Timestamp",
      render: (e) => (
        <span className="text-xs text-charcoal/65">{formatDateTime(e.created_at)}</span>
      ),
    },
  ];

  const items = auditQuery.data?.items ?? [];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Security & Governance Audit Logs"
        description="Append-oriented PostgreSQL audit trail across authentication, approvals, and report requests."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Audit Logs" },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={() => void auditQuery.refetch()}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter audit logs by action name..."
      />

      <div className="mt-5">
        {auditQuery.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : auditQuery.isError ? (
          <ErrorState
            title="Unable to load audit logs"
            description={
              auditQuery.error instanceof Error
                ? auditQuery.error.message
                : "Backend query failed."
            }
            onRetry={() => void auditQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Activity className="h-6 w-6" />}
            title="No audit events recorded"
            description="Authentication and governance actions are logged here automatically."
          />
        ) : (
          <DataTable data={items} columns={columns} keyExtractor={(e) => e.id} />
        )}
      </div>
    </DashboardLayout>
  );
}

export function AdminSecurityPage() {
  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Security & Access Controls"
        description="Server-side JWT verification, PostgreSQL RBAC, and Row Level Security posture."
        breadcrumbs={[{ label: "Admin", to: "/admin/dashboard" }, { label: "Security" }]}
      />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-royal" />
            Active Sprint 1 Security Boundaries
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5 text-sm text-charcoal/80">
          <p>
            • Supabase Auth ES256 JWKS verification enforced on every protected FastAPI
            route.
          </p>
          <p>
            • Role authorization sourced strictly from PostgreSQL{" "}
            <code className="font-mono text-xs">user_roles</code> — never from editable
            browser storage or unverified client claims.
          </p>
          <p>
            • Deny-by-default PostgreSQL Row Level Security active on all 18 domain
            tables.
          </p>
          <p>
            • Private Supabase Storage buckets ({" "}
            <code className="font-mono text-xs">medical-reports</code>,{" "}
            <code className="font-mono text-xs">institution-verification</code>) remain
            locked with zero public access.
          </p>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
