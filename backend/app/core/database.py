"""SQLAlchemy database engine, session management, and Neon PostgreSQL configuration."""
from __future__ import annotations

import logging
from typing import Any, Dict, Generator

from sqlalchemy import create_engine, event, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import QueuePool

from app.core.config import get_settings

logger = logging.getLogger("resumeai.database")


class Base(DeclarativeBase):
    """Shared declarative base for all SQLAlchemy ORM models."""


def _build_engine(database_url: str) -> Engine:
    is_sqlite = database_url.startswith("sqlite")
    if is_sqlite:
        logger.warning(
            "DATABASE_URL is not configured. Using local SQLite fallback for development. "
            "Configure Neon PostgreSQL DATABASE_URL in backend/.env for production."
        )
        engine = create_engine(
            database_url,
            connect_args={"check_same_thread": False},
            future=True,
        )

        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection: Any, _connection_record: Any) -> None:
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

        return engine

    # Neon Serverless PostgreSQL tuned pooling + SSL configuration
    connect_args: Dict[str, Any] = {}
    if "sslmode=" not in database_url:
        connect_args["sslmode"] = "require"

    return create_engine(
        database_url,
        poolclass=QueuePool,
        pool_size=5,
        max_overflow=10,
        pool_pre_ping=True,
        pool_recycle=300,
        connect_args=connect_args,
        future=True,
    )


_settings = get_settings()
engine: Engine = _build_engine(_settings.effective_database_url)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine, future=True)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency providing a scoped SQLAlchemy session with safe rollback."""
    db = SessionLocal()
    try:
        yield db
    except SQLAlchemyError as exc:
        db.rollback()
        logger.error("Database session error: %s", type(exc).__name__)
        raise
    finally:
        db.close()


def init_db() -> None:
    """Create tables if they do not exist (for isolated local SQLite tests only; use Alembic for Neon)."""
    from app.models import models  # noqa: F401

    Base.metadata.create_all(bind=engine)


def check_database_health() -> Dict[str, Any]:
    """Check live database connectivity without exposing credentials."""
    settings = get_settings()
    try:
        with engine.connect() as conn:
            select_one = conn.execute(text("SELECT 1")).scalar()
            version_row = None
            db_name = None
            if settings.database_backend_kind != "sqlite-fallback":
                version_row = conn.execute(text("SELECT version()")).scalar()
                db_name = conn.execute(text("SELECT current_database()")).scalar()
            else:
                version_row = f"SQLite {conn.execute(text('SELECT sqlite_version()')).scalar()}"
                db_name = "resumeai_dev.db (local fallback)"
        return {
            "status": "connected",
            "backend": settings.database_backend_kind,
            "database": db_name,
            "select_1": select_one,
            "version": str(version_row)[:200] if version_row else None,
        }
    except Exception as exc:
        logger.error("Database health check failed: %s", type(exc).__name__)
        return {
            "status": "error",
            "backend": settings.database_backend_kind,
            "error": type(exc).__name__,
        }
