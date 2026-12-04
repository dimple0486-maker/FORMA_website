"""Service configuration, loaded from environment variables / backend-python/.env."""

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: str = Field(default="development", alias="ENVIRONMENT")
    # Read-only role (forma_readonly). SQLAlchemy URL, e.g. postgresql+psycopg://user:pw@host:5432/forma
    database_url: str = Field(alias="DATABASE_URL")
    # Shared secret; must equal INTELLIGENCE_SERVICE_KEY in backend-node/.env
    service_key: str = Field(alias="SERVICE_KEY", min_length=24)

    @field_validator("database_url")
    @classmethod
    def _postgres_only(cls, v: str) -> str:
        # Hosting platforms (e.g. Render) hand out postgres:// or postgresql:// URLs;
        # point SQLAlchemy at the psycopg 3 driver that is actually installed.
        if v.startswith("postgres://"):
            v = "postgresql://" + v[len("postgres://") :]
        if v.startswith("postgresql://"):
            v = "postgresql+psycopg://" + v[len("postgresql://") :]
        if not v.startswith("postgresql"):
            raise ValueError("DATABASE_URL must be a postgresql+psycopg:// URL")
        return v

    @property
    def is_production(self) -> bool:
        return self.environment == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
