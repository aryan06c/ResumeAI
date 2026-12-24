"""Job description input, document upload, extraction, and listing routes."""
from __future__ import annotations

import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import JobDescription, User
from app.schemas.schemas import JobAnalyzeRequest, JobDescriptionResponse
from app.services.document_parser import extract_jd_requirements, extract_text_from_file

router = APIRouter(prefix="/jobs", tags=["Job Descriptions"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


@router.post("/analyze", response_model=JobDescriptionResponse, status_code=status.HTTP_201_CREATED)
def analyze_job_description(
    payload: JobAnalyzeRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobDescriptionResponse:
    extracted = extract_jd_requirements(
        payload.jd_text, job_title=payload.job_title.strip(), company_name=payload.company_name.strip()
    )
    record = JobDescription(
        user_id=current_user.id,
        company_name=payload.company_name.strip(),
        job_title=payload.job_title.strip(),
        job_location=payload.job_location.strip(),
        jd_text=payload.jd_text.strip(),
        extracted_requirements=extracted,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return JobDescriptionResponse.model_validate(record)


@router.post("/upload", response_model=JobDescriptionResponse, status_code=status.HTTP_201_CREATED)
async def upload_job_description(
    file: UploadFile = File(...),
    job_title: str = Form(...),
    company_name: str = Form(""),
    job_location: str = Form(""),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobDescriptionResponse:
    settings = get_settings()
    orig_name = Path(file.filename or "jd.pdf").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Upload PDF, DOCX, or TXT.",
        )

    raw_bytes = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if not raw_bytes or len(raw_bytes) > max_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid file size.")

    tmp_path = settings.upload_path / f"jd_{current_user.id}_{uuid.uuid4().hex}{ext}"
    tmp_path.write_bytes(raw_bytes)
    try:
        jd_text = extract_text_from_file(tmp_path, ext)
    finally:
        if tmp_path.exists():
            tmp_path.unlink()

    if len(jd_text.strip()) < 20:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Could not extract sufficient job description text from file.",
        )

    extracted = extract_jd_requirements(jd_text, job_title=job_title.strip(), company_name=company_name.strip())
    record = JobDescription(
        user_id=current_user.id,
        company_name=company_name.strip(),
        job_title=job_title.strip(),
        job_location=job_location.strip(),
        source_filename=orig_name,
        jd_text=jd_text.strip(),
        extracted_requirements=extracted,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return JobDescriptionResponse.model_validate(record)


@router.get("", response_model=List[JobDescriptionResponse])
def list_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[JobDescriptionResponse]:
    rows = (
        db.query(JobDescription)
        .filter(JobDescription.user_id == current_user.id)
        .order_by(JobDescription.created_at.desc())
        .all()
    )
    return [JobDescriptionResponse.model_validate(r) for r in rows]


@router.get("/{jd_id}", response_model=JobDescriptionResponse)
def get_job(
    jd_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JobDescriptionResponse:
    row = (
        db.query(JobDescription)
        .filter(JobDescription.id == jd_id, JobDescription.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")
    return JobDescriptionResponse.model_validate(row)


@router.delete("/{jd_id}")
def delete_job(
    jd_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = (
        db.query(JobDescription)
        .filter(JobDescription.id == jd_id, JobDescription.user_id == current_user.id)
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")
    db.delete(row)
    db.commit()
    return {"message": "Job description deleted.", "id": jd_id}
