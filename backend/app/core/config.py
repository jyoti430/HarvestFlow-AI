"""Typed application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Settings shared by FastAPI and Alembic."""

    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
        hide_input_in_errors=True,
    )

    environment: str = "development"
    log_level: str = "info"
    database_url: SecretStr | None = None
    jwt_secret_key: SecretStr | None = None
    jwt_issuer: str = Field(default="harvestflow-api", min_length=1, max_length=200)
    jwt_audience: str = Field(default="harvestflow-web", min_length=1, max_length=200)
    access_token_minutes: int = Field(default=15, ge=1, le=60)
    refresh_token_days: int = Field(default=7, ge=1, le=30)
    frontend_origins: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:8080",
            "http://localhost:5173",
            "https://harvest-flow-iv4g9acqt-jyoti-s-team.vercel.app",
            "https://harvest-flow-ai.vercel.app",
        ]
    )
    cookie_secure: bool | None = None
    cookie_samesite: str | None = None

    @field_validator("database_url")
    @classmethod
    def validate_database_url(cls, value: SecretStr | None) -> SecretStr | None:
        """Accept only the psycopg 3 PostgreSQL URL used by the application."""
        if value is None:
            return None

        raw_url = value.get_secret_value().strip()
        if not raw_url:
            raise ValueError("DATABASE_URL must not be empty when provided")
        try:
            parsed = make_url(raw_url)
        except Exception as exc:
            raise ValueError("DATABASE_URL must be a valid SQLAlchemy URL") from exc
        if parsed.drivername != "postgresql+psycopg":
            raise ValueError("DATABASE_URL must use the postgresql+psycopg driver")
        return SecretStr(raw_url)

    @field_validator("jwt_secret_key")
    @classmethod
    def validate_jwt_secret(cls, value: SecretStr | None) -> SecretStr | None:
        """Reject short signing secrets without including their value in errors."""
        if value is None:
            return None
        secret = value.get_secret_value()
        if len(secret.encode("utf-8")) < 32:
            raise ValueError("JWT_SECRET_KEY must contain at least 32 bytes")
        return value

    @field_validator("frontend_origins")
    @classmethod
    def validate_frontend_origins(cls, values: list[str]) -> list[str]:
        """Normalize explicit browser origins and reject wildcard CORS."""
        origins = [origin.strip().rstrip("/") for origin in values if origin.strip()]
        if not origins or "*" in origins:
            raise ValueError("FRONTEND_ORIGINS must contain explicit browser origins")
        return list(dict.fromkeys(origins))

    @field_validator("cookie_samesite")
    @classmethod
    def validate_cookie_samesite(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if normalized not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be Lax, Strict, or None")
        return normalized

    @model_validator(mode="after")
    def validate_cookie_policy(self) -> "Settings":
        """Require secure cross-site cookie settings for the deployed origins."""
        secure = self.effective_cookie_secure
        same_site = self.effective_cookie_samesite
        if same_site == "none" and not secure:
            raise ValueError("SameSite=None cookies require Secure")
        if self.environment.lower() == "production" and (not secure or same_site != "none"):
            raise ValueError("Production cookies require Secure and SameSite=None")
        return self

    @property
    def effective_cookie_secure(self) -> bool:
        """Default to HTTP-compatible cookies locally and Secure in production."""
        if self.cookie_secure is not None:
            return self.cookie_secure
        return self.environment.lower() == "production"

    @property
    def effective_cookie_samesite(self) -> str:
        """Use Lax for same-origin local development and None for hosted origins."""
        if self.cookie_samesite is not None:
            return self.cookie_samesite.lower()
        return "none" if self.environment.lower() == "production" else "lax"

    def require_database_url(self) -> str:
        """Return the configured URL without allowing it into repr/log output."""
        if self.database_url is None:
            raise RuntimeError(
                "Database access is not configured. Set DATABASE_URL in the backend environment."
            )
        return self.database_url.get_secret_value()

    def require_jwt_secret(self) -> str:
        """Return the signing key only to token code; SecretStr redacts its repr."""
        if self.jwt_secret_key is None:
            raise RuntimeError("Authentication is not configured. Set JWT_SECRET_KEY in the backend environment.")
        return self.jwt_secret_key.get_secret_value()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Load settings once per process."""
    return Settings()
