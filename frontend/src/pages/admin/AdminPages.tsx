import { useMemo, useState } from "react";
import {
  Activity,
  Building2,
  CheckCircle2,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { DEV_USERS } from "@/fixtures/devFixtures";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { SummaryCard } from "@/components/shared/SummaryCard";
import { TransactionDetailsCard } from "@/components/shared/TransactionDetailsCard";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { ConfirmDialog, Dialog } from "@/components/ui/Dialog";
import { Label, Select, Textarea } from "@/components/ui/FormControls";
import { Pagination, SearchFilterBar } from "@/components/ui/SearchPagination";
import { EmptyState } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { formatDateTime, formatShortDate } from "@/lib/fileValidation";
import {
  getAuditEvents,
  getInstitutionReports,
  getInstitutions,
  getTransactions,
} from "@/services/pramaanService";
import type { AuditEvent, Institution, MedicalReport, User } from "@/types/domain";

export function AdminDashboardPage() {
  const institutions = getInstitutions();
  const reports = getInstitutionReports();
  const txs = getTransactions();
  const audits = getAuditEvents();

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Platform Governance Overview"
        description="Monitor institution onboarding approvals, report anchoring health, security events, and audit logs. Administrators do not receive unrestricted access to medical document contents."
        breadcrumbs={[{ label: "Admin" }, { label: "Overview" }]}
        actions={
          <Link to="/admin/approvals">
            <Button variant="royal" size="sm">
              <ShieldCheck className="h-4 w-4" />
              Review Approvals Queue
            </Button>
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Pending Institutions"
          value={institutions.filter((i) => i.approvalStatus === "PENDING_REVIEW").length}
          icon={<Building2 className="h-5 w-5" />}
          tone="amber"
        />
        <SummaryCard
          label="Approved Issuers"
          value={institutions.filter((i) => i.approvalStatus === "APPROVED").length}
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Registered Reports"
          value={reports.length}
          hint="Metadata only (PHI restricted)"
          icon={<FileText className="h-5 w-5" />}
          tone="navy"
        />
        <SummaryCard
          label="Denied / Failed Events"
          value={
            audits.filter((a) => a.outcome !== "SUCCESS").length +
            txs.filter((t) => t.status === "FAILED").length
          }
          icon={<ShieldAlert className="h-5 w-5" />}
          tone="crimson"
        />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Institution Onboarding Queue</CardTitle>
            <Link
              to="/admin/approvals"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Open Queue
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {institutions.map((inst) => (
              <Link
                key={inst.id}
                to={`/admin/institutions/${inst.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-4 hover:bg-periwinkle/20"
              >
                <div>
                  <p className="font-semibold text-navy">{inst.name}</p>
                  <p className="text-xs text-charcoal/70">
                    {inst.institutionType} • {inst.registrationNumber}
                  </p>
                </div>
                <StatusBadge status={inst.approvalStatus} />
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Security & Audit Events</CardTitle>
            <Link
              to="/admin/audit-logs"
              className="text-xs font-semibold text-royal hover:underline"
            >
              Full Audit Log
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {audits.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-navy/10 bg-cloud/70 p-3.5"
              >
                <div>
                  <p className="text-xs font-bold text-navy">{ev.action}</p>
                  <p className="mt-0.5 text-xs text-charcoal/70">{ev.detail}</p>
                </div>
                <StatusBadge status={ev.outcome} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function AdminUsersPage() {
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const users: User[] = Object.values(DEV_USERS);

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.primaryRole.toLowerCase().includes(q)
    );
  });

  const columns: ColumnDef<User>[] = [
    {
      key: "name",
      header: "Account",
      render: (u) => (
        <div>
          <p className="font-semibold text-navy">{u.fullName}</p>
          <p className="text-xs text-charcoal/65">{u.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (u) => <StatusBadge status={u.primaryRole} />,
    },
    {
      key: "status",
      header: "Account Status",
      render: (u) => <StatusBadge status={u.accountStatus} />,
    },
    {
      key: "actions",
      header: "Governance",
      render: () => (
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            showToast({
              variant: "info",
              title: "User governance requires Phase 3 & 8 backend",
              description:
                "Role changes and account suspensions require server-side Super Admin authorization.",
            })
          }
        >
          Manage
        </Button>
      ),
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="User Accounts (Fixtures)"
        description="Review registered roles and account verification state."
        breadcrumbs={[{ label: "Admin", to: "/admin/dashboard" }, { label: "Users" }]}
      />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search users by name, email, or role..."
      />
      <div className="mt-5">
        <DataTable data={filtered} columns={columns} keyExtractor={(u) => u.id} />
      </div>
    </DashboardLayout>
  );
}

export function AdminInstitutionsPage() {
  const navigate = useNavigate();
  const institutions = getInstitutions();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const filtered = institutions.filter((inst) => {
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      inst.name.toLowerCase().includes(q) ||
      inst.registrationNumber.toLowerCase().includes(q);
    const matchesStatus = statusFilter === "ALL" || inst.approvalStatus === statusFilter;
    return matchesQ && matchesStatus;
  });

  const columns: ColumnDef<Institution>[] = [
    {
      key: "name",
      header: "Institution",
      render: (i) => (
        <div>
          <p className="font-semibold text-navy">{i.name}</p>
          <p className="text-xs text-charcoal/65">{i.registrationNumber}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Type",
      render: (i) => <span>{i.institutionType.replace(/_/g, " ")}</span>,
    },
    {
      key: "status",
      header: "Approval",
      render: (i) => <StatusBadge status={i.approvalStatus} />,
    },
    {
      key: "onchain",
      header: "On-Chain Issuer",
      render: (i) => (
        <span className="text-xs font-semibold text-navy">
          {i.onchainAuthorized ? "Authorized" : "Not Authorized"}
        </span>
      ),
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Healthcare Institutions"
        description="Registered hospitals, diagnostic laboratories, and specialty clinics."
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
          <option value="SUSPENDED">Suspended</option>
          <option value="REVOKED">Revoked</option>
        </Select>
      </SearchFilterBar>
      <div className="mt-5">
        <DataTable
          data={filtered}
          columns={columns}
          keyExtractor={(i) => i.id}
          onRowClick={(i) => navigate(`/admin/institutions/${i.id}`)}
        />
      </div>
    </DashboardLayout>
  );
}

export function AdminInstitutionDetailPage() {
  const { institutionId } = useParams();
  const { showToast } = useToast();
  const [approveConfirm, setApproveConfirm] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");
  const institution = getInstitutions().find((i) => i.id === institutionId);

  if (!institution) {
    return (
      <DashboardLayout portal="admin">
        <EmptyState
          title="Institution not found"
          description="No matching institution record in fixtures."
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title={institution.name}
        description={`${institution.institutionType.replace(/_/g, " ")} • ${institution.registrationNumber}`}
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Institutions", to: "/admin/institutions" },
          { label: institution.registrationNumber },
        ]}
        actions={
          <>
            <Button variant="teal" size="sm" onClick={() => setApproveConfirm(true)}>
              <CheckCircle2 className="h-4 w-4" />
              Approve & Authorize
            </Button>
            <Button variant="danger" size="sm" onClick={() => setRejectOpen(true)}>
              <XCircle className="h-4 w-4" />
              Reject / Suspend
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Institutional Verification Dossier</CardTitle>
            <StatusBadge status={institution.approvalStatus} />
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-charcoal/60">Official Email</p>
            <p className="font-medium text-navy">{institution.officialEmail}</p>
          </div>
          <div>
            <p className="text-xs text-charcoal/60">Signer Reference</p>
            <p className="font-mono text-xs text-navy">
              {institution.issuerWalletAddress ?? "Not provided"}
            </p>
          </div>
          <div>
            <p className="text-xs text-charcoal/60">Address</p>
            <p className="text-charcoal/80">{institution.addressSummary}</p>
          </div>
          <div>
            <p className="text-xs text-charcoal/60">Submitted</p>
            <p className="text-charcoal/80">{formatDateTime(institution.submittedAt)}</p>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={approveConfirm}
        onClose={() => setApproveConfirm(false)}
        onConfirm={() =>
          showToast({
            variant: "info",
            title: "Approval requires Phases 3 & 5 backend",
            description:
              "Approving an institution transitions PostgreSQL status and queues authorizeIssuer() on-chain.",
          })
        }
        title="Approve Healthcare Institution?"
        description={`Confirm administrative approval and on-chain issuer authorization for ${institution.name}? Requires server-side Super Admin authorization in Phases 3 & 5.`}
        confirmLabel="Confirm Approval"
      />

      <Dialog
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title="Reject or Suspend Institution"
        description="Provide a mandatory governance reason recorded in the audit trail."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="admin-reject-reason">Reason</Label>
            <Textarea
              id="admin-reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Specify missing accreditation or compliance reason..."
              className="mt-1.5"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setRejectOpen(false);
                showToast({
                  variant: "info",
                  title: "Governance action requires Phases 3 & 8 backend",
                  description: "Suspension/rejection persists via Super Admin API.",
                });
              }}
            >
              Confirm Action
            </Button>
          </div>
        </div>
      </Dialog>
    </DashboardLayout>
  );
}

export function AdminApprovalsPage() {
  const { showToast } = useToast();
  const [institutions, setInstitutions] = useState(getInstitutions);
  const [confirmTarget, setConfirmTarget] = useState<Institution | null>(null);

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Institution Onboarding Approvals"
        description="Verify hospital and laboratory credentials before authorizing report issuance."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Approvals Queue" },
        ]}
      />

      <div className="space-y-4">
        {institutions.map((inst) => (
          <Card key={inst.id}>
            <CardContent className="flex flex-col justify-between gap-4 p-6 lg:flex-row lg:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-navy">
                    {inst.name}
                  </h2>
                  <StatusBadge status={inst.approvalStatus} />
                </div>
                <p className="text-xs text-charcoal/75">
                  {inst.institutionType} • Reg: {inst.registrationNumber} •{" "}
                  {inst.officialEmail}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={`/admin/institutions/${inst.id}`}>
                  <Button variant="outline" size="sm">
                    Inspect Dossier
                  </Button>
                </Link>
                {inst.approvalStatus === "PENDING_REVIEW" ? (
                  <Button variant="teal" size="sm" onClick={() => setConfirmTarget(inst)}>
                    Approve (Preview)
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (!confirmTarget) return;
          setInstitutions((prev) =>
            prev.map((i) =>
              i.id === confirmTarget.id
                ? { ...i, approvalStatus: "APPROVED", onchainAuthorized: true }
                : i,
            ),
          );
          showToast({
            variant: "info",
            title: "Preview status updated",
            description:
              "Real institutional approval & on-chain authorizeIssuer() run in Phases 3 & 5.",
          });
        }}
        title="Approve Institution?"
        description={`Confirm approval for ${confirmTarget?.name ?? "this institution"}?`}
        confirmLabel="Approve Institution"
      />
    </DashboardLayout>
  );
}

export function AdminReportsMonitorPage() {
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const reports = getInstitutionReports();

  const filtered = reports.filter((r) => {
    const q = search.trim().toLowerCase();
    return (
      !q ||
      r.verificationId.toLowerCase().includes(q) ||
      r.institutionName.toLowerCase().includes(q) ||
      r.reportCategory.toLowerCase().includes(q)
    );
  });

  const columns: ColumnDef<MedicalReport>[] = [
    {
      key: "verId",
      header: "Verification ID",
      render: (r) => (
        <span className="font-mono font-semibold text-navy">{r.verificationId}</span>
      ),
    },
    {
      key: "issuer",
      header: "Issuer",
      render: (r) => <span>{r.institutionName}</span>,
    },
    {
      key: "cat",
      header: "Category",
      render: (r) => <span>{r.reportCategory}</span>,
    },
    {
      key: "status",
      header: "Lifecycle",
      render: (r) => <StatusBadge status={r.lifecycleStatus} />,
    },
    {
      key: "anchor",
      header: "Anchor",
      render: (r) => <StatusBadge status={r.currentVersion.anchorStatus} />,
    },
    {
      key: "date",
      header: "Issued",
      render: (r) => <span>{formatShortDate(r.reportDate)}</span>,
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Report Registration Monitor"
        description="Lifecycle and anchor metadata only. Administrators cannot view raw private medical contents."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Reports Monitor" },
        ]}
      />

      <div className="mb-4 flex items-center gap-2 rounded-2xl border border-navy/10 bg-white px-4 py-3 text-xs text-charcoal/80">
        <Lock className="h-4 w-4 text-teal" />
        <span>
          Privacy Boundary Enforced: Document decryption is restricted to patients,
          issuers, and consented clinicians.
        </span>
      </div>

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by verification ID, issuer, or category..."
      />

      <div className="mt-5">
        <DataTable data={filtered} columns={columns} keyExtractor={(r) => r.id} />
      </div>
    </DashboardLayout>
  );
}

export function AdminTransactionsPage() {
  const txs = getTransactions();

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Global Blockchain Transactions (Fixtures)"
        description="Monitor anchoring, supersession, revocation, and retry queues."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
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

export function AdminAuditLogsPage() {
  const events = getAuditEvents();
  const [search, setSearch] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      const matchesQ =
        !q ||
        ev.action.toLowerCase().includes(q) ||
        ev.resourceId.toLowerCase().includes(q) ||
        ev.actorDisplay.toLowerCase().includes(q);
      const matchesOutcome = outcomeFilter === "ALL" || ev.outcome === outcomeFilter;
      return matchesQ && matchesOutcome;
    });
  }, [events, search, outcomeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: ColumnDef<AuditEvent>[] = [
    {
      key: "action",
      header: "Action",
      render: (e) => (
        <div>
          <p className="font-mono text-xs font-bold text-navy">{e.action}</p>
          <p className="text-xs text-charcoal/70">{e.detail}</p>
        </div>
      ),
    },
    {
      key: "actor",
      header: "Actor",
      render: (e) => (
        <div>
          <p className="text-xs font-semibold text-navy">{e.actorDisplay}</p>
          <p className="text-[11px] text-charcoal/60">{e.actorRole}</p>
        </div>
      ),
    },
    {
      key: "resource",
      header: "Resource",
      render: (e) => (
        <span className="font-mono text-xs text-charcoal/80">{e.resourceId}</span>
      ),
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
        <span className="text-xs text-charcoal/70">{formatDateTime(e.createdAt)}</span>
      ),
    },
  ];

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Platform Audit Logs"
        description="Append-only security and access accountability records."
        breadcrumbs={[
          { label: "Admin", to: "/admin/dashboard" },
          { label: "Audit Logs" },
        ]}
      />
      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search action, actor, or resource ID..."
      >
        <Select
          aria-label="Filter audit logs by outcome"
          value={outcomeFilter}
          onChange={(e) => {
            setOutcomeFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[140px]"
        >
          <option value="ALL">All Outcomes</option>
          <option value="SUCCESS">Success</option>
          <option value="DENIED">Denied</option>
          <option value="FAILURE">Failure</option>
        </Select>
      </SearchFilterBar>
      <div className="mt-5">
        <DataTable data={paged} columns={columns} keyExtractor={(e) => e.id} />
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

export function AdminSecurityPage() {
  const deniedEvents = getAuditEvents().filter((e) => e.outcome !== "SUCCESS");

  return (
    <DashboardLayout portal="admin">
      <PageHeader
        title="Security Events & Guardrails"
        description="Denied authorization attempts, key-management status, and production security posture."
        breadcrumbs={[{ label: "Admin", to: "/admin/dashboard" }, { label: "Security" }]}
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <SummaryCard
          label="Denied Access Attempts"
          value={deniedEvents.length}
          icon={<ShieldAlert className="h-5 w-5" />}
          tone="crimson"
        />
        <SummaryCard
          label="Production Dev-Bypass"
          value="Disabled"
          hint="Build-time guarded"
          icon={<Lock className="h-5 w-5" />}
          tone="teal"
        />
        <SummaryCard
          label="Server RBAC Enforcement"
          value="Phase 3 Target"
          icon={<Activity className="h-5 w-5" />}
          tone="royal"
        />
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Recent Security Alerts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {deniedEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50/50 p-4"
            >
              <div>
                <p className="font-mono text-xs font-bold text-navy">{ev.action}</p>
                <p className="mt-1 text-xs text-charcoal/80">{ev.detail}</p>
              </div>
              <StatusBadge status={ev.outcome} />
            </div>
          ))}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
