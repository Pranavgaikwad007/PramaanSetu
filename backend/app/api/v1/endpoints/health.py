"""Health and readiness endpoints."""

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.api.dependencies import AppSettings
from app.schemas.health import HealthResponse, ReadinessResponse
from app.services.health_service import build_health_response, evaluate_readiness

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Service liveness check")
def health_check(settings: AppSettings) -> HealthResponse:
    """Return basic liveness status for the PramaanSetu backend."""
    return build_health_response(settings)


@router.get(
    "/ready",
    response_model=ReadinessResponse,
    responses={503: {"model": ReadinessResponse}},
    summary="Service database readiness check",
)
def readiness_check(settings: AppSettings) -> ReadinessResponse | JSONResponse:
    """Execute a live SELECT 1 check against PostgreSQL without exposing credentials."""
    is_ready, payload = evaluate_readiness(settings)
    if not is_ready:
        return JSONResponse(status_code=503, content=payload.model_dump(mode="json"))
    return payload
