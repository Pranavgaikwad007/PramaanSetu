"""Health and readiness response schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Basic service liveness payload."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: datetime


class DependencyCheck(BaseModel):
    """Sanitized status of an infrastructure dependency."""

    status: str
    latency_ms: float | None = None
    tls_status: str | None = None
    detail: str | None = None


class ReadinessResponse(BaseModel):
    """Service readiness payload verifying live PostgreSQL connectivity."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: datetime
    checks: dict[str, DependencyCheck]
