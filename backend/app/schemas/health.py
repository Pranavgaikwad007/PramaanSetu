"""Health-check response schema."""

from datetime import datetime

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Standard health check payload."""

    status: str
    service: str
    version: str
    environment: str
    timestamp: datetime
