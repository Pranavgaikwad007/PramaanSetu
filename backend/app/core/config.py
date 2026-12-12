"""Environment-driven application settings for PramaanSetu."""

from functools import lru_cache
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables or local .env."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "PramaanSetu API"
    app_version: str = "0.1.0"
    environment: str = Field(default="development")
    api_v1_prefix: str = "/api/v1"
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173"])

    # Database (Phase 2+: Supabase PostgreSQL via Session Pooler / TLS)
    database_url: str | None = None
    database_ssl_mode: str = "require"

    # Supabase Auth & Private Storage (supports newer publishable/secret keys & legacy keys)
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    supabase_secret_key: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None
    supabase_jwt_secret: str | None = None
    supabase_storage_bucket: str = "medical-reports-private"

    # Blockchain (Phase 5+)
    blockchain_rpc_url: str | None = None
    contract_address: str | None = None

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
        """Normalize DATABASE_URL for SQLAlchemy 2.0 + Alembic + psycopg with TLS enforced."""
        if not self.database_url:
            return None

        raw = self.database_url.strip()
        if raw.startswith("postgres://"):
            raw = "postgresql+psycopg://" + raw.removeprefix("postgres://")
        elif raw.startswith("postgresql://"):
            raw = "postgresql+psycopg://" + raw.removeprefix("postgresql://")

        parsed = urlparse(raw)
        query = parse_qs(parsed.query, keep_blank_values=True)
        # Enforce encrypted TLS connections unless explicitly overridden locally for localhost
        if "sslmode" not in query:
            query["sslmode"] = [self.database_ssl_mode or "require"]
        normalized_query = urlencode(query, doseq=True)
        return urlunparse(parsed._replace(query=normalized_query))


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
