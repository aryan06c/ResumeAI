"""Resume-to-JD comparison and ATS-style match score analysis routes."""
from __future__ import annotations

from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.ai.ai_service import analyze_resume_against_jd
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import JobDescription, Resume, ResumeAnalysis, User
from app.schemas.schemas import AnalysisCompareRequest, ResumeAnalysisResponse

router = APIRouter(prefix="/analysis", tags=["Resume Analysis"])


@router.post("/compare", response_model=ResumeAnalysisResponse, status_code=status.HTTP_201_CREATED)
def compare_resume_and_jd(
    payload: AnalysisCompareRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeAnalysisResponse:
    resume = (
        db.query(Resume)
        .filter(Resume.id == payload.resume_id, Resume.user_id == current_user.id)
        .first()
    )
    if not resume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")

    jd = (
        db.query(JobDescription)
        .filter(JobDescription.id == payload.jd_id, JobDescription.user_id == current_user.id)
        .first()
    )
    if not jd:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")

    result = analyze_resume_against_jd(
        resume_data=resume.structured_resume_data or {},
        resume_text=resume.original_text or "",
        jd_data=jd.extracted_requirements or {},
        jd_text=jd.jd_text or "",
    )

    record = ResumeAnalysis(
        user_id=current_user.id,
        resume_id=resume.id,
        jd_id=jd.id,
        matching_skills=result["matching_skills"],
        related_skills=result["related_skills"],
        missing_skills=result["missing_skills"],
        match_score=result["match_score"],
        score_breakdown=result["score_breakdown"],
        analysis_report=result["analysis_report"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return ResumeAnalysisResponse.model_validate(record)


@router.get("", response_model=List[ResumeAnalysisResponse])
def list_analyses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ResumeAnalysisResponse]:
    rows = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == current_user.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .all()
    )
    return [ResumeAnalysisResponse.model_validate(r) for r in rows]


@router.get("/{analysis_id}", response_model=ResumeAnalysisResponse)
def get_analysis(
    analysis_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeAnalysisResponse:
    row = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.id == analysis_id, ResumeAnalysis.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Analysis not found.")
    return ResumeAnalysisResponse.model_validate(row)
