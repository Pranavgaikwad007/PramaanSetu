"""Reusable FastAPI dependency annotations."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import AuthenticatedContext, require_authenticated_user, require_roles
from app.models.enums import UserRoleType

AppSettings = Annotated[Settings, Depends(get_settings)]
DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[AuthenticatedContext, Depends(require_authenticated_user)]
AdminUser = Annotated[AuthenticatedContext, Depends(require_roles(UserRoleType.SUPER_ADMIN))]
PatientUser = Annotated[AuthenticatedContext, Depends(require_roles(UserRoleType.PATIENT))]
DoctorUser = Annotated[AuthenticatedContext, Depends(require_roles(UserRoleType.DOCTOR))]
InstitutionUser = Annotated[
    AuthenticatedContext,
    Depends(require_roles(UserRoleType.INSTITUTION_ADMIN, UserRoleType.INSTITUTION_STAFF)),
]
