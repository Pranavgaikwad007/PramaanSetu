import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, FilePlus2, RefreshCw } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { DataTable, type ColumnDef } from "@/components/shared/DataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label, Select, Textarea } from "@/components/ui/FormControls";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { useToast } from "@/components/ui/useToast";
import { formatDateTime, formatShortDate } from "@/lib/fileValidation";
import { portalApi } from "@/services/portalApi";
import type { ReportRequestApiItem } from "@/types/api";

const requestSchema = z.object({
  institutionId: z.string().min(1, "Select an approved hospital or diagnostic lab."),
  reportType: z.string().min(2, "Enter the diagnostic report type."),
  testDate: z.string().min(1, "Select the diagnostic test or visit date."),
  referenceNumber: z.string().optional(),
  patientMessage: z.string().optional(),
});

type RequestFormValues = z.infer<typeof requestSchema>;

const REPORT_TYPE_SUGGESTIONS = [
  "Complete Blood Count (CBC)",
  "Lipid Profile",
  "HbA1c Diabetes Panel",
  "Liver Function Test (LFT)",
  "Thyroid Profile",
  "Chest X-Ray Report",
];

export function PatientRequestReportPage() {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const institutionsQuery = useQuery({
    queryKey: ["approved-institutions"],
    queryFn: portalApi.getApprovedInstitutions,
    refetchInterval: 10000,
  });

  const requestsQuery = useQuery({
    queryKey: ["patient-report-requests"],
    queryFn: portalApi.getMyReportRequests,
    refetchInterval: 5000,
  });

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<RequestFormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      institutionId: "",
      reportType: "",
      testDate: new Date().toISOString().slice(0, 10),
      referenceNumber: "",
      patientMessage: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: portalApi.createReportRequest,
    onSuccess: (created) => {
      setSubmitError(null);
      reset({
        institutionId: "",
        reportType: "",
        testDate: new Date().toISOString().slice(0, 10),
        referenceNumber: "",
        patientMessage: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["patient-report-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["institution-report-requests"] });
      void queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      showToast({
        variant: "success",
        title: "Report request submitted",
        description: `Sent to ${created.institution_name} (status: ${created.status}).`,
      });
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : "Could not submit report request.";
      setSubmitError(msg);
      showToast({
        variant: "error",
        title: "Request submission failed",
        description: msg,
      });
    },
  });

  const onSubmit = (values: RequestFormValues) => {
    setSubmitError(null);
    createMutation.mutate({
      institutionId: values.institutionId,
      reportType: values.reportType,
      testDate: values.testDate,
      referenceNumber: values.referenceNumber,
      patientMessage: values.patientMessage,
    });
  };

  const approvedInstitutions = institutionsQuery.data ?? [];
  const requests = requestsQuery.data ?? [];

  const columns: ColumnDef<ReportRequestApiItem>[] = [
    {
      key: "institution",
      header: "Hospital / Lab",
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.institution_name}</p>
          <p className="text-xs text-charcoal/65">
            {r.institution_type.replace(/_/g, " ")}
          </p>
        </div>
      ),
    },
    {
      key: "reportType",
      header: "Report Requested",
      render: (r) => (
        <div>
          <p className="font-medium text-charcoal">{r.report_type}</p>
          {r.reference_number ? (
            <p className="font-mono text-xs text-charcoal/60">
              Ref: {r.reference_number}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "testDate",
      header: "Test Date",
      render: (r) => <span className="tabular-nums">{formatShortDate(r.test_date)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div>
          <StatusBadge status={r.status} />
          {r.status_note ? (
            <p className="mt-1 max-w-[200px] truncate text-[11px] text-charcoal/70">
              {r.status_note}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "updatedAt",
      header: "Updated",
      render: (r) => (
        <span className="text-xs text-charcoal/65">{formatDateTime(r.updated_at)}</span>
      ),
    },
  ];

  return (
    <DashboardLayout portal="patient">
      <PageHeader
        title="Request Medical Report"
        description="Submit a report issuance request directly to a verified and approved hospital or diagnostic laboratory."
        breadcrumbs={[
          { label: "Patient", to: "/patient/dashboard" },
          { label: "Request Report" },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void institutionsQuery.refetch();
              void requestsQuery.refetch();
            }}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FilePlus2 className="h-4 w-4 text-royal" />
              New Report Issuance Request
            </CardTitle>
          </CardHeader>
          <CardContent>
            {institutionsQuery.isLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : institutionsQuery.isError ? (
              <ErrorState
                title="Unable to load approved institutions"
                description={
                  institutionsQuery.error instanceof Error
                    ? institutionsQuery.error.message
                    : "Backend unavailable."
                }
                onRetry={() => void institutionsQuery.refetch()}
              />
            ) : approvedInstitutions.length === 0 ? (
              <EmptyState
                icon={<Building2 className="h-6 w-6" />}
                title="No approved hospitals or labs yet"
                description="Once an administrator approves a registered hospital or diagnostic laboratory, it will appear here for patient report requests."
              />
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div>
                  <Label htmlFor="req-institution">
                    Approved Hospital or Diagnostic Laboratory
                  </Label>
                  <Select
                    id="req-institution"
                    className="mt-1.5"
                    {...register("institutionId")}
                  >
                    <option value="">Select an approved institution...</option>
                    {approvedInstitutions.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.name} ({inst.institution_type.replace(/_/g, " ")})
                      </option>
                    ))}
                  </Select>
                  {errors.institutionId ? (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {errors.institutionId.message}
                    </p>
                  ) : null}
                </div>

                <div>
                  <Label htmlFor="req-report-type">Report Type / Test Name</Label>
                  <Input
                    id="req-report-type"
                    placeholder="e.g. Complete Blood Count (CBC)"
                    className="mt-1.5"
                    {...register("reportType")}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {REPORT_TYPE_SUGGESTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          setValue("reportType", item, { shouldValidate: true })
                        }
                        className="rounded-full border border-navy/12 bg-cloud px-2.5 py-1 text-[11px] font-medium text-navy hover:bg-periwinkle/30 cursor-pointer"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  {errors.reportType ? (
                    <p role="alert" className="mt-1 text-xs text-red-700">
                      {errors.reportType.message}
                    </p>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="req-test-date">Test / Visit Date</Label>
                    <Input
                      id="req-test-date"
                      type="date"
                      className="mt-1.5"
                      {...register("testDate")}
                    />
                    {errors.testDate ? (
                      <p role="alert" className="mt-1 text-xs text-red-700">
                        {errors.testDate.message}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <Label htmlFor="req-ref-num">
                      Receipt / Reference No. (Optional)
                    </Label>
                    <Input
                      id="req-ref-num"
                      placeholder="e.g. LAB-REC-2026-01"
                      className="mt-1.5"
                      {...register("referenceNumber")}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="req-message">Short Message (Optional)</Label>
                  <Textarea
                    id="req-message"
                    placeholder="Add visit details, department, or sample timing notes..."
                    className="mt-1.5"
                    {...register("patientMessage")}
                  />
                </div>

                {submitError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                  >
                    {submitError}
                  </p>
                ) : null}

                <Button
                  type="submit"
                  variant="royal"
                  className="w-full"
                  disabled={createMutation.isPending}
                >
                  {createMutation.isPending
                    ? "Submitting Request..."
                    : "Submit Report Request"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>My Report Request History ({requests.length})</CardTitle>
            <span className="text-xs text-charcoal/60">Auto-syncs every 5s</span>
          </CardHeader>
          <CardContent>
            {requestsQuery.isLoading ? (
              <Skeleton className="h-48 w-full" />
            ) : requestsQuery.isError ? (
              <ErrorState
                title="Unable to load your report requests"
                description={
                  requestsQuery.error instanceof Error
                    ? requestsQuery.error.message
                    : "Request failed."
                }
                onRetry={() => void requestsQuery.refetch()}
              />
            ) : requests.length === 0 ? (
              <EmptyState
                title="No report requests submitted yet"
                description="Select an approved hospital or diagnostic lab on the left to request your medical report."
              />
            ) : (
              <DataTable
                data={requests}
                columns={columns}
                keyExtractor={(item) => item.id}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
