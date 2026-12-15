"""Alembic migration environment for PramaanSetu."""

from __future__ import annotations

import logging
from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

import app.models  # noqa: F401 - register all SQLAlchemy models on Base.metadata
from app.core.config import get_settings, normalize_postgres_url
from app.models.base import Base

config = context.config
logger = logging.getLogger("alembic.env")

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _resolve_migration_url() -> str:
    """Resolve explicit Alembic URL override or MIGRATION_DATABASE_URL (no silent prod fallback)."""
    configured = config.get_main_option("sqlalchemy.url")
    if configured and "pramaansetu_placeholder" not in configured:
        normalized = normalize_postgres_url(configured)
        if normalized:
            return normalized

    settings = get_settings()
    if settings.migration_database_url and settings.migration_database_url.strip():
        resolved = settings.effective_migration_database_url
        if resolved:
            return resolved

    if settings.environment.lower() not in {"development", "test"}:
        raise RuntimeError(
            "MIGRATION_DATABASE_URL must be configured explicitly outside development/test."
        )

    if settings.effective_migration_database_url:
        logger.warning(
            "MIGRATION_DATABASE_URL is not set; using development DATABASE_URL fallback."
        )
        return settings.effective_migration_database_url

    raise RuntimeError(
        "Database migration URL is not configured. Set MIGRATION_DATABASE_URL."
    )


def include_object(
    object_: object,
    name: str | None,
    type_: str,
    reflected: bool,
    compare_to: object,
) -> bool:
    """Restrict Alembic autogenerate strictly to the public application schema."""
    schema = getattr(object_, "schema", None)
    if type_ == "table" and schema not in (None, "public"):
        return False
    return True


def run_migrations_offline() -> None:
    """Run migrations in offline mode without opening a database connection."""
    url = _resolve_migration_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
        compare_server_default=True,
        include_object=include_object,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in online mode using SQLAlchemy Engine."""
    section = config.get_section(config.config_ini_section, {})
    section["sqlalchemy.url"] = _resolve_migration_url()

    connectable = engine_from_config(
        section,
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            compare_server_default=True,
            include_object=include_object,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
