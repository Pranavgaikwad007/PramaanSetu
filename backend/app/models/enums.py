"""Domain enumerations shared across ORM models and schemas."""

from __future__ import annotations

from enum import StrEnum


class UserRoleType(StrEnum):
    PATIENT = "PATIENT"
    DOCTOR = "DOCTOR"
    INSTITUTION_ADMIN = "INSTITUTION_ADMIN"
    INSTITUTION_STAFF = "INSTITUTION_STAFF"
    SUPER_ADMIN = "SUPER_ADMIN"


class AccountStatus(StrEnum):
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    ACTIVE = "ACTIVE"
    SUSPENDED = "SUSPENDED"
    DEACTIVATED = "DEACTIVATED"


class RoleGrantStatus(StrEnum):
    ACTIVE = "ACTIVE"
    REVOKED = "REVOKED"


class DoctorVerificationStatus(StrEnum):
    UNVERIFIED = "UNVERIFIED"
    PENDING_VERIFICATION = "PENDING_VERIFICATION"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"
    SUSPENDED = "SUSPENDED"


class InstitutionType(StrEnum):
    HOSPITAL = "HOSPITAL"
    DIAGNOSTIC_LAB = "DIAGNOSTIC_LAB"
    CLINIC = "CLINIC"


class InstitutionApprovalStatus(StrEnum):
    DRAFT = "DRAFT"
    PENDING_REVIEW = "PENDING_REVIEW"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    SUSPENDED = "SUSPENDED"
    REVOKED = "REVOKED"


class MembershipRole(StrEnum):
    ADMIN = "ADMIN"
    ISSUER = "ISSUER"
    REVIEWER = "REVIEWER"


class MembershipStatus(StrEnum):
    PENDING = "PENDING"
    ACTIVE = "ACTIVE"
    REVOKED = "REVOKED"


class InstitutionDocumentType(StrEnum):
    REGISTRATION_CERTIFICATE = "REGISTRATION_CERTIFICATE"
    CLINICAL_LICENSE = "CLINICAL_LICENSE"
    ACCREDITATION = "ACCREDITATION"
    AUTHORIZED_REP_ID = "AUTHORIZED_REP_ID"


class DocumentReviewStatus(StrEnum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"


class PatientAssociationStatus(StrEnum):
    PENDING = "PENDING"
    ACTIVE = "ACTIVE"
    REVOKED = "REVOKED"


class ReportLifecycleStatus(StrEnum):
    DRAFT = "DRAFT"
    PENDING_ANCHOR = "PENDING_ANCHOR"
    ACTIVE = "ACTIVE"
    SUPERSEDED = "SUPERSEDED"
    REVOKED = "REVOKED"


class AnchorStatus(StrEnum):
    PENDING = "PENDING"
    SUBMITTED = "SUBMITTED"
    CONFIRMED = "CONFIRMED"
    FAILED = "FAILED"


class VersionStatus(StrEnum):
    ACTIVE = "ACTIVE"
    SUPERSEDED = "SUPERSEDED"
    REVOKED = "REVOKED"


class BlockchainTxType(StrEnum):
    AUTHORIZE_ISSUER = "AUTHORIZE_ISSUER"
    REVOKE_ISSUER = "REVOKE_ISSUER"
    ANCHOR_REPORT = "ANCHOR_REPORT"
    SUPERSEDE_REPORT = "SUPERSEDE_REPORT"
    REVOKE_REPORT = "REVOKE_REPORT"


class BlockchainTxStatus(StrEnum):
    QUEUED = "QUEUED"
    SUBMITTED = "SUBMITTED"
    CONFIRMED = "CONFIRMED"
    FAILED = "FAILED"
    RETRY_SCHEDULED = "RETRY_SCHEDULED"


class AccessRequestStatus(StrEnum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    EXPIRED = "EXPIRED"
    CANCELLED = "CANCELLED"


class SharingGrantType(StrEnum):
    DOCTOR_CONSENT = "DOCTOR_CONSENT"
    PATIENT_SHARE_LINK = "PATIENT_SHARE_LINK"


class SharingGrantStatus(StrEnum):
    ACTIVE = "ACTIVE"
    REVOKED = "REVOKED"
    EXPIRED = "EXPIRED"


class VerificationMethod(StrEnum):
    ID_LOOKUP = "ID_LOOKUP"
    FILE_UPLOAD = "FILE_UPLOAD"
    QR_SCAN = "QR_SCAN"


class NotificationCategory(StrEnum):
    INSTITUTION = "INSTITUTION"
    REPORT = "REPORT"
    CONSENT = "CONSENT"
    BLOCKCHAIN = "BLOCKCHAIN"
    SECURITY = "SECURITY"


class AuditOutcome(StrEnum):
    SUCCESS = "SUCCESS"
    DENIED = "DENIED"
    FAILURE = "FAILURE"


class ReportRequestStatus(StrEnum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    FULFILLED = "FULFILLED"
    REJECTED = "REJECTED"


class ReportAccessEventType(StrEnum):
    VIEW = "VIEW"
    DOWNLOAD = "DOWNLOAD"
