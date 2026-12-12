"""Structured JSON logging and request correlation middleware."""

from __future__ import annotations

import json
import logging
import re
import time
from contextvars import ContextVar
from datetime import UTC, datetime

from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response

from app.utils.identifiers import sanitize_correlation_id

correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="system")

_SECRET_PATTERNS = [
    re.compile(r"(postgres(?:ql)?(?:\+\w+)?://[^:\s]+:)([^@\s]+)(@)", re.IGNORECASE),
    re.compile(r"(Bearer\s+)[A-Za-z0-9._~+/=-]+", re.IGNORECASE),
    re.compile(r"\bsb_(?:secret|publishable)_[A-Za-z0-9_-]+"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b"),
]


def redact_sensitive_text(text: str) -> str:
    """Scrub credentials, database passwords, and bearer tokens from log strings."""
    masked = text
    masked = _SECRET_PATTERNS[0].sub(r"\1[REDACTED]\3", masked)
    masked = _SECRET_PATTERNS[1].sub(r"\1[REDACTED]", masked)
    masked = _SECRET_PATTERNS[2].sub("[REDACTED_SUPABASE_KEY]", masked)
    masked = _SECRET_PATTERNS[3].sub("[REDACTED_JWT]", masked)
    return masked


class JsonFormatter(logging.Formatter):
    """Emit structured single-line JSON log records without leaking secrets."""

    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, object] = {
            "timestamp": datetime.now(UTC).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "correlation_id": getattr(record, "correlation_id", correlation_id_ctx.get()),
            "message": redact_sensitive_text(record.getMessage()),
        }
        for attr in ("method", "path", "status_code", "duration_ms"):
            val = getattr(record, attr, None)
            if val is not None:
                payload[attr] = val
        if record.exc_info and record.exc_info[0] is not None:
            payload["exception_type"] = record.exc_info[0].__name__
        return json.dumps(payload, default=str)


def configure_logging(level: str = "INFO") -> None:
    """Configure root and application loggers to use structured JSON formatting."""
    root = logging.getLogger()
    root.setLevel(getattr(logging, level.upper(), logging.INFO))
    handler = logging.StreamHandler()
    handler.setFormatter(JsonFormatter())
    root.handlers = [handler]


class CorrelationIdMiddleware(BaseHTTPMiddleware):
    """Attach correlation IDs and emit structured request completion logs."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        incoming = request.headers.get("X-Correlation-ID") or request.headers.get("X-Request-ID")
        corr_id = sanitize_correlation_id(incoming)
        request.state.correlation_id = corr_id
        token = correlation_id_ctx.set(corr_id)
        started = time.perf_counter()
        logger = logging.getLogger("pramaansetu.http")

        try:
            response = await call_next(request)
        except Exception:
            duration_ms = round((time.perf_counter() - started) * 1000, 2)
            logger.error(
                "Unhandled request error",
                extra={
                    "correlation_id": corr_id,
                    "method": request.method,
                    "path": request.url.path,
                    "status_code": 500,
                    "duration_ms": duration_ms,
                },
            )
            raise
        finally:
            correlation_id_ctx.reset(token)

        duration_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers["X-Correlation-ID"] = corr_id
        logger.info(
            "Request completed",
            extra={
                "correlation_id": corr_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
            },
        )
        return response
