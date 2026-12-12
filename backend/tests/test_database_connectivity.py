"""Tests for database URL normalization, TLS verification classification, and secret redaction."""

from __future__ import annotations

from app.core.config import Settings, normalize_postgres_url
from app.core.logging import redact_sensitive_text


def test_postgres_uri_normalization_and_ssl_defaults() -> None:
    raw = "postgres://postgres.proj:secret123@aws-0-ap-south-1.pooler.supabase.com:5432/postgres"
    normalized = normalize_postgres_url(raw, ssl_mode="require")
    assert normalized is not None
    assert normalized.startswith("postgresql+psycopg://")
    assert "sslmode=require" in normalized


def test_verify_full_requires_root_cert_classification() -> None:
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

    s_verify_with_ca = Settings(
        _env_file=None,
        database_url="postgresql://user:pw@db.example.com:5432/postgres",
        database_ssl_mode="verify-full",
        database_ssl_root_cert="/etc/ssl/certs/supabase-ca.crt",
    )
    assert (
        s_verify_with_ca.configured_ssl_verification_tier
        == "tls_verified_identity (verify-full)"
    )


def test_sslrootcert_windows_space_path_percent_encoded() -> None:
    normalized = normalize_postgres_url(
        "postgresql://user:pw@db.example.com:5432/postgres",
        ssl_mode="verify-full",
        ssl_root_cert=r"C:\Users\First Last\certs\prod-ca-2021.crt",
    )
    assert normalized is not None
    assert "First+Last" not in normalized
    assert "First%20Last" in normalized


def test_migration_database_url_fallback() -> None:
    fallback = Settings(
        _env_file=None,
        database_url="postgresql://runtime:pw@db.example.com:5432/postgres",
        migration_database_url=None,
    )
    assert fallback.effective_migration_database_url == fallback.sqlalchemy_database_url

    dedicated = Settings(
        _env_file=None,
        database_url="postgresql://runtime:pw@db.example.com:5432/postgres",
        migration_database_url="postgresql://migrator:pw2@db.example.com:5432/postgres",
    )
    assert dedicated.effective_migration_database_url is not None
    assert "migrator:" in dedicated.effective_migration_database_url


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
