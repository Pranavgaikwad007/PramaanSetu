"""Authentication, registration, password recovery, and session endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Header, Request, status

from app.api.dependencies import AppSettings, CurrentUser, DbSession
from app.integrations.supabase.auth import send_password_recovery
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.sprint1 import (
    AuthenticatedUserSummary,
    AuthSessionResponse,
    DoctorRegisterRequest,
    ForgotPasswordRequest,
    InstitutionRegisterRequest,
    LoginRequest,
    PatientRegisterRequest,
    RefreshTokenRequest,
)
from app.services.auth_service import (
    build_authenticated_user_summary,
    login_with_password,
    logout_user_session,
    refresh_user_session,
    register_doctor_account,
    register_institution_account,
    register_patient_account,
)

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_ip(request: Request) -> str | None:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else None


@router.get(
    "/session",
    response_model=AuthenticatedUserSummary,
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Inspect server-verified authenticated session and role summary",
)
def get_session(
    current_user: CurrentUser,
    db: DbSession,
) -> AuthenticatedUserSummary:
    return build_authenticated_user_summary(db, user_id=current_user.user_id)


@router.post(
    "/register/patient",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorEnvelope}, 422: {"model": ErrorEnvelope}},
    summary="Register a new patient account in Supabase Auth and PostgreSQL",
)
def register_patient(
    payload: PatientRegisterRequest,
    request: Request,
    db: DbSession,
    settings: AppSettings,
) -> AuthSessionResponse:
    return register_patient_account(db, settings, payload, client_ip=_client_ip(request))


@router.post(
    "/register/doctor",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorEnvelope}, 422: {"model": ErrorEnvelope}},
    summary="Register a new doctor account (starts in PENDING_VERIFICATION)",
)
def register_doctor(
    payload: DoctorRegisterRequest,
    request: Request,
    db: DbSession,
    settings: AppSettings,
) -> AuthSessionResponse:
    return register_doctor_account(db, settings, payload, client_ip=_client_ip(request))


@router.post(
    "/register/institution",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorEnvelope}, 422: {"model": ErrorEnvelope}},
    summary="Onboard a hospital or diagnostic laboratory (starts in PENDING_REVIEW)",
)
def register_institution(
    payload: InstitutionRegisterRequest,
    request: Request,
    db: DbSession,
    settings: AppSettings,
) -> AuthSessionResponse:
    return register_institution_account(db, settings, payload, client_ip=_client_ip(request))


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    responses={401: {"model": ErrorEnvelope}, 403: {"model": ErrorEnvelope}},
    summary="Sign in with email and password via Supabase Auth + server RBAC",
)
def login(
    payload: LoginRequest,
    request: Request,
    db: DbSession,
    settings: AppSettings,
) -> AuthSessionResponse:
    return login_with_password(
        db,
        settings,
        email=payload.email,
        password=payload.password,
        expected_portal=payload.expected_portal,
        client_ip=_client_ip(request),
    )


@router.post(
    "/refresh",
    response_model=AuthSessionResponse,
    responses={401: {"model": ErrorEnvelope}},
    summary="Refresh an active authenticated session",
)
def refresh_session(
    payload: RefreshTokenRequest,
    db: DbSession,
    settings: AppSettings,
) -> AuthSessionResponse:
    return refresh_user_session(db, settings, refresh_token=payload.refresh_token)


@router.post(
    "/logout",
    response_model=MessageResponse,
    summary="Sign out current Supabase Auth session",
)
def logout(
    settings: AppSettings,
    authorization: str | None = Header(default=None),
) -> MessageResponse:
    token = None
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(None, 1)[1].strip()
    logout_user_session(settings, access_token=token)
    return MessageResponse(status="ok", message="Signed out cleanly.")


@router.post(
    "/forgot-password",
    response_model=MessageResponse,
    summary="Send password reset email if account exists",
)
def forgot_password(
    payload: ForgotPasswordRequest,
    settings: AppSettings,
) -> MessageResponse:
    send_password_recovery(
        settings,
        email=payload.email,
        redirect_to=payload.redirect_to,
    )
    return MessageResponse(
        status="ok",
        message=(
            "If an account matches this email address, recovery instructions have been dispatched."
        ),
    )
