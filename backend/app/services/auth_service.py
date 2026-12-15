"""Identity, registration, and session resolution service backed by Supabase Auth + PostgreSQL."""

from __future__ import annotations

import secrets
from datetime import UTC, datetime
from typing import Literal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.core.exceptions import (
    AuthenticationError,
    ConflictError,
    PermissionDeniedError,
)
from app.core.rls import apply_pg_rls_context
from app.integrations.supabase.auth import (
    admin_create_auth_user,
    admin_delete_auth_user,
    refresh_supabase_session,
    sign_in_with_password,
    sign_out_access_token,
)
from app.models.enums import (
    AccountStatus,
    AuditOutcome,
    DoctorVerificationStatus,
    InstitutionApprovalStatus,
    MembershipRole,
    MembershipStatus,
    RoleGrantStatus,
    UserRoleType,
)
from app.models.identity import DoctorProfile, PatientProfile, Profile, UserRole
from app.models.institutions import Institution, InstitutionMembership
from app.schemas.domain import DoctorProfileOut, InstitutionOut, PatientProfileOut
from app.schemas.sprint1 import (
    AuthenticatedUserSummary,
    AuthSessionResponse,
    DoctorRegisterRequest,
    InstitutionRegisterRequest,
    PatientRegisterRequest,
)
from app.services.audit_service import record_audit_event


def _portal_for_role(
    role: UserRoleType,
) -> tuple[Literal["patient", "doctor", "institution", "admin"], str]:
    if role == UserRoleType.SUPER_ADMIN:
        return "admin", "/admin/dashboard"
    if role == UserRoleType.DOCTOR:
        return "doctor", "/doctor/dashboard"
    if role in {UserRoleType.INSTITUTION_ADMIN, UserRoleType.INSTITUTION_STAFF}:
        return "institution", "/institution/dashboard"
    return "patient", "/patient/dashboard"


def _generate_patient_reference_code() -> str:
    return f"PS-PAT-{secrets.token_hex(4).upper()}"


def build_authenticated_user_summary(
    db: Session,
    *,
    user_id: UUID,
) -> AuthenticatedUserSummary:
    """Load complete PostgreSQL identity, authoritative role, and portal summary."""
    apply_pg_rls_context(db, actor_user_id=user_id, auth_stage="auth_op")
    profile = db.scalar(
        select(Profile)
        .options(
            selectinload(Profile.roles),
            selectinload(Profile.patient_profile),
            selectinload(Profile.doctor_profile),
            selectinload(Profile.institution_memberships).selectinload(
                InstitutionMembership.institution
            ),
        )
        .where(Profile.id == user_id)
    )
    if profile is None:
        raise AuthenticationError(
            code="PROFILE_NOT_PROVISIONED",
            message="User profile was not found in PramaanSetu.",
        )

    if profile.account_status in {AccountStatus.SUSPENDED, AccountStatus.DEACTIVATED}:
        raise PermissionDeniedError(
            code="ACCOUNT_DISABLED",
            message="This account has been suspended or deactivated.",
        )

    active_roles = [r for r in profile.roles if r.status == RoleGrantStatus.ACTIVE]
    if not active_roles:
        raise PermissionDeniedError(
            code="ROLE_NOT_ASSIGNED",
            message="No active server-authorized role is assigned to this account.",
        )

    primary_grant = next((r for r in active_roles if r.is_primary), active_roles[0])
    portal, redirect_path = _portal_for_role(primary_grant.role)

    membership = next(
        (m for m in profile.institution_memberships if m.status == MembershipStatus.ACTIVE),
        profile.institution_memberships[0] if profile.institution_memberships else None,
    )

    return AuthenticatedUserSummary(
        user_id=profile.id,
        email=profile.email,
        full_name=profile.full_name,
        phone=profile.phone,
        primary_role=primary_grant.role,
        roles=[r.role for r in active_roles],
        account_status=profile.account_status,
        email_verified_at=profile.email_verified_at,
        mfa_enabled=profile.mfa_enabled,
        portal=portal,
        redirect_path=redirect_path,
        patient_profile=(
            PatientProfileOut.model_validate(profile.patient_profile)
            if profile.patient_profile is not None
            else None
        ),
        doctor_profile=(
            DoctorProfileOut.model_validate(profile.doctor_profile)
            if profile.doctor_profile is not None
            else None
        ),
        institution=(
            InstitutionOut.model_validate(membership.institution)
            if membership is not None and membership.institution is not None
            else None
        ),
        institution_membership_role=(
            membership.membership_role.value if membership is not None else None
        ),
    )


def register_patient_account(
    db: Session,
    settings: Settings,
    payload: PatientRegisterRequest,
    *,
    client_ip: str | None = None,
) -> AuthSessionResponse:
    """Create patient account in Supabase Auth + PostgreSQL with compensating cleanup."""
    apply_pg_rls_context(db, auth_stage="auth_op")
    normalized_email = payload.email.strip().lower()
    existing = db.scalar(select(Profile).where(func.lower(Profile.email) == normalized_email))
    if existing is not None:
        raise ConflictError(
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this email address is already registered.",
        )

    auth_user = admin_create_auth_user(
        settings,
        email=normalized_email,
        password=payload.password,
        full_name=payload.full_name,
        email_confirm=settings.supabase_auto_confirm_registration,
        app_metadata={"role_hint": UserRoleType.PATIENT.value},
    )

    now = datetime.now(UTC)
    try:
        profile = Profile(
            id=auth_user.id,
            email=normalized_email,
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            account_status=(
                AccountStatus.ACTIVE
                if auth_user.email_confirmed
                else AccountStatus.PENDING_VERIFICATION
            ),
            email_verified_at=now if auth_user.email_confirmed else None,
        )
        role_grant = UserRole(
            user_id=auth_user.id,
            role=UserRoleType.PATIENT,
            is_primary=True,
            status=RoleGrantStatus.ACTIVE,
            granted_at=now,
        )
        patient_profile = PatientProfile(
            user_id=auth_user.id,
            patient_reference_code=_generate_patient_reference_code(),
            date_of_birth=payload.date_of_birth,
            blood_group=payload.blood_group,
        )
        db.add_all([profile, role_grant, patient_profile])
        record_audit_event(
            db,
            actor_user_id=auth_user.id,
            actor_role=UserRoleType.PATIENT.value,
            action="PATIENT_REGISTERED",
            resource_type="profile",
            resource_id=str(auth_user.id),
            outcome=AuditOutcome.SUCCESS,
            client_ip=client_ip,
            metadata={"patient_reference_code": patient_profile.patient_reference_code},
        )
        db.commit()
    except Exception:
        db.rollback()
        admin_delete_auth_user(settings, auth_user.id)
        raise

    summary = build_authenticated_user_summary(db, user_id=auth_user.id)
    if not auth_user.email_confirmed:
        return AuthSessionResponse(
            requires_email_verification=True,
            message="Patient registration submitted. Please verify your email before signing in.",
            user=summary,
        )

    session = sign_in_with_password(settings, email=normalized_email, password=payload.password)
    return AuthSessionResponse(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        expires_in=session.expires_in,
        token_type=session.token_type,
        requires_email_verification=False,
        message="Patient account registered and signed in successfully.",
        user=summary,
    )


def register_doctor_account(
    db: Session,
    settings: Settings,
    payload: DoctorRegisterRequest,
    *,
    client_ip: str | None = None,
) -> AuthSessionResponse:
    """Create doctor account in Supabase Auth + PostgreSQL (starts PENDING_VERIFICATION)."""
    apply_pg_rls_context(db, auth_stage="auth_op")
    normalized_email = payload.email.strip().lower()
    if db.scalar(select(Profile).where(func.lower(Profile.email) == normalized_email)) is not None:
        raise ConflictError(
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this email address is already registered.",
        )

    dup_license = db.scalar(
        select(DoctorProfile).where(
            func.lower(DoctorProfile.medical_registration_number)
            == payload.medical_registration_number.strip().lower(),
            func.lower(DoctorProfile.registering_council)
            == payload.registering_council.strip().lower(),
        )
    )
    if dup_license is not None:
        raise ConflictError(
            code="DOCTOR_LICENSE_EXISTS",
            message=(
                "A doctor with this medical registration number and council is already registered."
            ),
        )

    auth_user = admin_create_auth_user(
        settings,
        email=normalized_email,
        password=payload.password,
        full_name=payload.full_name,
        email_confirm=settings.supabase_auto_confirm_registration,
        app_metadata={"role_hint": UserRoleType.DOCTOR.value},
    )

    now = datetime.now(UTC)
    try:
        profile = Profile(
            id=auth_user.id,
            email=normalized_email,
            full_name=payload.full_name.strip(),
            phone=payload.phone.strip(),
            account_status=(
                AccountStatus.ACTIVE
                if auth_user.email_confirmed
                else AccountStatus.PENDING_VERIFICATION
            ),
            email_verified_at=now if auth_user.email_confirmed else None,
        )
        role_grant = UserRole(
            user_id=auth_user.id,
            role=UserRoleType.DOCTOR,
            is_primary=True,
            status=RoleGrantStatus.ACTIVE,
            granted_at=now,
        )
        doctor_profile = DoctorProfile(
            user_id=auth_user.id,
            medical_registration_number=payload.medical_registration_number.strip(),
            registering_council=payload.registering_council.strip(),
            specialization=payload.specialization.strip(),
            affiliated_institution_id=payload.affiliated_institution_id,
            affiliated_institution_name=(
                payload.affiliated_institution_name.strip()
                if payload.affiliated_institution_name
                else None
            ),
            verification_status=DoctorVerificationStatus.PENDING_VERIFICATION,
        )
        db.add_all([profile, role_grant, doctor_profile])
        record_audit_event(
            db,
            actor_user_id=auth_user.id,
            actor_role=UserRoleType.DOCTOR.value,
            action="DOCTOR_REGISTERED",
            resource_type="doctor_profile",
            resource_id=str(auth_user.id),
            outcome=AuditOutcome.SUCCESS,
            client_ip=client_ip,
            metadata={"verification_status": DoctorVerificationStatus.PENDING_VERIFICATION.value},
        )
        db.commit()
    except Exception:
        db.rollback()
        admin_delete_auth_user(settings, auth_user.id)
        raise

    summary = build_authenticated_user_summary(db, user_id=auth_user.id)
    if not auth_user.email_confirmed:
        return AuthSessionResponse(
            requires_email_verification=True,
            message=(
                "Doctor registration submitted. Verify email and await administrator verification."
            ),
            user=summary,
        )

    session = sign_in_with_password(settings, email=normalized_email, password=payload.password)
    return AuthSessionResponse(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        expires_in=session.expires_in,
        token_type=session.token_type,
        requires_email_verification=False,
        message=(
            "Doctor registration recorded. Credentials remain pending administrator verification."
        ),
        user=summary,
    )


def register_institution_account(
    db: Session,
    settings: Settings,
    payload: InstitutionRegisterRequest,
    *,
    client_ip: str | None = None,
) -> AuthSessionResponse:
    """Create hospital/lab institution + representative admin account (starts PENDING_REVIEW)."""
    apply_pg_rls_context(db, auth_stage="auth_op")
    rep_email = payload.representative_email.strip().lower()
    if db.scalar(select(Profile).where(func.lower(Profile.email) == rep_email)) is not None:
        raise ConflictError(
            code="EMAIL_ALREADY_REGISTERED",
            message="An account with this representative email is already registered.",
        )

    dup_reg = db.scalar(
        select(Institution).where(
            func.lower(Institution.registration_number)
            == payload.registration_number.strip().lower()
        )
    )
    if dup_reg is not None:
        raise ConflictError(
            code="INSTITUTION_REGISTRATION_EXISTS",
            message="An institution with this registration number is already onboarded.",
        )

    auth_user = admin_create_auth_user(
        settings,
        email=rep_email,
        password=payload.password,
        full_name=payload.representative_name,
        email_confirm=settings.supabase_auto_confirm_registration,
        app_metadata={"role_hint": UserRoleType.INSTITUTION_ADMIN.value},
    )

    now = datetime.now(UTC)
    try:
        profile = Profile(
            id=auth_user.id,
            email=rep_email,
            full_name=payload.representative_name.strip(),
            phone=payload.representative_phone.strip(),
            account_status=(
                AccountStatus.ACTIVE
                if auth_user.email_confirmed
                else AccountStatus.PENDING_VERIFICATION
            ),
            email_verified_at=now if auth_user.email_confirmed else None,
        )
        role_grant = UserRole(
            user_id=auth_user.id,
            role=UserRoleType.INSTITUTION_ADMIN,
            is_primary=True,
            status=RoleGrantStatus.ACTIVE,
            granted_at=now,
        )
        official_domain = payload.official_email.strip().lower().split("@")[-1]
        institution = Institution(
            name=payload.institution_name.strip(),
            institution_type=payload.institution_type,
            registration_number=payload.registration_number.strip(),
            official_email=payload.official_email.strip().lower(),
            official_domain=official_domain,
            contact_number=payload.contact_number.strip(),
            address_summary=payload.address_summary.strip(),
            approval_status=InstitutionApprovalStatus.PENDING_REVIEW,
            created_by_user_id=auth_user.id,
        )
        db.add_all([profile, role_grant, institution])
        db.flush()

        membership = InstitutionMembership(
            institution_id=institution.id,
            user_id=auth_user.id,
            membership_role=MembershipRole.ADMIN,
            designation=payload.representative_designation.strip(),
            status=MembershipStatus.ACTIVE,
            invited_by=auth_user.id,
        )
        db.add(membership)
        record_audit_event(
            db,
            actor_user_id=auth_user.id,
            actor_role=UserRoleType.INSTITUTION_ADMIN.value,
            action="INSTITUTION_REGISTERED",
            resource_type="institution",
            resource_id=str(institution.id),
            outcome=AuditOutcome.SUCCESS,
            client_ip=client_ip,
            metadata={"approval_status": InstitutionApprovalStatus.PENDING_REVIEW.value},
        )
        db.commit()
    except Exception:
        db.rollback()
        admin_delete_auth_user(settings, auth_user.id)
        raise

    summary = build_authenticated_user_summary(db, user_id=auth_user.id)
    if not auth_user.email_confirmed:
        return AuthSessionResponse(
            requires_email_verification=True,
            message=(
                "Institution onboarding submitted. Verify email and await administrator approval."
            ),
            user=summary,
        )

    session = sign_in_with_password(settings, email=rep_email, password=payload.password)
    return AuthSessionResponse(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        expires_in=session.expires_in,
        token_type=session.token_type,
        requires_email_verification=False,
        message=(
            "Institution onboarding submitted. Pending administrator approval before issuance."
        ),
        user=summary,
    )


def login_with_password(
    db: Session,
    settings: Settings,
    *,
    email: str,
    password: str,
    expected_portal: str | None = None,
    client_ip: str | None = None,
) -> AuthSessionResponse:
    """Authenticate credentials with Supabase Auth and enforce PostgreSQL profile & role."""
    session = sign_in_with_password(settings, email=email, password=password)
    summary = build_authenticated_user_summary(db, user_id=session.user_id)
    if expected_portal and expected_portal == "admin" and summary.portal != "admin":
        record_audit_event(
            db,
            actor_user_id=summary.user_id,
            actor_role=summary.primary_role.value,
            action="ADMIN_PORTAL_SIGNIN_DENIED",
            resource_type="profile",
            resource_id=str(summary.user_id),
            outcome=AuditOutcome.DENIED,
            client_ip=client_ip,
            metadata={"expected_portal": expected_portal, "actual_portal": summary.portal},
        )
        db.commit()
        sign_out_access_token(settings, access_token=session.access_token)
        raise PermissionDeniedError(
            code="ADMIN_ROLE_REQUIRED",
            message="This account is not authorized for administrator access.",
        )

    record_audit_event(
        db,
        actor_user_id=summary.user_id,
        actor_role=summary.primary_role.value,
        action="USER_SIGNED_IN",
        resource_type="profile",
        resource_id=str(summary.user_id),
        outcome=AuditOutcome.SUCCESS,
        client_ip=client_ip,
        metadata={"portal": summary.portal},
    )
    db.commit()
    return AuthSessionResponse(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        expires_in=session.expires_in,
        token_type=session.token_type,
        requires_email_verification=False,
        message="Signed in successfully.",
        user=summary,
    )


def refresh_user_session(
    db: Session,
    settings: Settings,
    *,
    refresh_token: str,
) -> AuthSessionResponse:
    """Refresh session tokens and return refreshed server-verified user summary."""
    session = refresh_supabase_session(settings, refresh_token=refresh_token)
    summary = build_authenticated_user_summary(db, user_id=session.user_id)
    return AuthSessionResponse(
        access_token=session.access_token,
        refresh_token=session.refresh_token,
        expires_in=session.expires_in,
        token_type=session.token_type,
        requires_email_verification=False,
        message="Session refreshed.",
        user=summary,
    )


def logout_user_session(settings: Settings, *, access_token: str | None) -> None:
    """Best-effort logout in Supabase Auth."""
    if access_token:
        sign_out_access_token(settings, access_token=access_token)
