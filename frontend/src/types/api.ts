export type BackendRole =
  "PATIENT" | "DOCTOR" | "INSTITUTION_ADMIN" | "INSTITUTION_STAFF" | "SUPER_ADMIN";

export type PortalKey = "patient" | "doctor" | "institution" | "admin";

export type InstitutionTypeApi = "HOSPITAL" | "DIAGNOSTIC_LAB" | "CLINIC";

export type InstitutionApprovalStatusApi =
  "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED" | "REVOKED";

export type DoctorVerificationStatusApi =
  "UNVERIFIED" | "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export type ReportRequestStatusApi = "PENDING" | "PROCESSING" | "FULFILLED" | "REJECTED";

export interface PatientProfileApi {
  id: string;
  user_id: string;
  patient_reference_code: string;
  date_of_birth: string | null;
  blood_group: string | null;
  created_at: string;
}

export interface DoctorProfileApi {
  id: string;
  user_id: string;
  medical_registration_number: string;
  registering_council: string;
  specialization: string;
  affiliated_institution_id: string | null;
  affiliated_institution_name: string | null;
  verification_status: DoctorVerificationStatusApi;
  verified_at: string | null;
}

export interface InstitutionApi {
  id: string;
  name: string;
  institution_type: InstitutionTypeApi;
  registration_number: string;
  official_email: string;
  official_domain: string | null;
  address_summary: string;
  issuer_wallet_address: string | null;
  approval_status: InstitutionApprovalStatusApi;
  onchain_authorized: boolean;
  reviewed_at: string | null;
  created_at: string;
}

export interface AuthenticatedUserSummary {
  user_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  primary_role: BackendRole;
  roles: BackendRole[];
  account_status: string;
  email_verified_at: string | null;
  mfa_enabled: boolean;
  portal: PortalKey;
  redirect_path: string;
  patient_profile: PatientProfileApi | null;
  doctor_profile: DoctorProfileApi | null;
  institution: InstitutionApi | null;
  institution_membership_role: string | null;
}

export interface AuthSessionApiResponse {
  access_token: string | null;
  refresh_token: string | null;
  expires_in: number | null;
  token_type: string;
  requires_email_verification: boolean;
  message: string;
  user: AuthenticatedUserSummary;
}

export interface ApprovedInstitutionOption {
  id: string;
  name: string;
  institution_type: InstitutionTypeApi;
  registration_number: string;
  address_summary: string;
}

export interface ReportRequestApiItem {
  id: string;
  patient_user_id: string;
  patient_name: string;
  patient_email: string;
  patient_reference_code: string | null;
  institution_id: string;
  institution_name: string;
  institution_type: InstitutionTypeApi;
  report_type: string;
  test_date: string;
  reference_number: string | null;
  patient_message: string | null;
  status: ReportRequestStatusApi;
  status_note: string | null;
  linked_report_id: string | null;
  handled_by_user_id: string | null;
  handled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportVersionApiItem {
  id: string;
  report_id: string;
  version_number: number;
  supersedes_version_id: string | null;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  document_sha256: string;
  onchain_commitment_hex: string;
  anchor_status: string;
  version_status: string;
  correction_note: string | null;
  created_at: string;
}

export interface MedicalReportApiItem {
  id: string;
  verification_id: string;
  patient_user_id: string;
  patient_name?: string;
  patient_reference_code?: string | null;
  institution_id: string;
  institution_name?: string;
  issued_by_user_id: string;
  report_category: string;
  report_title: string;
  reference_number: string | null;
  report_date: string;
  current_version_id: string | null;
  lifecycle_status: string;
  revoked_at: string | null;
  revocation_reason: string | null;
  created_at: string;
  updated_at: string;
  current_version?: ReportVersionApiItem | null;
  versions?: ReportVersionApiItem[];
  can_download?: boolean;
  grant_expires_at?: string | null;
}

export interface PublicVerificationApiItem {
  verification_id: string;
  verification_method: "ID_LOOKUP" | "FILE_UPLOAD" | "QR_SCAN";
  verdict: string;
  file_integrity_checked: boolean;
  document_hash_checked: string | null;
  expected_document_hash: string | null;
  issuer_trusted: boolean | null;
  issuer_name: string | null;
  report_category: string | null;
  report_version: number | null;
  issued_at: string | null;
  blockchain_network: string | null;
  transaction_reference: string | null;
  blockchain_status: string;
  checked_at: string;
  message: string;
}

export interface ApprovedDoctorOption {
  user_id: string;
  doctor_profile_id: string;
  full_name: string;
  specialization: string;
  registering_council: string;
  medical_registration_number: string;
  affiliated_institution_name: string | null;
}

export interface SharingGrantApiItem {
  id: string;
  report_id: string;
  report_title: string;
  verification_id: string;
  patient_user_id: string;
  patient_name: string;
  grantee_user_id: string | null;
  grantee_name: string | null;
  grantee_specialization: string | null;
  grant_type: string;
  can_view: boolean;
  can_download: boolean;
  max_views: number | null;
  view_count: number;
  status: string;
  valid_from: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface AccessRequestApiItem {
  id: string;
  requester_doctor_id: string;
  doctor_name: string;
  doctor_specialization: string | null;
  patient_user_id: string;
  patient_name: string;
  report_id: string | null;
  report_title: string | null;
  verification_id: string | null;
  purpose: string;
  requested_duration_hours: number;
  status: string;
  responded_at: string | null;
  expires_at: string;
  created_at: string;
}

export interface AdminVerificationEventApiItem {
  id: string;
  report_id: string | null;
  verification_id_input: string;
  verification_method: string;
  verdict: string;
  file_integrity_checked: boolean;
  issuer_trusted: boolean | null;
  correlation_id: string;
  verified_at: string;
}

export interface InstitutionPatientApiItem {
  association_id: string | null;
  patient_user_id: string;
  full_name: string;
  email: string;
  patient_reference_code: string | null;
  association_status: string;
  created_at: string;
}

export interface InstitutionMembershipApiItem {
  id: string;
  institution_id: string;
  user_id: string;
  membership_role: string;
  designation: string | null;
  status: string;
  created_at: string;
}

export interface ReportAccessEventApiItem {
  id: string;
  report_id: string;
  report_title: string;
  verification_id: string;
  actor_user_id: string;
  actor_name: string;
  actor_role: string;
  institution_id: string | null;
  institution_name: string | null;
  event_type: "VIEW" | "DOWNLOAD";
  correlation_id: string;
  created_at: string;
}

export interface AdminStatsApi {
  total_patients: number;
  total_doctors: number;
  total_institutions: number;
  approved_institutions: number;
  pending_institutions: number;
  approved_doctors: number;
  pending_doctors: number;
  total_issued_reports: number;
  pending_report_requests: number;
  processing_report_requests: number;
  completed_report_requests: number;
  rejected_report_requests: number;
  report_views_count: number;
  report_downloads_count: number;
}

export interface AdminPatientApiItem {
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  patient_reference_code: string;
  account_status: string;
  report_count: number;
  request_count: number;
  created_at: string;
}

export interface AdminDoctorApiItem {
  doctor_profile_id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  medical_registration_number: string;
  registering_council: string;
  specialization: string;
  affiliated_institution_id: string | null;
  affiliated_institution_name: string | null;
  verification_status: DoctorVerificationStatusApi;
  verified_at: string | null;
  created_at: string;
}

export interface AdminInstitutionApiItem {
  id: string;
  name: string;
  institution_type: InstitutionTypeApi;
  registration_number: string;
  official_email: string;
  contact_number: string | null;
  address_summary: string;
  approval_status: InstitutionApprovalStatusApi;
  member_count: number;
  associated_patient_count: number;
  issued_report_count: number;
  pending_request_count: number;
  reviewed_at: string | null;
  created_at: string;
}

export interface AdminReportMetadataApiItem {
  id: string;
  verification_id: string;
  report_title: string;
  report_category: string;
  report_date: string;
  lifecycle_status: string;
  patient_user_id: string;
  patient_name: string;
  institution_id: string;
  institution_name: string;
  created_at: string;
}

export interface AdminInstitutionDrilldownApi {
  institution: AdminInstitutionApiItem;
  associated_patients: InstitutionPatientApiItem[];
  affiliated_doctors: AdminDoctorApiItem[];
  report_requests: ReportRequestApiItem[];
  issued_reports: AdminReportMetadataApiItem[];
  access_events: ReportAccessEventApiItem[];
}

export interface NotificationApiItem {
  id: string;
  recipient_user_id: string;
  category: string;
  title: string;
  body: string;
  resource_type: string | null;
  resource_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

export interface AuditEventApiItem {
  id: string;
  actor_user_id: string | null;
  actor_role: string;
  action: string;
  resource_type: string;
  resource_id: string;
  outcome: string;
  correlation_id: string;
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface PaginatedApiResponse<T> {
  items: T[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}
