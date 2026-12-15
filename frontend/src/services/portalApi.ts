import { apiFetchBlob, apiRequest } from "@/services/apiClient";
import type {
  AccessRequestApiItem,
  AdminDoctorApiItem,
  AdminInstitutionApiItem,
  AdminInstitutionDrilldownApi,
  AdminPatientApiItem,
  AdminReportMetadataApiItem,
  AdminStatsApi,
  AdminVerificationEventApiItem,
  ApprovedDoctorOption,
  ApprovedInstitutionOption,
  AuditEventApiItem,
  DoctorProfileApi,
  InstitutionApi,
  InstitutionMembershipApiItem,
  InstitutionPatientApiItem,
  MedicalReportApiItem,
  NotificationApiItem,
  PaginatedApiResponse,
  PatientProfileApi,
  PublicVerificationApiItem,
  ReportAccessEventApiItem,
  ReportRequestApiItem,
  ReportRequestStatusApi,
  SharingGrantApiItem,
} from "@/types/api";

export const portalApi = {
  // Patient APIs
  getMyPatientProfile: () => apiRequest<PatientProfileApi>("/api/v1/patients/me"),
  getMyPatientReports: () =>
    apiRequest<MedicalReportApiItem[]>("/api/v1/patients/me/reports"),
  getMyReportRequests: () =>
    apiRequest<ReportRequestApiItem[]>("/api/v1/patients/me/report-requests"),
  createReportRequest: (payload: {
    institutionId: string;
    reportType: string;
    testDate: string;
    referenceNumber?: string;
    patientMessage?: string;
  }) =>
    apiRequest<ReportRequestApiItem>("/api/v1/patients/me/report-requests", {
      method: "POST",
      body: JSON.stringify({
        institution_id: payload.institutionId,
        report_type: payload.reportType,
        test_date: payload.testDate,
        reference_number: payload.referenceNumber || null,
        patient_message: payload.patientMessage || null,
      }),
    }),
  getApprovedInstitutions: () =>
    apiRequest<ApprovedInstitutionOption[]>("/api/v1/institutions/approved"),

  // Doctor APIs
  getMyDoctorProfile: () => apiRequest<DoctorProfileApi>("/api/v1/doctors/me"),
  getDoctorAuthorizedReports: () =>
    apiRequest<MedicalReportApiItem[]>("/api/v1/doctors/me/authorized-reports"),

  // Institution APIs
  getMyInstitution: () => apiRequest<InstitutionApi>("/api/v1/institutions/me"),
  getInstitutionMembers: () =>
    apiRequest<InstitutionMembershipApiItem[]>("/api/v1/institutions/me/members"),
  getInstitutionPatients: () =>
    apiRequest<InstitutionPatientApiItem[]>("/api/v1/institutions/me/patients"),
  associateInstitutionPatient: (patientUserId: string) =>
    apiRequest<InstitutionPatientApiItem>(
      `/api/v1/institutions/me/patients/${patientUserId}/associate`,
      { method: "POST" },
    ),
  getInstitutionReportRequests: () =>
    apiRequest<ReportRequestApiItem[]>("/api/v1/institutions/me/report-requests"),
  updateInstitutionReportRequestStatus: (
    requestId: string,
    payload: {
      status: ReportRequestStatusApi;
      statusNote?: string;
      linkedReportId?: string;
    },
  ) =>
    apiRequest<ReportRequestApiItem>(
      `/api/v1/institutions/me/report-requests/${requestId}`,
      {
        method: "PATCH",
        body: JSON.stringify({
          status: payload.status,
          status_note: payload.statusNote || null,
          linked_report_id: payload.linkedReportId || null,
        }),
      },
    ),
  getInstitutionReports: () =>
    apiRequest<MedicalReportApiItem[]>("/api/v1/institutions/me/reports"),

  // Admin APIs
  getAdminStats: () => apiRequest<AdminStatsApi>("/api/v1/admin/stats"),
  getAdminPatients: (search?: string) => {
    const qs = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : "";
    return apiRequest<AdminPatientApiItem[]>(`/api/v1/admin/patients${qs}`);
  },
  getAdminDoctors: (statusFilter?: string, search?: string) => {
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
    if (search?.trim()) params.set("search", search.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiRequest<AdminDoctorApiItem[]>(`/api/v1/admin/doctors${qs}`);
  },
  approveDoctor: (doctorProfileId: string) =>
    apiRequest<AdminDoctorApiItem>(`/api/v1/admin/doctors/${doctorProfileId}/approve`, {
      method: "POST",
    }),
  rejectDoctor: (doctorProfileId: string, reason: string) =>
    apiRequest<AdminDoctorApiItem>(`/api/v1/admin/doctors/${doctorProfileId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  getAdminInstitutions: (statusFilter?: string, search?: string) => {
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
    if (search?.trim()) params.set("search", search.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiRequest<AdminInstitutionApiItem[]>(`/api/v1/admin/institutions${qs}`);
  },
  getAdminInstitutionOverview: (institutionId: string) =>
    apiRequest<AdminInstitutionDrilldownApi>(
      `/api/v1/admin/institutions/${institutionId}/overview`,
    ),
  approveInstitution: (institutionId: string) =>
    apiRequest<InstitutionApi>(`/api/v1/admin/institutions/${institutionId}/approve`, {
      method: "POST",
    }),
  rejectInstitution: (institutionId: string, reason: string) =>
    apiRequest<InstitutionApi>(`/api/v1/admin/institutions/${institutionId}/reject`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  revokeInstitution: (institutionId: string, reason: string) =>
    apiRequest<InstitutionApi>(`/api/v1/admin/institutions/${institutionId}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  getAdminReportMetadata: (institutionId?: string, search?: string) => {
    const params = new URLSearchParams();
    if (institutionId && institutionId !== "ALL")
      params.set("institution_id", institutionId);
    if (search?.trim()) params.set("search", search.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiRequest<AdminReportMetadataApiItem[]>(
      `/api/v1/admin/reports/metadata${qs}`,
    );
  },
  getAdminReportRequests: (institutionId?: string, statusFilter?: string) => {
    const params = new URLSearchParams();
    if (institutionId && institutionId !== "ALL")
      params.set("institution_id", institutionId);
    if (statusFilter && statusFilter !== "ALL") params.set("status", statusFilter);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiRequest<ReportRequestApiItem[]>(`/api/v1/admin/report-requests${qs}`);
  },
  getAdminReportAccessEvents: (institutionId?: string) => {
    const qs =
      institutionId && institutionId !== "ALL"
        ? `?institution_id=${encodeURIComponent(institutionId)}`
        : "";
    return apiRequest<ReportAccessEventApiItem[]>(
      `/api/v1/admin/report-access-events${qs}`,
    );
  },

  // Notifications & Audit
  getMyNotifications: () => apiRequest<NotificationApiItem[]>("/api/v1/notifications"),
  markNotificationRead: (notificationId: string) =>
    apiRequest(`/api/v1/notifications/${notificationId}/read`, { method: "PATCH" }),
  getAuditEvents: (page = 1, pageSize = 25, action?: string) => {
    const params = new URLSearchParams({
      page: String(page),
      page_size: String(pageSize),
    });
    if (action?.trim()) params.set("action", action.trim());
    return apiRequest<PaginatedApiResponse<AuditEventApiItem>>(
      `/api/v1/audit/events?${params.toString()}`,
    );
  },

  // Sprint 2 Report Issuance, Retrieval & Versioning
  issueReport: (formData: FormData) =>
    apiRequest<MedicalReportApiItem>("/api/v1/reports", {
      method: "POST",
      body: formData,
    }),
  getReportDetail: (reportId: string) =>
    apiRequest<MedicalReportApiItem>(`/api/v1/reports/${reportId}`),
  issueReportVersion: (reportId: string, formData: FormData) =>
    apiRequest<MedicalReportApiItem>(`/api/v1/reports/${reportId}/versions`, {
      method: "POST",
      body: formData,
    }),
  revokeReport: (reportId: string, reason: string) =>
    apiRequest<MedicalReportApiItem>(`/api/v1/reports/${reportId}/revoke`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  getReportDocumentBlob: (reportId: string, download: boolean, versionId?: string) => {
    const params = new URLSearchParams({ download: String(download) });
    if (versionId) params.set("version_id", versionId);
    return apiFetchBlob(`/api/v1/reports/${reportId}/document?${params.toString()}`);
  },

  // Sprint 2 Doctor Consent Sharing & Access Requests
  getApprovedDoctors: () =>
    apiRequest<ApprovedDoctorOption[]>("/api/v1/doctors/approved"),
  createDoctorShare: (payload: {
    reportId: string;
    doctorUserId: string;
    durationHours: number;
    canDownload: boolean;
  }) =>
    apiRequest<SharingGrantApiItem>("/api/v1/shares", {
      method: "POST",
      body: JSON.stringify({
        report_id: payload.reportId,
        doctor_user_id: payload.doctorUserId,
        duration_hours: payload.durationHours,
        can_download: payload.canDownload,
      }),
    }),
  getMyShares: () => apiRequest<SharingGrantApiItem[]>("/api/v1/shares"),
  revokeShareGrant: (grantId: string) =>
    apiRequest<{ status: string; message: string }>(`/api/v1/shares/${grantId}/revoke`, {
      method: "POST",
    }),
  createAccessRequest: (payload: {
    verificationId: string;
    purpose: string;
    requestedDurationHours: number;
  }) =>
    apiRequest<AccessRequestApiItem>("/api/v1/access-requests", {
      method: "POST",
      body: JSON.stringify({
        verification_id: payload.verificationId,
        purpose: payload.purpose,
        requested_duration_hours: payload.requestedDurationHours,
      }),
    }),
  getAccessRequests: () => apiRequest<AccessRequestApiItem[]>("/api/v1/access-requests"),
  approveAccessRequest: (requestId: string) =>
    apiRequest<SharingGrantApiItem>(`/api/v1/access-requests/${requestId}/approve`, {
      method: "POST",
    }),
  rejectAccessRequest: (requestId: string) =>
    apiRequest<AccessRequestApiItem>(`/api/v1/access-requests/${requestId}/reject`, {
      method: "POST",
    }),

  // Sprint 2 Public Verification Engine
  publicVerifyById: (
    verificationId: string,
    method: "ID_LOOKUP" | "QR_SCAN" = "ID_LOOKUP",
  ) =>
    apiRequest<PublicVerificationApiItem>(
      `/api/v1/verify/${encodeURIComponent(verificationId.trim().toUpperCase())}?method=${method}`,
    ),
  publicVerifyByFile: (
    verificationId: string,
    file: File,
    method: "FILE_UPLOAD" | "QR_SCAN" = "FILE_UPLOAD",
  ) => {
    const fd = new FormData();
    fd.append("file", file);
    return apiRequest<PublicVerificationApiItem>(
      `/api/v1/verify/${encodeURIComponent(verificationId.trim().toUpperCase())}/file?method=${method}`,
      { method: "POST", body: fd },
    );
  },

  // Sprint 2 Admin Telemetry
  getAdminSharingGrants: () =>
    apiRequest<SharingGrantApiItem[]>("/api/v1/admin/sharing-grants"),
  getAdminVerificationEvents: () =>
    apiRequest<AdminVerificationEventApiItem[]>("/api/v1/admin/verification-events"),
};
