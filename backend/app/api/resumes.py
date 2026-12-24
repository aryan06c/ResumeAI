"""Resume upload, parsing, listing, editing, and deletion routes."""
from __future__ import annotations

import uuid
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.models import Resume, User
from app.schemas.schemas import ResumeResponse, ResumeUpdateRequest
from app.services.document_parser import extract_text_from_file, parse_resume_text

router = APIRouter(prefix="/resumes", tags=["Resumes"])

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".txt"}


@router.post("/upload", response_model=ResumeResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    settings = get_settings()
    orig_name = Path(file.filename or "resume.pdf").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Please upload a PDF, DOCX, or TXT file.",
        )

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    stored_name = f"{current_user.id}_{uuid.uuid4().hex}{ext}"
    dest = settings.upload_path / stored_name
    dest.write_bytes(raw_bytes)

    try:
        extracted_text = extract_text_from_file(dest, ext)
    except Exception as exc:
        if dest.exists():
            dest.unlink()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Could not extract text from uploaded file: {type(exc).__name__}",
        )

    if not extracted_text.strip():
        if dest.exists():
            dest.unlink()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No readable text was found in this document. Scanned image PDFs require OCR.",
        )

    structured = parse_resume_text(extracted_text, filename=orig_name)
    record = Resume(
        user_id=current_user.id,
        filename=orig_name,
        stored_filename=stored_name,
        file_type=ext.lstrip("."),
        original_text=extracted_text,
        structured_resume_data=structured,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return ResumeResponse.model_validate(record)


@router.get("", response_model=List[ResumeResponse])
def list_resumes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ResumeResponse]:
    rows = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.uploaded_at.desc())
        .all()
    )
    return [ResumeResponse.model_validate(r) for r in rows]


@router.get("/{resume_id}", response_model=ResumeResponse)
def get_resume(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    row = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    return ResumeResponse.model_validate(row)


@router.put("/{resume_id}", response_model=ResumeResponse)
def update_resume(
    resume_id: int,
    payload: ResumeUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ResumeResponse:
    row = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    if payload.filename is not None:
        row.filename = payload.filename.strip()[:255] or row.filename
    row.structured_resume_data = payload.structured_resume_data
    db.commit()
    db.refresh(row)
    return ResumeResponse.model_validate(row)


@router.delete("/{resume_id}")
def delete_resume(
    resume_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    row = db.query(Resume).filter(Resume.id == resume_id, Resume.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    if row.stored_filename:
        fp = get_settings().upload_path / row.stored_filename
        if fp.exists():
            try:
                fp.unlink()
            except OSError:
                pass
    db.delete(row)
    db.commit()
    return {"message": "Resume deleted successfully.", "id": resume_id}
