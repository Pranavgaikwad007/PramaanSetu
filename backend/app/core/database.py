"""SQLAlchemy 2.0 engine, session management, pooling, and readiness verification."""

from __future__ import annotations

import logging
import os
import time
from collections.abc import Generator
from dataclasses import dataclass
from typing import Any

from sqlalchemy import Engine, create_engine, event, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import NullPool, StaticPool

from app.core.config import Settings, get_settings
from app.core.exceptions import ServiceUnavailableError

logger = logging.getLogger("pramaansetu.database")

_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None
_configured_url: str | None = None


def build_engine(database_url: str, settings: Settings | None = None) -> Engine:
    """Create a configured SQLAlchemy engine for PostgreSQL/Supabase or isolated SQLite."""
    cfg = settings or get_settings()

    if database_url.startswith("sqlite"):
        kwargs: dict[str, Any] = {
            "connect_args": {"check_same_thread": False},
            "future": True,
        }
        if ":memory:" in database_url:
            kwargs["poolclass"] = StaticPool
        engine = create_engine(database_url, **kwargs)

        @event.listens_for(engine, "connect")
        def _set_sqlite_pragmas(dbapi_connection: Any, _: Any) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        return engine

    if os.getenv("VERCEL") or cfg.database_pool_size <= 0:
        return create_engine(
            database_url,
            poolclass=NullPool,
            pool_pre_ping=True,
            connect_args={
                "connect_timeout": cfg.database_connect_timeout,
                "options": f"-c statement_timeout={cfg.database_statement_timeout_ms}",
            },
            future=True,
        )

    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_size=cfg.database_pool_size,
        max_overflow=cfg.database_max_overflow,
        pool_timeout=cfg.database_pool_timeout,
        pool_recycle=cfg.database_pool_recycle,
        connect_args={
            "connect_timeout": cfg.database_connect_timeout,
            "options": f"-c statement_timeout={cfg.database_statement_timeout_ms}",
        },
        future=True,
    )


def get_engine(settings: Settings | None = None) -> Engine | None:
    """Return cached SQLAlchemy Engine for configured settings."""
    global _engine, _session_factory, _configured_url
    cfg = settings or get_settings()
    url = cfg.sqlalchemy_database_url
    if not url:
        return None
    if _engine is None or _configured_url != url:
        if _engine is not None:
            _engine.dispose()
        _engine = build_engine(url, cfg)
        _session_factory = sessionmaker(
            bind=_engine,
            autocommit=False,
            autoflush=False,
            expire_on_commit=False,
            class_=Session,
        )
        _configured_url = url
    return _engine


def get_session_factory(settings: Settings | None = None) -> sessionmaker[Session] | None:
    """Return configured SQLAlchemy sessionmaker."""
    if get_engine(settings) is None:
        return None
    return _session_factory


def dispose_engine() -> None:
    """Dispose cached engine connections during shutdown or test cleanup."""
    global _engine, _session_factory, _configured_url
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _session_factory = None
    _configured_url = None


def get_db() -> Generator[Session, None, None]:
    """Yield a transactional SQLAlchemy Session with rollback on unhandled exceptions."""
    factory = get_session_factory()
    if factory is None:
        raise ServiceUnavailableError(
            message="Database connection is not configured.",
            code="DATABASE_UNAVAILABLE",
        )

    session = factory()
    try:
        yield session
        if session.in_transaction():
            session.commit()
    except Exception:
        if session.in_transaction():
            session.rollback()
        raise
    finally:
        session.close()


@dataclass(frozen=True)
class DatabaseReadiness:
    """Non-sensitive summary of database connectivity check."""

    connected: bool
    latency_ms: float | None
    tls_status: str
    error_reason: str | None = None


def check_database_readiness(settings: Settings | None = None) -> DatabaseReadiness:
    """Execute a live SELECT 1 check without exposing connection strings or credentials."""
    cfg = settings or get_settings()
    tls_status = cfg.configured_ssl_verification_tier

    try:
        engine = get_engine(cfg)
    except Exception as exc:
        logger.warning("Database engine initialization failed: %s", type(exc).__name__)
        return DatabaseReadiness(
            connected=False,
            latency_ms=None,
            tls_status=tls_status,
            error_reason="Database configuration error.",
        )

    if engine is None:
        return DatabaseReadiness(
            connected=False,
            latency_ms=None,
            tls_status=tls_status,
            error_reason="Database connection is not configured.",
        )

    started = time.perf_counter()
    try:
        with engine.connect() as connection:
            probe_conn = (
                connection
                if engine.dialect.name == "sqlite"
                else connection.execution_options(isolation_level="AUTOCOMMIT")
            )
            result = probe_conn.execute(text("SELECT 1")).scalar_one()
            if result != 1:
                return DatabaseReadiness(
                    connected=False,
                    latency_ms=None,
                    tls_status=tls_status,
                    error_reason="Unexpected database health probe response.",
                )
    except (SQLAlchemyError, TimeoutError, OSError) as exc:
        logger.warning("Database readiness check failed: %s", type(exc).__name__)
        return DatabaseReadiness(
            connected=False,
            latency_ms=None,
            tls_status=tls_status,
            error_reason="Database connectivity check failed.",
        )

    elapsed = round((time.perf_counter() - started) * 1000, 2)
    return DatabaseReadiness(
        connected=True,
        latency_ms=elapsed,
        tls_status=tls_status,
        error_reason=None,
    )
