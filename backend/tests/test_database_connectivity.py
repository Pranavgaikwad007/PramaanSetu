"""Tests for database URL separation, Windows TLS path support, and secret redaction."""

from __future__ import annotations

from pathlib import Path
from urllib.parse import parse_qs, urlparse

from app.core.config import Settings, normalize_postgres_url
from app.core.logging import redact_sensitive_text


def test_postgres_uri_normalization_and_ssl_defaults() -> None:
    raw = "postgres://postgres.proj:secret123@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
    normalized = normalize_postgres_url(raw, ssl_mode="require")
    assert normalized is not None
    assert normalized.startswith("postgresql+psycopg://")
    assert "sslmode=require" in normalized


def test_verify_full_requires_existing_root_cert_file(tmp_path: Path) -> None:
    s_require = Settings(
        _env_file=None,
        database_url="postgresql://user:pw@db.example.com:5432/postgres?sslmode=require",
    )
    assert s_require.configured_ssl_verification_tier == "tls_encrypted_transport_only (require)"

    s_verify_no_ca = Settings(
        _env_file=None,
        database_url="postgresql://user:pw@db.example.com:5432/postgres?sslmode=verify-full",
    )
    assert (
        s_verify_no_ca.configured_ssl_verification_tier
        == "tls_requested_ca_bundle_unverified (verify-full)"
    )

    s_verify_missing_file = Settings(
        _env_file=None,
        database_url="postgresql://user:pw@db.example.com:5432/postgres",
        database_ssl_mode="verify-full",
        database_ssl_root_cert=str(tmp_path / "does-not-exist.crt"),
    )
    assert (
        s_verify_missing_file.configured_ssl_verification_tier
        == "tls_ca_file_missing (verify-full)"
    )

    cert_file = tmp_path / "prod-ca-2021.crt"
    cert_file.write_text("-----BEGIN CERTIFICATE-----\nplaceholder\n-----END CERTIFICATE-----\n")
    s_verify_with_ca = Settings(
        _env_file=None,
        database_url="postgresql://user:pw@db.example.com:5432/postgres",
        database_ssl_mode="verify-full",
        database_ssl_root_cert=str(cert_file),
    )
    assert (
        s_verify_with_ca.configured_ssl_verification_tier == "tls_verified_identity (verify-full)"
    )


def test_sslrootcert_windows_space_path_percent_encoded() -> None:
    normalized = normalize_postgres_url(
        "postgresql://user:pw@db.example.com:5432/postgres",
        ssl_mode="verify-full",
        ssl_root_cert=r'"C:\Users\First Last\certs\prod-ca-2021.crt"',
    )
    assert normalized is not None
    assert "First+Last" not in normalized
    assert "First%20Last" in normalized
    decoded_cert = parse_qs(urlparse(normalized).query)["sslrootcert"][0]
    assert decoded_cert == "C:/Users/First Last/certs/prod-ca-2021.crt"


def test_runtime_never_falls_back_to_migration_credentials() -> None:
    migration_only = Settings(
        _env_file=None,
        database_url=None,
        migration_database_url="postgresql://migrator:pw@db.example.com:5432/postgres",
    )
    assert migration_only.sqlalchemy_database_url is None
    assert migration_only.effective_migration_database_url is not None

    prod_no_mig = Settings(
        _env_file=None,
        environment="production",
        database_url="postgresql://runtime:pw@db.example.com:5432/postgres",
        migration_database_url=None,
    )
    assert prod_no_mig.effective_migration_database_url is None

    dev_fallback = Settings(
        _env_file=None,
        environment="development",
        database_url="postgresql://runtime:pw@db.example.com:5432/postgres",
        migration_database_url=None,
    )
    assert dev_fallback.effective_migration_database_url == dev_fallback.sqlalchemy_database_url
    assert not dev_fallback.has_separate_migration_url

    separated = Settings(
        _env_file=None,
        environment="production",
        database_url="postgresql://pramaansetu_app:pw@db.example.com:5432/postgres",
        migration_database_url="postgresql://postgres:pw2@db.example.com:5432/postgres",
    )
    assert separated.has_separate_migration_url
    assert separated.sqlalchemy_database_url is not None
    assert "pramaansetu_app:" in separated.sqlalchemy_database_url
    assert separated.effective_migration_database_url is not None
    assert "postgres:" in separated.effective_migration_database_url


def test_log_redaction_strips_sensitive_tokens_and_passwords() -> None:
    sample = (
        "Failed connecting to postgresql+psycopg://postgres:VerySecretPass99@host:5432/db "
        "with Bearer abc.def.ghi and sb_secret_FakeKeyValue_123456"
    )
    scrubbed = redact_sensitive_text(sample)
    assert "VerySecretPass99" not in scrubbed
    assert "abc.def.ghi" not in scrubbed
    assert "sb_secret_FakeKeyValue_123456" not in scrubbed
    assert "[REDACTED]" in scrubbed
