"""Typed Sprint 1 request and response schemas for Auth, Portal Workflows, and Admin."""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import (
    AccountStatus,
    DoctorVerificationStatus,
    InstitutionApprovalStatus,
    InstitutionType,
    ReportAccessEventType,
    ReportLifecycleStatus,
    ReportRequestStatus,
    UserRoleType,
)
from app.schemas.domain import DoctorProfileOut, InstitutionOut, PatientProfileOut


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


def _clean_email(value: str) -> str:
    cleaned = value.strip().lower()
    if "@" not in cleaned or "." not in cleaned.split("@")[-1]:
        raise ValueError("Enter a valid email address.")
    return cleaned


class PatientRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    phone: str = Field(min_length=8, max_length=30)
    password: str = Field(min_length=8, max_length=128)
    date_of_birth: date | None = None
    blood_group: str | None = Field(default=None, max_length=12)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return _clean_email(value)


class DoctorRegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: str = Field(min_length=5, max_length=255)
    phone: str = Field(min_length=8, max_length=30)
    medical_registration_number: str = Field(min_length=3, max_length=100)
    registering_council: str = Field(min_length=3, max_length=180)
    specialization: str = Field(min_length=2, max_length=140)
    affiliated_institution_id: UUID | None = None
    affiliated_institution_name: str | None = Field(default=None, max_length=255)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return _clean_email(value)


class InstitutionRegisterRequest(BaseModel):
    institution_name: str = Field(min_length=2, max_length=255)
    institution_type: InstitutionType
    official_email: str = Field(min_length=5, max_length=255)
    contact_number: str = Field(min_length=8, max_length=30)
    registration_number: str = Field(min_length=3, max_length=120)
    address_summary: str = Field(min_length=5, max_length=2000)
    representative_name: str = Field(min_length=2, max_length=200)
    representative_designation: str = Field(min_length=2, max_length=120)
    representative_email: str = Field(min_length=5, max_length=255)
    representative_phone: str = Field(min_length=8, max_length=30)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("official_email", "representative_email")
    @classmethod
    def _validate_emails(cls, value: str) -> str:
        return _clean_email(value)


class LoginRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)
    expected_portal: Literal["patient", "doctor", "institution", "admin"] | None = None

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return _clean_email(value)


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(min_length=10)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    redirect_to: str | None = None

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return _clean_email(value)


class AuthenticatedUserSummary(BaseModel):
    user_id: UUID
    email: str
    full_name: str
    phone: str | None = None
    primary_role: UserRoleType
    roles: list[UserRoleType]
    account_status: AccountStatus
    email_verified_at: datetime | None = None
    mfa_enabled: bool
    portal: Literal["patient", "doctor", "institution", "admin"]
    redirect_path: str
    patient_profile: PatientProfileOut | None = None
    doctor_profile: DoctorProfileOut | None = None
    institution: InstitutionOut | None = None
    institution_membership_role: str | None = None


class AuthSessionResponse(BaseModel):
    access_token: str | None = None
    refresh_token: str | None = None
    expires_in: int | None = None
    token_type: str = "bearer"
    requires_email_verification: bool = False
    message: str
    user: AuthenticatedUserSummary


class ApprovedInstitutionOptionOut(ORMModel):
    id: UUID
    name: str
    institution_type: InstitutionType
    registration_number: str
    address_summary: str


class ReportRequestCreateRequest(BaseModel):
    institution_id: UUID
    report_type: str = Field(min_length=2, max_length=120)
    test_date: date
    reference_number: str | None = Field(default=None, max_length=120)
    patient_message: str | None = Field(default=None, max_length=1500)


class ReportRequestStatusUpdateRequest(BaseModel):
    status: ReportRequestStatus
    status_note: str | None = Field(default=None, max_length=1500)
    linked_report_id: UUID | None = None


class ReportRequestOut(BaseModel):
    id: UUID
    patient_user_id: UUID
    patient_name: str
    patient_email: str
    patient_reference_code: str | None = None
    institution_id: UUID
    institution_name: str
    institution_type: InstitutionType
    report_type: str
    test_date: date
    reference_number: str | None = None
    patient_message: str | None = None
    status: ReportRequestStatus
    status_note: str | None = None
    linked_report_id: UUID | None = None
    handled_by_user_id: UUID | None = None
    handled_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ReportAccessEventOut(BaseModel):
    id: UUID
    report_id: UUID
    report_title: str
    verification_id: str
    actor_user_id: UUID
    actor_name: str
    actor_role: str
    institution_id: UUID | None = None
    institution_name: str | None = None
    event_type: ReportAccessEventType
    correlation_id: str
    created_at: datetime


class InstitutionPatientOut(BaseModel):
    association_id: UUID | None = None
    patient_user_id: UUID
    full_name: str
    email: str
    patient_reference_code: str | None = None
    association_status: str
    created_at: datetime


class AdminDecisionNoteRequest(BaseModel):
    reason: str | None = Field(default=None, max_length=1000)


class AdminStatsOut(BaseModel):
    total_patients: int
    total_doctors: int
    total_institutions: int
    approved_institutions: int
    pending_institutions: int
    approved_doctors: int
    pending_doctors: int
    total_issued_reports: int
    pending_report_requests: int
    processing_report_requests: int
    completed_report_requests: int
    rejected_report_requests: int
    report_views_count: int
    report_downloads_count: int


class AdminPatientItemOut(BaseModel):
    user_id: UUID
    full_name: str
    email: str
    phone: str | None = None
    patient_reference_code: str
    account_status: AccountStatus
    report_count: int
    request_count: int
    created_at: datetime


class AdminDoctorItemOut(BaseModel):
    doctor_profile_id: UUID
    user_id: UUID
    full_name: str
    email: str
    phone: str | None = None
    medical_registration_number: str
    registering_council: str
    specialization: str
    affiliated_institution_id: UUID | None = None
    affiliated_institution_name: str | None = None
    verification_status: DoctorVerificationStatus
    verified_at: datetime | None = None
    created_at: datetime


class AdminInstitutionItemOut(BaseModel):
    id: UUID
    name: str
    institution_type: InstitutionType
    registration_number: str
    official_email: str
    contact_number: str | None = None
    address_summary: str
    approval_status: InstitutionApprovalStatus
    member_count: int
    associated_patient_count: int
    issued_report_count: int
    pending_request_count: int
    reviewed_at: datetime | None = None
    created_at: datetime


class AdminReportMetadataOut(BaseModel):
    id: UUID
    verification_id: str
    report_title: str
    report_category: str
    report_date: date
    lifecycle_status: ReportLifecycleStatus
    patient_user_id: UUID
    patient_name: str
    institution_id: UUID
    institution_name: str
    created_at: datetime


class AdminInstitutionDrilldownOut(BaseModel):
    institution: AdminInstitutionItemOut
    associated_patients: list[InstitutionPatientOut]
    affiliated_doctors: list[AdminDoctorItemOut]
    report_requests: list[ReportRequestOut]
    issued_reports: list[AdminReportMetadataOut]
    access_events: list[ReportAccessEventOut]
