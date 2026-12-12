"""Authenticated user profile endpoints (fail-closed until Phase 3)."""

from fastapi import APIRouter

from app.api.dependencies import CurrentUser
from app.core.exceptions import NotImplementedPhaseError
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import ProfileOut, UserProfilePatchRequest

router = APIRouter(prefix="/users", tags=["users"])


@router.get(
    "/me",
    response_model=ProfileOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Retrieve authenticated user profile (Phase 3)",
)
def get_my_profile(current_user: CurrentUser) -> ProfileOut:
    raise NotImplementedPhaseError("User profile retrieval requires Phase 3.")


@router.patch(
    "/me/profile",
    response_model=ProfileOut,
    responses={401: {"model": ErrorEnvelope}, 501: {"model": ErrorEnvelope}},
    summary="Update authenticated user profile fields (Phase 3)",
)
def update_my_profile(
    _payload: UserProfilePatchRequest,
    current_user: CurrentUser,
) -> ProfileOut:
    raise NotImplementedPhaseError("Profile updates require Phase 3.")
