import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FilePlus2,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { Link } from "react-router";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { PageHeader } from "@/components/shared/PageHeader";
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
import type { ReportRequestApiItem, ReportRequestStatusApi } from "@/types/api";

export function InstitutionRequestsPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [rejectTarget, setRejectTarget] = useState<ReportRequestApiItem | null>(null);
  const [rejectNote, setRejectNote] = useState("");

  const institutionQuery = useQuery({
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

  const associateMutation = useMutation({
    mutationFn: portalApi.associateInstitutionPatient,
    onSuccess: (assoc) => {
      void queryClient.invalidateQueries({ queryKey: ["institution-patients"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "success",
        title: "Patient association verified",
        description: `${assoc.full_name} is now formally associated with your institution.`,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Association failed",
        description: err instanceof Error ? err.message : "Action failed.",
      });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({
      requestId,
      status,
      statusNote,
    }: {
      requestId: string;
      status: ReportRequestStatusApi;
      statusNote?: string;
    }) =>
      portalApi.updateInstitutionReportRequestStatus(requestId, {
        status,
        statusNote,
      }),
    onSuccess: (updated) => {
      setRejectTarget(null);
      setRejectNote("");
      void queryClient.invalidateQueries({ queryKey: ["institution-report-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["patient-report-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "success",
        title: `Request marked ${updated.status}`,
        description: `${updated.patient_name}'s request for ${updated.report_type} was updated.`,
      });
    },
    onError: (err) => {
      showToast({
        variant: "error",
        title: "Status update failed",
        description: err instanceof Error ? err.message : "Update failed.",
      });
    },
  });

  const institution = institutionQuery.data;
  const isApproved = institution?.approval_status === "APPROVED";
  const associatedIds = useMemo(
    () => new Set((patientsQuery.data ?? []).map((p) => p.patient_user_id)),
    [patientsQuery.data],
  );

  const filtered = useMemo(() => {
    const items = requestsQuery.data ?? [];
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      const matchesQ =
        !q ||
        r.patient_name.toLowerCase().includes(q) ||
        r.report_type.toLowerCase().includes(q) ||
        (r.reference_number ?? "").toLowerCase().includes(q) ||
        (r.patient_reference_code ?? "").toLowerCase().includes(q);
      const matchesStatus = statusFilter === "ALL" || r.status === statusFilter;
      return matchesQ && matchesStatus;
    });
  }, [requestsQuery.data, search, statusFilter]);

  return (
    <DashboardLayout portal="institution">
      <PageHeader
        title="Incoming Report Requests"
        description="Patient medical report requests addressed exclusively to your institution ID."
        breadcrumbs={[
          { label: "Institution", to: "/institution/dashboard" },
          { label: "Report Requests" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void institutionQuery.refetch();
              void requestsQuery.refetch();
              void patientsQuery.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh Queue
          </Button>
        }
      />

      {institution && !isApproved ? (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">
              Institution Approval Status: {institution.approval_status}
            </p>
            <p className="mt-0.5">
              Patients can only send requests after a Super Administrator approves your
              institution. Processing requests and verifying patient associations remain
              disabled until approval.
            </p>
          </div>
        </div>
      ) : null}

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by patient name, reference code, or report type..."
      >
        <Select
          aria-label="Filter incoming report requests"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-auto min-w-[160px]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PENDING">Pending</option>
          <option value="PROCESSING">Processing</option>
          <option value="FULFILLED">Fulfilled</option>
          <option value="REJECTED">Rejected</option>
        </Select>
      </SearchFilterBar>

      <div className="mt-5">
        {requestsQuery.isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : requestsQuery.isError ? (
          <ErrorState
            title="Unable to load incoming report requests"
            description={
              requestsQuery.error instanceof Error
                ? requestsQuery.error.message
                : "Backend query failed."
            }
            onRetry={() => void requestsQuery.refetch()}
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<FileCheck2 className="h-6 w-6" />}
            title="No incoming report requests"
            description="Only requests explicitly submitted by patients to your institution appear here."
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((req) => {
              const isAssociated = associatedIds.has(req.patient_user_id);
              return (
                <Card key={req.id}>
                  <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-3">
                    <div>
                      <CardTitle className="text-base">{req.report_type}</CardTitle>
                      <p className="mt-0.5 text-xs text-charcoal/70">
                        Patient:{" "}
                        <span className="font-semibold text-navy">
                          {req.patient_name}
                        </span>{" "}
                        {req.patient_reference_code ? (
                          <span className="font-mono">
                            ({req.patient_reference_code})
                          </span>
                        ) : null}
                        {" • "}Test Date: {formatShortDate(req.test_date)}
                        {req.reference_number
                          ? ` • Receipt: ${req.reference_number}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={isAssociated ? "ACTIVE" : "PENDING"} />
                      <StatusBadge status={req.status} />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pt-0">
                    {req.patient_message ? (
                      <p className="rounded-xl bg-cloud p-3 text-xs text-charcoal/80">
                        <span className="font-semibold text-navy">Patient Note: </span>
                        {req.patient_message}
                      </p>
                    ) : null}
                    {req.status_note ? (
                      <p className="rounded-xl bg-periwinkle/20 p-3 text-xs text-navy">
                        <span className="font-semibold">Institution Note: </span>
                        {req.status_note}
                      </p>
                    ) : null}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-navy/10 pt-3">
                      <span className="text-[11px] text-charcoal/60">
                        Submitted {formatDateTime(req.created_at)}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {!isAssociated ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!isApproved || associateMutation.isPending}
                            onClick={() => associateMutation.mutate(req.patient_user_id)}
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Verify Patient Association
                          </Button>
                        ) : null}
                        {req.status === "PENDING" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!isApproved || statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({
                                requestId: req.id,
                                status: "PROCESSING",
                                statusNote:
                                  "Request accepted and queued for preparation.",
                              })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Processing
                          </Button>
                        ) : null}
                        {req.status !== "FULFILLED" &&
                        req.status !== "REJECTED" &&
                        isApproved &&
                        isAssociated ? (
                          <Link
                            to={`/institution/reports/new?requestId=${encodeURIComponent(req.id)}&patientId=${encodeURIComponent(req.patient_user_id)}&title=${encodeURIComponent(req.report_type)}&date=${encodeURIComponent(req.test_date)}&ref=${encodeURIComponent(req.reference_number ?? "")}`}
                          >
                            <Button variant="royal" size="sm">
                              <FilePlus2 className="h-3.5 w-3.5" />
                              Upload & Issue Report
                            </Button>
                          </Link>
                        ) : null}
                        {req.status === "FULFILLED" && req.linked_report_id ? (
                          <Link to={`/institution/reports/${req.linked_report_id}`}>
                            <Button variant="teal" size="sm">
                              <ExternalLink className="h-3.5 w-3.5" />
                              Open Issued Report
                            </Button>
                          </Link>
                        ) : null}
                        {req.status !== "FULFILLED" && req.status !== "REJECTED" ? (
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={!isApproved || statusMutation.isPending}
                            onClick={() => setRejectTarget(req)}
                          >
                            Reject
                          </Button>
                        ) : null}
                      </div>
                    </div>
                    {!isAssociated &&
                    req.status !== "FULFILLED" &&
                    req.status !== "REJECTED" ? (
                      <p className="text-[11px] text-amber-800">
                        Verify patient association above before uploading and issuing the
                        encrypted medical report.
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <Dialog
        open={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectNote("");
        }}
        title="Reject Report Request"
        description={`Provide a brief explanation for rejecting ${rejectTarget?.patient_name ?? "patient"}'s request.`}
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="inst-reject-note">Reason / Guidance</Label>
            <Textarea
              id="inst-reject-note"
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="e.g. Receipt number could not be matched; please re-check sample ID."
              className="mt-1.5"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setRejectTarget(null);
                setRejectNote("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={statusMutation.isPending}
              onClick={() => {
                if (!rejectTarget) return;
                statusMutation.mutate({
                  requestId: rejectTarget.id,
                  status: "REJECTED",
                  statusNote:
                    rejectNote.trim() || "Rejected by institution records team.",
                });
              }}
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Dialog>
    </DashboardLayout>
  );
}
