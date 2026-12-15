"""Pytest fixtures providing isolated test databases without touching Supabase."""

from __future__ import annotations

import base64
from collections.abc import Generator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text
from sqlalchemy.orm import Session, sessionmaker

import app.models  # noqa: F401
from app.core.config import Settings, get_settings
from app.core.database import build_engine, dispose_engine, get_db
from app.main import create_app
from app.models.base import Base


@pytest.fixture
def isolated_settings(tmp_path: Path) -> Settings:
    """Return isolated test settings backed by a temporary file SQLite database."""
    db_file = (tmp_path / "test_pramaansetu.db").as_posix()
    return Settings(
        _env_file=None,
        environment="test",
        database_url=f"sqlite:///{db_file}",
        supabase_url="https://example-project.supabase.co",
        supabase_secret_key="sb_secret_test_only_not_real",
        supabase_publishable_key="sb_publishable_test_only_not_real",
        document_master_key_id="test-kek-v1",
        document_envelope_key_b64=base64.b64encode(b"0123456789abcdef0123456789abcdef").decode(
            "ascii"
        ),
    )


@pytest.fixture
def db_engine(isolated_settings: Settings) -> Generator[Engine, None, None]:
    assert isolated_settings.sqlalchemy_database_url is not None
    engine = build_engine(isolated_settings.sqlalchemy_database_url, isolated_settings)
    Base.metadata.create_all(engine)
    try:
        yield engine
    finally:
        if engine.dialect.name == "sqlite":
            with engine.connect() as conn:
                conn.execute(text("PRAGMA foreign_keys=OFF"))
                conn.commit()
        Base.metadata.drop_all(engine)
        engine.dispose()


@pytest.fixture
def db_session(db_engine: Engine) -> Generator[Session, None, None]:
    factory = sessionmaker(bind=db_engine, autocommit=False, autoflush=False, class_=Session)
    session = factory()
    try:
        yield session
    finally:
        session.rollback()
        session.close()


@pytest.fixture
def api_client(
    isolated_settings: Settings,
    db_engine: Engine,
) -> Generator[TestClient, None, None]:
    dispose_engine()
    factory = sessionmaker(bind=db_engine, autocommit=False, autoflush=False, class_=Session)
    application = create_app(settings_override=isolated_settings)
    application.dependency_overrides[get_settings] = lambda: isolated_settings

    def _override_db() -> Generator[Session, None, None]:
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

    application.dependency_overrides[get_db] = _override_db
    with TestClient(application) as client:
        yield client
    dispose_engine()
