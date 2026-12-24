"""Initial ResumeAI schema (users, resumes, job_descriptions, resume_analyses, generated_resumes, job_applications).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-24
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

JSONType = sa.JSON().with_variant(JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "resumes",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("stored_filename", sa.String(length=255), nullable=True),
        sa.Column("file_type", sa.String(length=20), nullable=False, server_default="text"),
        sa.Column("original_text", sa.Text(), nullable=False),
        sa.Column("structured_resume_data", JSONType, nullable=False),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_resumes_id", "resumes", ["id"])
    op.create_index("ix_resumes_user_id", "resumes", ["user_id"])
    op.create_index("ix_resumes_user_uploaded", "resumes", ["user_id", "uploaded_at"])

    op.create_table(
        "job_descriptions",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("company_name", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("job_title", sa.String(length=200), nullable=False),
        sa.Column("job_location", sa.String(length=200), nullable=False, server_default=""),
        sa.Column("source_filename", sa.String(length=255), nullable=True),
        sa.Column("jd_text", sa.Text(), nullable=False),
        sa.Column("extracted_requirements", JSONType, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_job_descriptions_id", "job_descriptions", ["id"])
    op.create_index("ix_job_descriptions_user_id", "job_descriptions", ["user_id"])
    op.create_index("ix_jd_user_created", "job_descriptions", ["user_id", "created_at"])

    op.create_table(
        "resume_analyses",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("resume_id", sa.Integer(), sa.ForeignKey("resumes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("jd_id", sa.Integer(), sa.ForeignKey("job_descriptions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("matching_skills", JSONType, nullable=False),
        sa.Column("related_skills", JSONType, nullable=False),
        sa.Column("missing_skills", JSONType, nullable=False),
        sa.Column("match_score", sa.Float(), nullable=False, server_default="0"),
        sa.Column("score_breakdown", JSONType, nullable=False),
        sa.Column("analysis_report", JSONType, nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_resume_analyses_id", "resume_analyses", ["id"])
    op.create_index("ix_resume_analyses_user_id", "resume_analyses", ["user_id"])
    op.create_index("ix_resume_analyses_resume_id", "resume_analyses", ["resume_id"])
    op.create_index("ix_resume_analyses_jd_id", "resume_analyses", ["jd_id"])
    op.create_index("ix_analyses_user_created", "resume_analyses", ["user_id", "created_at"])

    op.create_table(
        "generated_resumes",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("resume_id", sa.Integer(), sa.ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True),
        sa.Column("jd_id", sa.Integer(), sa.ForeignKey("job_descriptions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("title", sa.String(length=255), nullable=False, server_default="Tailored Resume"),
        sa.Column("generated_content", JSONType, nullable=False),
        sa.Column("template_name", sa.String(length=64), nullable=False, server_default="modern"),
        sa.Column("version_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_generated_resumes_id", "generated_resumes", ["id"])
    op.create_index("ix_generated_resumes_user_id", "generated_resumes", ["user_id"])
    op.create_index("ix_generated_resumes_resume_id", "generated_resumes", ["resume_id"])
    op.create_index("ix_generated_resumes_jd_id", "generated_resumes", ["jd_id"])
    op.create_index("ix_gen_resumes_user_created", "generated_resumes", ["user_id", "created_at"])

    op.create_table(
        "job_applications",
        sa.Column("id", sa.Integer(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("company_name", sa.String(length=200), nullable=False),
        sa.Column("job_title", sa.String(length=200), nullable=False),
        sa.Column("job_url", sa.String(length=500), nullable=True),
        sa.Column("application_date", sa.String(length=32), nullable=False, server_default=""),
        sa.Column("status", sa.String(length=40), nullable=False, server_default="Saved"),
        sa.Column("notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_job_applications_id", "job_applications", ["id"])
    op.create_index("ix_job_applications_user_id", "job_applications", ["user_id"])
    op.create_index("ix_apps_user_status", "job_applications", ["user_id", "status"])


def downgrade() -> None:
    op.drop_table("job_applications")
    op.drop_table("generated_resumes")
    op.drop_table("resume_analyses")
    op.drop_table("job_descriptions")
    op.drop_table("resumes")
    op.drop_table("users")
