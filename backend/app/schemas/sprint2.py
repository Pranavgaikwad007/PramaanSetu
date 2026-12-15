"""Typed Sprint 2 schemas for encrypted report issuance, verification, and sharing."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.enums import (
    AccessRequestStatus,
    ReportLifecycleStatus,
    SharingGrantStatus,
    SharingGrantType,
    VerificationMethod,
)
from app.schemas.domain import ReportVersionOut


class MedicalReportDetailOut(BaseModel):
    id: UUID
    verification_id: str
    patient_user_id: UUID
    patient_name: str
    patient_reference_code: str | None = None
    institution_id: UUID
    institution_name: str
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
    current_version: ReportVersionOut | None = None
    versions: list[ReportVersionOut] = Field(default_factory=list)
    can_download: bool = True
    grant_expires_at: datetime | None = None


class ReportRevokeRequest(BaseModel):
    reason: str = Field(min_length=5, max_length=1000)


class PublicVerificationDetailOut(BaseModel):
    verification_id: str
    verification_method: VerificationMethod
    verdict: str
    file_integrity_checked: bool
    document_hash_checked: str | None = None
    expected_document_hash: str | None = None
    issuer_trusted: bool | None = None
    issuer_name: str | None = None
    report_category: str | None = None
    report_version: int | None = None
    issued_at: datetime | None = None
    blockchain_network: str | None = None
    transaction_reference: str | None = None
    blockchain_status: str = "PENDING"
    checked_at: datetime
    message: str


class VerificationHashCheckRequest(BaseModel):
    file_sha256: str = Field(min_length=64, max_length=64)
    verification_method: VerificationMethod = VerificationMethod.FILE_UPLOAD


class ApprovedDoctorOptionOut(BaseModel):
    user_id: UUID
    doctor_profile_id: UUID
    full_name: str
    specialization: str
    registering_council: str
    medical_registration_number: str
    affiliated_institution_name: str | None = None


class DoctorShareGrantCreateRequest(BaseModel):
    report_id: UUID
    doctor_user_id: UUID
    duration_hours: int = Field(ge=1, le=8760)
    can_download: bool = False
    max_views: int | None = Field(default=None, ge=1, le=100)


class SharingGrantEnrichedOut(BaseModel):
    id: UUID
    report_id: UUID
    report_title: str
    verification_id: str
    patient_user_id: UUID
    patient_name: str
    grantee_user_id: UUID | None = None
    grantee_name: str | None = None
    grantee_specialization: str | None = None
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


class AccessRequestByVerificationCreateRequest(BaseModel):
    verification_id: str = Field(min_length=4, max_length=64)
    purpose: str = Field(min_length=5, max_length=1000)
    requested_duration_hours: int = Field(ge=1, le=8760, default=72)


class AccessRequestEnrichedOut(BaseModel):
    id: UUID
    requester_doctor_id: UUID
    doctor_name: str
    doctor_specialization: str | None = None
    patient_user_id: UUID
    patient_name: str
    report_id: UUID | None = None
    report_title: str | None = None
    verification_id: str | None = None
    purpose: str
    requested_duration_hours: int
    status: AccessRequestStatus
    responded_at: datetime | None = None
    expires_at: datetime
    created_at: datetime


class AdminVerificationEventOut(BaseModel):
    id: UUID
    report_id: UUID | None = None
    verification_id_input: str
    verification_method: VerificationMethod
    verdict: str
    file_integrity_checked: bool
    issuer_trusted: bool | None = None
    correlation_id: str
    verified_at: datetime
