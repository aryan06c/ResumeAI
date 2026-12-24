"""Centralized application settings loaded from environment variables."""
from __future__ import annotations

import logging
import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger("resumeai.config")

BACKEND_DIR = Path(__file__).resolve().parents[2]


def normalize_postgres_url(url: str) -> str:
    """Ensure Neon/PostgreSQL URLs use the psycopg 3 SQLAlchemy dialect."""
    cleaned = url.strip()
    if not cleaned:
        return ""
    if cleaned.startswith("postgres://"):
        cleaned = "postgresql+psycopg://" + cleaned[len("postgres://") :]
    elif cleaned.startswith("postgresql://"):
        cleaned = "postgresql+psycopg://" + cleaned[len("postgresql://") :]
    return cleaned


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(str(BACKEND_DIR / ".env"), str(BACKEND_DIR.parent / ".env"), str(BACKEND_DIR.parent / ".env.local")),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    APP_NAME: str = "ResumeAI"
    APP_ENV: str = "development"
    DEBUG: bool = True
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    # Database (Neon Serverless PostgreSQL recommended)
    DATABASE_URL: str = ""
    DATABASE_URL_UNPOOLED: str = ""
    ALLOW_SQLITE_FALLBACK: bool = True

    # Security
    JWT_SECRET_KEY: str = ""
    JWT_REFRESH_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # Modular AI Provider
    AI_PROVIDER: str = "gemini"
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.0-flash"

    # Storage
    MAX_UPLOAD_SIZE_MB: int = 10
    UPLOAD_DIR: str = "uploads"
    GENERATED_DIR: str = "generated"

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def effective_database_url(self) -> str:
        raw = normalize_postgres_url(self.DATABASE_URL)
        if raw:
            return raw
        if self.APP_ENV.lower() != "production" and self.ALLOW_SQLITE_FALLBACK:
            fallback_path = BACKEND_DIR / "resumeai_dev.db"
            return f"sqlite:///{fallback_path.as_posix()}"
        raise RuntimeError(
            "DATABASE_URL is not configured. Set DATABASE_URL in backend/.env to your Neon PostgreSQL connection string."
        )

    @property
    def migration_database_url(self) -> str:
        unpooled = normalize_postgres_url(self.DATABASE_URL_UNPOOLED)
        if unpooled:
            return unpooled
        return self.effective_database_url

    @property
    def database_backend_kind(self) -> str:
        url = self.effective_database_url
        if url.startswith("postgresql"):
            return "neon-postgresql" if "neon.tech" in url else "postgresql"
        if url.startswith("sqlite"):
            return "sqlite-fallback"
        return "other"

    @property
    def upload_path(self) -> Path:
        p = Path(self.UPLOAD_DIR)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def generated_path(self) -> Path:
        p = Path(self.GENERATED_DIR)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        p.mkdir(parents=True, exist_ok=True)
        return p

    @property
    def ai_configured(self) -> bool:
        key = self.GEMINI_API_KEY.strip()
        return bool(key) and key.lower() not in {"your_api_key", "your_gemini_api_key_here"}

    def get_jwt_secret(self) -> str:
        if self.JWT_SECRET_KEY and "REPLACE_WITH" not in self.JWT_SECRET_KEY:
            return self.JWT_SECRET_KEY
        if self.APP_ENV.lower() == "production":
            raise RuntimeError("JWT_SECRET_KEY must be set in production.")
        if not hasattr(self, "_ephemeral_jwt_secret"):
            object.__setattr__(self, "_ephemeral_jwt_secret", secrets.token_urlsafe(48))
            logger.warning("JWT_SECRET_KEY not configured; using ephemeral dev secret (tokens reset on restart).")
        return getattr(self, "_ephemeral_jwt_secret")

    def get_jwt_refresh_secret(self) -> str:
        if self.JWT_REFRESH_SECRET_KEY and "REPLACE_WITH" not in self.JWT_REFRESH_SECRET_KEY:
            return self.JWT_REFRESH_SECRET_KEY
        if self.APP_ENV.lower() == "production":
            raise RuntimeError("JWT_REFRESH_SECRET_KEY must be set in production.")
        if not hasattr(self, "_ephemeral_refresh_secret"):
            object.__setattr__(self, "_ephemeral_refresh_secret", secrets.token_urlsafe(48))
        return getattr(self, "_ephemeral_refresh_secret")


@lru_cache
def get_settings() -> Settings:
    return Settings()
