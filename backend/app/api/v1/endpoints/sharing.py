"""Consent and time-limited sharing endpoint contracts (fail-closed until Phases 3 and 7)."""

from uuid import UUID

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope, MessageResponse
from app.schemas.domain import (
    AccessRequestCreate,
    AccessRequestOut,
    SharingGrantCreate,
    SharingGrantOut,
)

router = APIRouter(tags=["sharing"])


@router.post(
    "/access-requests",
    response_model=AccessRequestOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Create doctor access request (Phase 7)",
)
def create_access_request(
    _payload: AccessRequestCreate,
    current_user: CurrentUser,
) -> AccessRequestOut:
    raise NotImplementedPhaseError("Access requests require Phase 7.")


@router.get(
    "/access-requests",
    response_model=list[AccessRequestOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List access requests for current user (Phase 7)",
)
def list_access_requests(current_user: CurrentUser) -> list[AccessRequestOut]:
    raise NotImplementedPhaseError("Access request listing requires Phase 7.")


@router.post(
    "/access-requests/{request_id}/approve",
    response_model=SharingGrantOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Approve doctor access request (Phase 7)",
)
def approve_access_request(request_id: UUID, current_user: CurrentUser) -> SharingGrantOut:
    raise NotImplementedPhaseError("Access request approval requires Phase 7.")


@router.post(
    "/access-requests/{request_id}/reject",
    response_model=AccessRequestOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Reject doctor access request (Phase 7)",
)
def reject_access_request(request_id: UUID, current_user: CurrentUser) -> AccessRequestOut:
    raise NotImplementedPhaseError("Access request rejection requires Phase 7.")


@router.post(
    "/shares",
    response_model=SharingGrantOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Create time-limited sharing grant (Phase 7)",
)
def create_sharing_grant(
    _payload: SharingGrantCreate,
    current_user: CurrentUser,
) -> SharingGrantOut:
    raise NotImplementedPhaseError("Consent sharing grants require Phase 7.")


@router.get(
    "/shares",
    response_model=list[SharingGrantOut],
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="List sharing grants owned by patient (Phase 7)",
)
def list_sharing_grants(current_user: CurrentUser) -> list[SharingGrantOut]:
    raise NotImplementedPhaseError("Sharing grant listing requires Phase 7.")


@router.post(
    "/shares/{grant_id}/revoke",
    response_model=MessageResponse,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Revoke sharing grant immediately (Phase 7)",
)
def revoke_sharing_grant(grant_id: UUID, current_user: CurrentUser) -> MessageResponse:
    raise NotImplementedPhaseError("Sharing grant revocation requires Phase 7.")


@router.get(
    "/shares/token/{token}",
    response_model=MessageResponse,
    responses={501: {"model": ErrorEnvelope}},
    summary="Resolve token-based share grant (Disabled until Phase 7)",
)
def resolve_share_token(token: str) -> MessageResponse:
    """Public share link resolution is explicitly disabled until Phase 7."""
    raise NotImplementedPhaseError(
        code="SHARING_LINKS_NOT_ENABLED",
        message="Public report sharing links are disabled until Phase 7 consent enforcement.",
    )
