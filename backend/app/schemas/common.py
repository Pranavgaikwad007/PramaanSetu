"""Shared API response, pagination, and error envelope schemas."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    code: str
    message: str
    correlation_id: str
    details: dict[str, Any] | None = None


class ErrorEnvelope(BaseModel):
    error: ErrorDetail


class PaginationMeta(BaseModel):
    page: int = Field(ge=1, default=1)
    page_size: int = Field(ge=1, le=100, default=20)
    total_items: int = Field(ge=0, default=0)
    total_pages: int = Field(ge=0, default=0)


class PaginatedResponse[ItemT](BaseModel):
    items: list[ItemT]
    pagination: PaginationMeta


class MessageResponse(BaseModel):
    status: str
    message: str
    correlation_id: str | None = None
