"""Dashboard statistics and recent user activity routes."""
from __future__ import annotations

from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import (
    GeneratedResume,
    JobApplication,
    JobDescription,
    Resume,
    ResumeAnalysis,
    User,
)
from app.schemas.schemas import DashboardStatsResponse

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardStatsResponse:
    settings = get_settings()
    uid = current_user.id

    total_resumes = db.query(func.count(Resume.id)).filter(Resume.user_id == uid).scalar() or 0
    total_gen = db.query(func.count(GeneratedResume.id)).filter(GeneratedResume.user_id == uid).scalar() or 0
    total_jds = db.query(func.count(JobDescription.id)).filter(JobDescription.user_id == uid).scalar() or 0
    total_analyses = db.query(func.count(ResumeAnalysis.id)).filter(ResumeAnalysis.user_id == uid).scalar() or 0
    total_apps = db.query(func.count(JobApplication.id)).filter(JobApplication.user_id == uid).scalar() or 0
    avg_score = db.query(func.avg(ResumeAnalysis.match_score)).filter(ResumeAnalysis.user_id == uid).scalar() or 0.0

    activities: List[Dict[str, Any]] = []

    for r in db.query(Resume).filter(Resume.user_id == uid).order_by(Resume.uploaded_at.desc()).limit(4).all():
        activities.append(
            {
                "type": "resume",
                "title": f"Uploaded {r.filename}",
                "timestamp": r.uploaded_at.isoformat(),
                "id": r.id,
            }
        )
    for j in db.query(JobDescription).filter(JobDescription.user_id == uid).order_by(JobDescription.created_at.desc()).limit(4).all():
        label = f"{j.job_title}" + (f" at {j.company_name}" if j.company_name else "")
        activities.append(
            {
                "type": "job",
                "title": f"Analyzed JD: {label}",
                "timestamp": j.created_at.isoformat(),
                "id": j.id,
            }
        )
    for g in db.query(GeneratedResume).filter(GeneratedResume.user_id == uid).order_by(GeneratedResume.created_at.desc()).limit(4).all():
        activities.append(
            {
                "type": "generated",
                "title": f"Generated {g.title}",
                "timestamp": g.created_at.isoformat(),
                "id": g.id,
            }
        )
    for a in db.query(ResumeAnalysis).filter(ResumeAnalysis.user_id == uid).order_by(ResumeAnalysis.created_at.desc()).limit(4).all():
        activities.append(
            {
                "type": "analysis",
                "title": f"Match analysis scored {round(a.match_score, 1)}%",
                "timestamp": a.created_at.isoformat(),
                "id": a.id,
            }
        )

    activities.sort(key=lambda x: x["timestamp"], reverse=True)

    return DashboardStatsResponse(
        total_resumes=int(total_resumes),
        total_generated_resumes=int(total_gen),
        total_jds=int(total_jds),
        total_analyses=int(total_analyses),
        total_applications=int(total_apps),
        average_match_score=round(float(avg_score), 1),
        recent_activities=activities[:10],
        ai_configured=settings.ai_configured,
        ai_provider=settings.AI_PROVIDER if settings.ai_configured else "deterministic-local",
        database_backend=settings.database_backend_kind,
    )
