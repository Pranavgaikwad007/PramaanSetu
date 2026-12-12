"""Reusable FastAPI dependency annotations."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.security import AuthenticatedContext, require_phase3_authentication

AppSettings = Annotated[Settings, Depends(get_settings)]
DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[AuthenticatedContext, Depends(require_phase3_authentication)]
