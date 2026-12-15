"""Identifier, correlation ID, and cryptographic digest helpers."""

from __future__ import annotations

import hashlib
import re
from uuid import uuid4

_SAFE_CORRELATION_RE = re.compile(r"^[A-Za-z0-9._-]{8,64}$")


def generate_correlation_id() -> str:
    """Generate a request correlation identifier."""
    return f"req_{uuid4().hex[:20]}"


def sanitize_correlation_id(candidate: str | None) -> str:
    """Accept a valid caller-supplied request ID or generate a fresh one."""
    if candidate and _SAFE_CORRELATION_RE.match(candidate.strip()):
        return candidate.strip()
    return generate_correlation_id()


def sha256_hex(value: str) -> str:
    """Compute canonical lowercase SHA-256 hex digest for tokens and IP hashes."""
    return hashlib.sha256(value.encode("utf-8")).hexdigest()
