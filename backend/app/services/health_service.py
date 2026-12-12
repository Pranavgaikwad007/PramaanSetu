"""Health and readiness verification service."""

from __future__ import annotations

from datetime import UTC, datetime

from app.core.config import Settings
from app.core.database import DatabaseReadiness, check_database_readiness
from app.schemas.health import DependencyCheck, HealthResponse, ReadinessResponse


def build_health_response(settings: Settings) -> HealthResponse:
    """Build liveness metadata response."""
    return HealthResponse(
        status="ok",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        timestamp=datetime.now(UTC),
    )


def evaluate_readiness(settings: Settings) -> tuple[bool, ReadinessResponse]:
    """Check live PostgreSQL readiness via SELECT 1 without exposing secrets."""
    db_status: DatabaseReadiness = check_database_readiness(settings)
    is_ready = db_status.connected
    payload = ReadinessResponse(
        status="ready" if is_ready else "unavailable",
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.environment,
        timestamp=datetime.now(UTC),
        checks={
            "database": DependencyCheck(
                status="ok" if db_status.connected else "unavailable",
                latency_ms=db_status.latency_ms,
                tls_status=db_status.tls_status,
                detail=None if db_status.connected else db_status.error_reason,
            )
        },
    )
    return is_ready, payload
