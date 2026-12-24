"""FastAPI application entrypoint for ResumeAI."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import analysis, applications, auth, dashboard, generated, jobs, resumes
from app.core.config import get_settings
from app.core.database import check_database_health, init_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
logger = logging.getLogger("resumeai.main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    logger.info("Starting %s (%s) [db=%s, ai_configured=%s]", settings.APP_NAME, settings.APP_ENV, settings.database_backend_kind, settings.ai_configured)
    try:
        init_db()
    except Exception as exc:
        logger.warning("Database initialization skipped/failed at startup: %s", type(exc).__name__)
    yield


settings = get_settings()

app = FastAPI(
    title="ResumeAI API",
    description="AI-Powered Resume Tailoring Platform — FastAPI + SQLAlchemy + Neon PostgreSQL",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root() -> dict:
    return {"service": "ResumeAI API", "version": "1.0.0", "docs": "/docs"}


@app.get("/api/health")
def health_check() -> dict:
    db_status = check_database_health()
    return {
        "status": "ok" if db_status.get("status") == "connected" else "degraded",
        "app": settings.APP_NAME,
        "database": db_status,
        "ai": {
            "provider": settings.AI_PROVIDER,
            "configured": settings.ai_configured,
            "mode": "gemini-ai" if settings.ai_configured else "deterministic-local",
        },
    }


app.include_router(auth.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")
app.include_router(resumes.router, prefix="/api")
app.include_router(jobs.router, prefix="/api")
app.include_router(analysis.router, prefix="/api")
app.include_router(generated.router, prefix="/api")
app.include_router(applications.router, prefix="/api")
