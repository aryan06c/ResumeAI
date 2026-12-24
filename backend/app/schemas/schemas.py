"""Pydantic v2 request and response schemas for ResumeAI API."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field


# --- Auth ---
class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse


# --- Resumes ---
class ResumeUpdateRequest(BaseModel):
    filename: Optional[str] = Field(None, max_length=255)
    structured_resume_data: Dict[str, Any]


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    filename: str
    file_type: str
    original_text: str
    structured_resume_data: Dict[str, Any]
    uploaded_at: datetime
    updated_at: datetime


# --- Job Descriptions ---
class JobAnalyzeRequest(BaseModel):
    company_name: str = Field("", max_length=200)
    job_title: str = Field(..., min_length=2, max_length=200)
    job_location: str = Field("", max_length=200)
    jd_text: str = Field(..., min_length=20, max_length=50000)


class JobDescriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    company_name: str
    job_title: str
    job_location: str
    source_filename: Optional[str] = None
    jd_text: str
    extracted_requirements: Dict[str, Any]
    created_at: datetime


# --- Analyses ---
class AnalysisCompareRequest(BaseModel):
    resume_id: int
    jd_id: int


class ResumeAnalysisResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    resume_id: int
    jd_id: int
    matching_skills: List[str]
    related_skills: List[Dict[str, Any]]
    missing_skills: List[str]
    match_score: float
    score_breakdown: Dict[str, Any]
    analysis_report: Dict[str, Any]
    created_at: datetime


# --- Generated Resumes ---
class GenerateResumeRequest(BaseModel):
    resume_id: int
    jd_id: int
    template_name: str = Field("modern", pattern="^(modern|minimal|corporate|technical)$")
    title: Optional[str] = Field(None, max_length=255)
    confirmed_additional_info: Optional[List[str]] = None


class GeneratedResumeUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, max_length=255)
    template_name: Optional[str] = Field(None, pattern="^(modern|minimal|corporate|technical)$")
    generated_content: Dict[str, Any]


class GeneratedResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    resume_id: Optional[int]
    jd_id: Optional[int]
    title: str
    generated_content: Dict[str, Any]
    template_name: str
    version_number: int
    created_at: datetime
    updated_at: datetime


# --- Applications ---
class ApplicationCreateRequest(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=200)
    job_title: str = Field(..., min_length=1, max_length=200)
    job_url: Optional[str] = Field(None, max_length=500)
    application_date: str = Field("", max_length=32)
    status: str = Field("Saved", pattern="^(Saved|Applied|Interview|Offer|Rejected|Withdrawn)$")
    notes: str = Field("", max_length=5000)


class ApplicationUpdateRequest(BaseModel):
    company_name: Optional[str] = Field(None, min_length=1, max_length=200)
    job_title: Optional[str] = Field(None, min_length=1, max_length=200)
    job_url: Optional[str] = Field(None, max_length=500)
    application_date: Optional[str] = Field(None, max_length=32)
    status: Optional[str] = Field(None, pattern="^(Saved|Applied|Interview|Offer|Rejected|Withdrawn)$")
    notes: Optional[str] = Field(None, max_length=5000)


class ApplicationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    company_name: str
    job_title: str
    job_url: Optional[str]
    application_date: str
    status: str
    notes: str
    created_at: datetime
    updated_at: datetime


# --- Dashboard ---
class DashboardStatsResponse(BaseModel):
    total_resumes: int
    total_generated_resumes: int
    total_jds: int
    total_analyses: int
    total_applications: int
    average_match_score: float
    recent_activities: List[Dict[str, Any]]
    ai_configured: bool
    ai_provider: str
    database_backend: str
