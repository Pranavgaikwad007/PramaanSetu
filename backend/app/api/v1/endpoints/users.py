"""Authenticated user profile endpoints backed by PostgreSQL."""

from __future__ import annotations

from fastapi import APIRouter

from app.api.dependencies import CurrentUser, DbSession
from app.models.identity import Profile
from app.schemas.common import ErrorEnvelope
from app.schemas.domain import ProfileOut, UserProfilePatchRequest

router = APIRouter(prefix="/users", tags=["users"])


@router.get(
    "/me",
    response_model=ProfileOut,
    responses={401: {"model": ErrorEnvelope}},
    summary="Retrieve authenticated user profile",
)
def get_my_profile(current_user: CurrentUser, db: DbSession) -> ProfileOut:
    profile = db.get(Profile, current_user.user_id)
    assert profile is not None
    return ProfileOut.model_validate(profile)


@router.patch(
    "/me/profile",
    response_model=ProfileOut,
    responses={401: {"model": ErrorEnvelope}},
    summary="Update authenticated user profile fields",
)
def update_my_profile(
    payload: UserProfilePatchRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> ProfileOut:
    profile = db.get(Profile, current_user.user_id)
    assert profile is not None
    if payload.full_name is not None:
        profile.full_name = payload.full_name.strip()
    if payload.phone is not None:
        cleaned_phone = payload.phone.strip()
        profile.phone = cleaned_phone or None
    db.flush()
    db.refresh(profile)
    return ProfileOut.model_validate(profile)
