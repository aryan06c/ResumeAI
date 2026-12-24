"""Generated tailored resume routes, versioned history, and PDF/DOCX exports."""
from __future__ import annotations

import re
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.ai.ai_service import analyze_resume_against_jd, generate_tailored_resume
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import GeneratedResume, JobDescription, Resume, User
from app.schemas.schemas import (
    GenerateResumeRequest,
    GeneratedResumeResponse,
    GeneratedResumeUpdateRequest,
)
from app.services.resume_exporter import generate_docx_bytes, generate_pdf_bytes

router = APIRouter(tags=["Generated Resumes & History"])


def _safe_filename(title: str, ext: str) -> str:
    slug = re.sub(r"[^A-Za-z0-9_-]+", "_", title).strip("_")[:60] or "ResumeAI_Tailored"
    return f"{slug}.{ext}"


@router.post("/resume/generate", response_model=GeneratedResumeResponse, status_code=status.HTTP_201_CREATED)
def generate_resume(
    payload: GenerateResumeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GeneratedResumeResponse:
    resume = (
        db.query(Resume)
        .filter(Resume.id == payload.resume_id, Resume.user_id == current_user.id)
        .first()
    )
    if not resume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Source resume not found.")

    jd = (
        db.query(JobDescription)
        .filter(JobDescription.id == payload.jd_id, JobDescription.user_id == current_user.id)
        .first()
    )
    if not jd:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")

    analysis = analyze_resume_against_jd(
        resume_data=resume.structured_resume_data or {},
        resume_text=resume.original_text or "",
        jd_data=jd.extracted_requirements or {},
        jd_text=jd.jd_text or "",
    )
    tailored_content, _meta = generate_tailored_resume(
        resume_data=resume.structured_resume_data or {},
        resume_text=resume.original_text or "",
        jd_data=jd.extracted_requirements or {},
        jd_text=jd.jd_text or "",
        analysis=analysis,
        confirmed_additional_info=payload.confirmed_additional_info,
    )

    # Preserve previous versions; increment version_number for this (resume, jd) pair
    max_ver = (
        db.query(func.max(GeneratedResume.version_number))
        .filter(
            GeneratedResume.user_id == current_user.id,
            GeneratedResume.resume_id == resume.id,
            GeneratedResume.jd_id == jd.id,
        )
        .scalar()
    )
    next_version = (max_ver or 0) + 1

    title = payload.title or f"{jd.job_title}" + (f" - {jd.company_name}" if jd.company_name else "")
    record = GeneratedResume(
        user_id=current_user.id,
        resume_id=resume.id,
        jd_id=jd.id,
        title=f"{title} (v{next_version})" if next_version > 1 and not payload.title else title,
        generated_content=tailored_content,
        template_name=payload.template_name,
        version_number=next_version,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return GeneratedResumeResponse.model_validate(record)


@router.get("/resume/{gen_id}", response_model=GeneratedResumeResponse)
def get_generated_resume(
    gen_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GeneratedResumeResponse:
    row = (
        db.query(GeneratedResume)
        .filter(GeneratedResume.id == gen_id, GeneratedResume.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generated resume not found.")
    return GeneratedResumeResponse.model_validate(row)


@router.put("/resume/{gen_id}", response_model=GeneratedResumeResponse)
def update_generated_resume(
    gen_id: int,
    payload: GeneratedResumeUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GeneratedResumeResponse:
    row = (
        db.query(GeneratedResume)
        .filter(GeneratedResume.id == gen_id, GeneratedResume.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generated resume not found.")
    if payload.title is not None:
        row.title = payload.title.strip()[:255] or row.title
    if payload.template_name is not None:
        row.template_name = payload.template_name
    row.generated_content = payload.generated_content
    db.commit()
    db.refresh(row)
    return GeneratedResumeResponse.model_validate(row)


@router.get("/resume/{gen_id}/export/pdf")
def export_resume_pdf(
    gen_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    row = (
        db.query(GeneratedResume)
        .filter(GeneratedResume.id == gen_id, GeneratedResume.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generated resume not found.")
    pdf_bytes = generate_pdf_bytes(row.generated_content or {}, row.template_name or "modern")
    filename = _safe_filename(row.title, "pdf")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/resume/{gen_id}/export/docx")
def export_resume_docx(
    gen_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    row = (
        db.query(GeneratedResume)
        .filter(GeneratedResume.id == gen_id, GeneratedResume.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generated resume not found.")
    docx_bytes = generate_docx_bytes(row.generated_content or {}, row.template_name or "modern")
    filename = _safe_filename(row.title, "docx")
    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/history", response_model=List[GeneratedResumeResponse])
def list_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[GeneratedResumeResponse]:
    rows = (
        db.query(GeneratedResume)
        .filter(GeneratedResume.user_id == current_user.id)
        .order_by(GeneratedResume.created_at.desc())
        .all()
    )
    return [GeneratedResumeResponse.model_validate(r) for r in rows]


@router.delete("/history/{gen_id}")
def delete_history_item(
    gen_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = (
        db.query(GeneratedResume)
        .filter(GeneratedResume.id == gen_id, GeneratedResume.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Generated resume not found.")
    db.delete(row)
    db.commit()
    return {"message": "Generated resume deleted.", "id": gen_id}
