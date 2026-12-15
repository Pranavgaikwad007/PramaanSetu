"""Typed domain API request and response contract schemas for Phases 2-8."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import (
    AccessRequestStatus,
    AccountStatus,
    AnchorStatus,
    AuditOutcome,
    BlockchainTxStatus,
    BlockchainTxType,
    DoctorVerificationStatus,
    InstitutionApprovalStatus,
    InstitutionDocumentType,
    InstitutionType,
    MembershipRole,
    MembershipStatus,
    NotificationCategory,
    ReportLifecycleStatus,
    SharingGrantStatus,
    SharingGrantType,
    UserRoleType,
    VerificationMethod,
    VersionStatus,
)


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class ProfileOut(ORMModel):
    id: UUID
    email: str
    full_name: str
    phone: str | None = None
    account_status: AccountStatus
    email_verified_at: datetime | None = None
    mfa_enabled: bool
    created_at: datetime
    updated_at: datetime


class RoleOnboardingRequest(BaseModel):
    intended_role: UserRoleType
    full_name: str = Field(min_length=2, max_length=200)
    phone: str | None = Field(default=None, max_length=30)


class UserProfilePatchRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=200)
    phone: str | None = Field(default=None, max_length=30)


class PatientProfileOut(ORMModel):
    id: UUID
    user_id: UUID
    patient_reference_code: str
    date_of_birth: date | None = None
    blood_group: str | None = None
    created_at: datetime


class DoctorProfileOut(ORMModel):
    id: UUID
    user_id: UUID
    medical_registration_number: str
    registering_council: str
    specialization: str
    affiliated_institution_id: UUID | None = None
    affiliated_institution_name: str | None = None
    verification_status: DoctorVerificationStatus
    verified_at: datetime | None = None


class InstitutionCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    institution_type: InstitutionType
    registration_number: str = Field(min_length=3, max_length=120)
    official_email: str = Field(min_length=5, max_length=255)
    official_domain: str | None = Field(default=None, max_length=255)
    contact_number: str | None = Field(default=None, max_length=30)
    address_summary: str = Field(min_length=5, max_length=2000)


class InstitutionOut(ORMModel):
    id: UUID
    name: str
    institution_type: InstitutionType
    registration_number: str
    official_email: str
    official_domain: str | None = None
    address_summary: str
    issuer_wallet_address: str | None = None
    approval_status: InstitutionApprovalStatus
    onchain_authorized: bool
    reviewed_at: datetime | None = None
    created_at: datetime


class InstitutionMembershipOut(ORMModel):
    id: UUID
    institution_id: UUID
    user_id: UUID
    membership_role: MembershipRole
    designation: str | None = None
    status: MembershipStatus
    created_at: datetime


class InstitutionDocumentOut(ORMModel):
    id: UUID
    institution_id: UUID
    document_type: InstitutionDocumentType
    original_filename: str
    mime_type: str
    file_size_bytes: int
    sha256_digest: str
    review_status: str
    created_at: datetime


class InstitutionDecisionRequest(BaseModel):
    reason: str = Field(min_length=5, max_length=1000)


class ReportVersionOut(ORMModel):
    id: UUID
    report_id: UUID
    version_number: int
    supersedes_version_id: UUID | None = None
    original_filename: str
    mime_type: str
    file_size_bytes: int
    document_sha256: str
    onchain_commitment_hex: str
    anchor_status: AnchorStatus
    version_status: VersionStatus
    correction_note: str | None = None
    created_at: datetime


class MedicalReportOut(ORMModel):
    id: UUID
    verification_id: str
    patient_user_id: UUID
    institution_id: UUID
    issued_by_user_id: UUID
    report_category: str
    report_title: str
    reference_number: str | None = None
    report_date: date
    current_version_id: UUID | None = None
    lifecycle_status: ReportLifecycleStatus
    revoked_at: datetime | None = None
    revocation_reason: str | None = None
    created_at: datetime
    updated_at: datetime


class BlockchainTransactionOut(ORMModel):
    id: UUID
    tx_type: BlockchainTxType
    related_institution_id: UUID | None = None
    related_report_version_id: UUID | None = None
    blockchain_network: str
    chain_id: int
    contract_address: str
    tx_hash: str | None = None
    status: BlockchainTxStatus
    block_number: int | None = None
    attempt_count: int
    failure_reason: str | None = None
    submitted_at: datetime | None = None
    confirmed_at: datetime | None = None
    created_at: datetime


class PublicVerificationOut(BaseModel):
    verification_id: str
    verification_method: VerificationMethod
    verdict: str
    file_integrity_checked: bool
    issuer_trusted: bool | None = None
    issuer_name: str | None = None
    report_category: str | None = None
    report_version: int | None = None
    checked_at: datetime
    message: str


class AccessRequestCreate(BaseModel):
    patient_user_id: UUID
    report_id: UUID | None = None
    purpose: str = Field(min_length=5, max_length=1000)
    requested_duration_hours: int = Field(ge=1, le=8760)


class AccessRequestOut(ORMModel):
    id: UUID
    requester_doctor_id: UUID
    patient_user_id: UUID
    report_id: UUID | None = None
    purpose: str
    requested_duration_hours: int
    status: AccessRequestStatus
    responded_at: datetime | None = None
    expires_at: datetime
    created_at: datetime


class SharingGrantCreate(BaseModel):
    report_id: UUID
    grantee_user_id: UUID | None = None
    grant_type: SharingGrantType
    can_view: bool = True
    can_download: bool = False
    max_views: int | None = Field(default=None, ge=1, le=100)
    expires_at: datetime


class SharingGrantOut(ORMModel):
    id: UUID
    report_id: UUID
    patient_user_id: UUID
    grantee_user_id: UUID | None = None
    grant_type: SharingGrantType
    can_view: bool
    can_download: bool
    max_views: int | None = None
    view_count: int
    status: SharingGrantStatus
    valid_from: datetime
    expires_at: datetime
    revoked_at: datetime | None = None
    created_at: datetime


class NotificationOut(ORMModel):
    id: UUID
    recipient_user_id: UUID
    category: NotificationCategory
    title: str
    body: str
    resource_type: str | None = None
    resource_id: UUID | None = None
    is_read: bool
    read_at: datetime | None = None
    created_at: datetime


class AuditEventOut(ORMModel):
    id: UUID
    actor_user_id: UUID | None = None
    actor_role: str
    action: str
    resource_type: str
    resource_id: str
    outcome: AuditOutcome
    correlation_id: str
    metadata_json: dict[str, Any]
    created_at: datetime
