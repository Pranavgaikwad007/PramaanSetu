"""Isolated Alembic migration upgrade and downgrade consistency verification."""

from __future__ import annotations

from pathlib import Path

from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def test_alembic_upgrade_downgrade_consistency(tmp_path: Path) -> None:
    db_file = (tmp_path / "alembic_test.db").as_posix()
    db_url = f"sqlite:///{db_file}"

    cfg = Config(str(BACKEND_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_ROOT / "alembic"))
    cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(cfg, "head")
    engine = create_engine(db_url)
    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    assert "profiles" in tables
    assert "medical_reports" in tables
    assert "report_versions" in tables
    assert "sharing_grants" in tables
    assert "audit_events" in tables
    engine.dispose()

    command.downgrade(cfg, "base")
    engine = create_engine(db_url)
    tables_after_down = set(inspect(engine).get_table_names())
    assert "medical_reports" not in tables_after_down
    assert "profiles" not in tables_after_down
    engine.dispose()

    command.upgrade(cfg, "head")
    engine = create_engine(db_url)
    tables_after_reup = set(inspect(engine).get_table_names())
    assert len(tables_after_reup) >= 17  # 16 domain tables + alembic_version
    engine.dispose()
