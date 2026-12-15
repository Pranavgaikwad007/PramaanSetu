export type UserRole =
  | "PATIENT"
  | "INSTITUTION_ADMIN"
  | "INSTITUTION_STAFF"
  | "DOCTOR"
  | "PUBLIC_VERIFIER"
  | "SUPER_ADMIN";

export type AccountStatus =
  "PENDING_VERIFICATION" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED";

export type InstitutionType = "HOSPITAL" | "DIAGNOSTIC_LAB" | "CLINIC";

export type InstitutionApprovalStatus =
  "DRAFT" | "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED" | "REVOKED";

export type ReportLifecycleStatus =
  "DRAFT" | "PENDING_ANCHOR" | "ACTIVE" | "SUPERSEDED" | "REVOKED";

export type AnchorStatus = "PENDING" | "SUBMITTED" | "CONFIRMED" | "FAILED";

export type BlockchainTxStatus =
  "QUEUED" | "SUBMITTED" | "CONFIRMED" | "FAILED" | "RETRY_SCHEDULED";

export type AccessRequestStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED" | "CANCELLED";

export type SharingGrantStatus = "ACTIVE" | "REVOKED" | "EXPIRED";

export type VerificationVerdict =
  | "REGISTERED_RECORD_FOUND"
  | "DOCUMENT_INTEGRITY_VERIFIED"
  | "DOCUMENT_HASH_MISMATCH"
  | "REPORT_NOT_FOUND"
  | "REPORT_REVOKED"
  | "REPORT_SUPERSEDED"
  | "ISSUER_NOT_TRUSTED"
  | "VERIFICATION_UNAVAILABLE"
  | "NETWORK_ERROR"
  | "VERIFICATION_PENDING";

export interface User {
  id: string;
  email: string;
  fullName: string;
  primaryRole: UserRole;
  accountStatus: AccountStatus;
  patientReferenceCode?: string;
  medicalLicenseNumber?: string;
  specialization?: string;
  institutionId?: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  isDevelopmentFixture?: boolean;
}

export interface Institution {
  id: string;
  name: string;
  institutionType: InstitutionType;
  registrationNumber: string;
  officialEmail: string;
  officialDomain?: string;
  addressSummary: string;
  issuerWalletAddress: string | null;
  approvalStatus: InstitutionApprovalStatus;
  onchainAuthorized: boolean;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason?: string;
  isDevelopmentFixture?: boolean;
}

export interface InstitutionMembership {
  id: string;
  institutionId: string;
  userId: string;
  memberName: string;
  memberEmail: string;
  membershipRole: "ADMIN" | "ISSUER" | "REVIEWER";
  status: "PENDING" | "ACTIVE" | "REVOKED";
  createdAt: string;
}

export interface ReportVersion {
  id: string;
  reportId: string;
  versionNumber: number;
  supersedesVersionId: string | null;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  documentSha256: string;
  onchainCommitmentRef: string;
  anchorStatus: AnchorStatus;
  versionStatus: "ACTIVE" | "SUPERSEDED" | "REVOKED";
  correctionNote?: string;
  createdAt: string;
}

export interface MedicalReport {
  id: string;
  verificationId: string;
  patientUserId: string;
  patientDisplayName: string;
  patientReferenceCode: string;
  institutionId: string;
  institutionName: string;
  issuedByName: string;
  reportCategory: string;
  reportTitle: string;
  referenceNumber: string;
  reportDate: string;
  lifecycleStatus: ReportLifecycleStatus;
  currentVersion: ReportVersion;
  versions: ReportVersion[];
  revocationReason?: string;
  summaryPreviewText?: string;
  isDevelopmentFixture?: boolean;
}

export interface BlockchainTransaction {
  id: string;
  txType:
    | "AUTHORIZE_ISSUER"
    | "REVOKE_ISSUER"
    | "ANCHOR_REPORT"
    | "SUPERSEDE_REPORT"
    | "REVOKE_REPORT";
  network: "Hardhat Local (31337)" | "Ethereum Sepolia (11155111)";
  txReference: string;
  relatedReportVerificationId?: string;
  relatedInstitutionName?: string;
  status: BlockchainTxStatus;
  confirmations: number;
  blockNumber: number | null;
  attemptCount: number;
  lastError?: string;
  timestamp: string;
  isDevelopmentFixture?: boolean;
}

export interface AccessRequest {
  id: string;
  requesterDoctorId: string;
  requesterDoctorName: string;
  requesterInstitutionName: string;
  patientUserId: string;
  patientDisplayName: string;
  reportId: string;
  reportTitle: string;
  verificationId: string;
  purpose: string;
  requestedDurationHours: number;
  status: AccessRequestStatus;
  respondedAt: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface SharingGrant {
  id: string;
  reportId: string;
  reportTitle: string;
  verificationId: string;
  patientUserId: string;
  recipientLabel: string;
  recipientEmail?: string;
  grantType: "DOCTOR_CONSENT" | "PATIENT_SHARE_LINK";
  purpose: string;
  shareToken?: string;
  canDownload: boolean;
  maxViews: number | null;
  viewCount: number;
  status: SharingGrantStatus;
  validFrom: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface Notification {
  id: string;
  recipientRole: UserRole;
  category: "INSTITUTION" | "REPORT" | "CONSENT" | "BLOCKCHAIN" | "SECURITY";
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  actorDisplay: string;
  actorRole: UserRole;
  action: string;
  resourceType: string;
  resourceId: string;
  outcome: "SUCCESS" | "DENIED" | "FAILURE";
  correlationId: string;
  detail: string;
  createdAt: string;
}

export interface VerificationResult {
  verdict: VerificationVerdict;
  verificationId: string;
  checkedAt: string;
  documentHashChecked: string | null;
  expectedDocumentHash: string | null;
  fileIntegrityChecked: boolean;
  issuerName: string | null;
  issuerTrusted: boolean | null;
  reportCategory: string | null;
  reportVersion: number | null;
  supersededByVerificationId?: string | null;
  revocationReason?: string | null;
  issuedAt: string | null;
  blockchainNetwork: string | null;
  transactionReference: string | null;
  blockchainStatus?: string;
  isDevelopmentFixture: boolean;
  message: string;
}

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    correlation_id?: string;
  };
}
