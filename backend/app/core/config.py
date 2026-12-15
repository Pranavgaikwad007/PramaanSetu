"""Environment-driven application settings for PramaanSetu."""

from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qs, quote, unquote, urlencode, urlparse, urlunparse

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://pramaansetu-frontend.vercel.app",
]


def _normalize_cert_path(raw_cert: str | None) -> str | None:
    """Normalize local TLS root certificate paths cleanly across Windows and POSIX."""
    if not raw_cert:
        return None
    cleaned = raw_cert.strip().strip('"').strip("'")
    if not cleaned:
        return None
    return Path(cleaned.replace("\\", "/")).expanduser().as_posix()


def normalize_postgres_url(
    raw_url: str | None,
    ssl_mode: str = "require",
    ssl_root_cert: str | None = None,
) -> str | None:
    """Normalize PostgreSQL URIs to SQLAlchemy + psycopg 3 with explicit TLS options."""
    if not raw_url:
        return None

    raw = raw_url.strip()
    if not raw:
        return None

    if raw.startswith("sqlite"):
        return raw

    if raw.startswith("postgres://"):
        raw = "postgresql+psycopg://" + raw.removeprefix("postgres://")
    elif raw.startswith("postgresql://"):
        raw = "postgresql+psycopg://" + raw.removeprefix("postgresql://")

    parsed = urlparse(raw)
    query = parse_qs(parsed.query, keep_blank_values=True)
    host = (parsed.hostname or "").lower()
    is_local_host = host in {"localhost", "127.0.0.1", "::1"}

    if not is_local_host:
        if "sslmode" not in query:
            query["sslmode"] = [ssl_mode or "require"]
        normalized_cert = _normalize_cert_path(ssl_root_cert)
        if normalized_cert and "sslrootcert" not in query:
            query["sslrootcert"] = [normalized_cert]

    normalized_query = urlencode(query, doseq=True, quote_via=quote)
    return urlunparse(parsed._replace(query=normalized_query))


class Settings(BaseSettings):
    """Application settings loaded from environment variables or local .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PramaanSetu API"
    app_version: str = "0.2.0"
    environment: str = Field(default="development")
    api_v1_prefix: str = "/api/v1"
    log_level: str = "INFO"
    cors_origins: list[str] = Field(default_factory=lambda: list(DEFAULT_CORS_ORIGINS))

    # Database:
    # - DATABASE_URL: restricted runtime credentials (never reads MIGRATION_DATABASE_URL)
    # - MIGRATION_DATABASE_URL: privileged schema migration connection (Alembic only)
    database_url: str | None = None
    migration_database_url: str | None = None
    database_ssl_mode: str = "require"
    database_ssl_root_cert: str | None = None
    database_pool_size: int = 5
    database_max_overflow: int = 5
    database_pool_timeout: int = 10
    database_pool_recycle: int = 300
    database_connect_timeout: int = 10
    database_statement_timeout_ms: int = 15000

    # Supabase Auth & Private Storage (supports newer publishable/secret keys & legacy keys)
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    supabase_secret_key: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    supabase_auto_confirm_registration: bool = True
    supabase_jwks_cache_ttl_seconds: int = 300
    supabase_reports_bucket: str = "medical-reports"
    supabase_verification_bucket: str = "institution-verification"

    # Envelope encryption (Phase 4 / Sprint 2)
    document_master_key_id: str | None = None
    document_envelope_key_b64: str | None = None

    # Blockchain (Phase 5+)
    blockchain_rpc_url: str | None = None
    blockchain_chain_id: int = 31337
    contract_address: str | None = None

    @field_validator("api_v1_prefix")
    @classmethod
    def _clean_prefix(cls, value: str) -> str:
        cleaned = "/" + value.strip().strip("/")
        return cleaned if cleaned != "/" else "/api/v1"

    @field_validator("cors_origins")
    @classmethod
    def _reject_wildcard_cors(cls, origins: list[str]) -> list[str]:
        cleaned: list[str] = []
        for origin in origins:
            candidate = origin.strip().rstrip("/")
            if candidate == "*":
                raise ValueError("Wildcard '*' CORS origins are prohibited with credentials.")
            if candidate and candidate not in cleaned:
                cleaned.append(candidate)
        return cleaned

    @property
    def effective_cors_origins(self) -> list[str]:
        """Return configured CORS origins plus required production frontend origin."""
        origins = list(self.cors_origins)
        required = "https://pramaansetu-frontend.vercel.app"
        if required not in origins:
            origins.append(required)
        if self.environment.lower() in {"development", "test"}:
            for dev_origin in ("http://localhost:5173", "http://127.0.0.1:5173"):
                if dev_origin not in origins:
                    origins.append(dev_origin)
        return origins

    @property
    def effective_supabase_publishable_key(self) -> str | None:
        """Return newer Supabase publishable key or legacy anon key if configured."""
        return self.supabase_publishable_key or self.supabase_anon_key

    @property
    def effective_supabase_secret_key(self) -> str | None:
        """Return newer Supabase secret key or legacy service role key if configured."""
        return self.supabase_secret_key or self.supabase_service_role_key

    @property
    def sqlalchemy_database_url(self) -> str | None:
        """Normalize runtime DATABASE_URL strictly without falling back to migration credentials."""
        return normalize_postgres_url(
            self.database_url,
            ssl_mode=self.database_ssl_mode,
            ssl_root_cert=self.database_ssl_root_cert,
        )

    @property
    def effective_migration_database_url(self) -> str | None:
        """Resolve Alembic URI; require explicit MIGRATION_DATABASE_URL outside dev/test."""
        if self.migration_database_url and self.migration_database_url.strip():
            return normalize_postgres_url(
                self.migration_database_url,
                ssl_mode=self.database_ssl_mode,
                ssl_root_cert=self.database_ssl_root_cert,
            )

        if self.environment.lower() not in {"development", "test"}:
            return None

        return normalize_postgres_url(
            self.database_url,
            ssl_mode=self.database_ssl_mode,
            ssl_root_cert=self.database_ssl_root_cert,
        )

    @property
    def has_separate_migration_url(self) -> bool:
        """Return True when MIGRATION_DATABASE_URL is configured independently from DATABASE_URL."""
        mig = (self.migration_database_url or "").strip()
        run = (self.database_url or "").strip()
        return bool(mig and mig != run)

    @property
    def configured_ssl_verification_tier(self) -> str:
        """Describe TLS verification strength accurately based on sslmode and CA presence."""
        url = self.sqlalchemy_database_url
        if not url:
            return "unconfigured"
        if url.startswith("sqlite"):
            return "not_applicable_sqlite"
        parsed = urlparse(url)
        query = parse_qs(parsed.query)
        mode = (query.get("sslmode", [self.database_ssl_mode]) or ["require"])[0]
        if mode in {"verify-ca", "verify-full"}:
            cert_values = query.get("sslrootcert") or []
            if cert_values:
                cert_path = Path(unquote(cert_values[0]))
                if cert_path.is_file():
                    return f"tls_verified_identity ({mode})"
                return f"tls_ca_file_missing ({mode})"
            return f"tls_requested_ca_bundle_unverified ({mode})"
        if mode in {"require", "allow", "prefer"}:
            return f"tls_encrypted_transport_only ({mode})"
        return f"tls_unverified ({mode})"


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
