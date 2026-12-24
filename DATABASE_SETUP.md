# Database Setup Guide — Neon Serverless PostgreSQL

## Configured Target Neon Project
- **Project Name:** ResumeAI
- **Organization ID:** `org-falling-wind-53155703`
- **Project ID:** `winter-poetry-35493018`
- **Branch:** `production`
- **Region:** AWS Asia Pacific 1 (Singapore / `ap-southeast-1`)
- **Service:** PostgreSQL
- **SQLAlchemy Driver:** `psycopg` 3 (`psycopg[binary]`)

## Database Schema (6 Tables)

1. **`users`** — `id`, `name`, `email` (unique, indexed), `password_hash`, `created_at`, `updated_at`
2. **`resumes`** — `id`, `user_id` (FK cascade), `filename`, `stored_filename`, `file_type`, `original_text`, `structured_resume_data` (JSONB), `uploaded_at`, `updated_at`
3. **`job_descriptions`** — `id`, `user_id` (FK cascade), `company_name`, `job_title`, `job_location`, `source_filename`, `jd_text`, `extracted_requirements` (JSONB), `created_at`
4. **`resume_analyses`** — `id`, `user_id` (FK cascade), `resume_id` (FK cascade), `jd_id` (FK cascade), `matching_skills` (JSONB), `related_skills` (JSONB), `missing_skills` (JSONB), `match_score`, `score_breakdown` (JSONB), `analysis_report` (JSONB), `created_at`
5. **`generated_resumes`** — `id`, `user_id` (FK cascade), `resume_id` (FK set null), `jd_id` (FK set null), `title`, `generated_content` (JSONB), `template_name`, `version_number`, `created_at`, `updated_at`
6. **`job_applications`** — `id`, `user_id` (FK cascade), `company_name`, `job_title`, `job_url`, `application_date`, `status`, `notes`, `created_at`, `updated_at`

## Connecting Your Neon Database

1. Copy `.env.example` to `backend/.env`.
2. In the [Neon Console](https://console.neon.tech), open your **ResumeAI** project (`production` branch) and copy:
   - **Pooled connection string** → set as `DATABASE_URL` (replace prefix `postgresql://` with `postgresql+psycopg://` if needed; the app also normalizes it automatically).
   - **Direct (unpooled) connection string** → set as `DATABASE_URL_UNPOOLED` for Alembic migrations.
3. Ensure `?sslmode=require` is present (also enforced by `backend/app/core/database.py`).
4. Run migrations:

```powershell
cd C:\Users\admin\Desktop\ResumeAI\backend
.\.venv\Scripts\python.exe -m alembic upgrade head
```

5. Verify live connectivity:

```powershell
.\.venv\Scripts\python.exe -c "from app.core.database import check_database_health; print(check_database_health())"
```

## Optional: Using Neon CLI

If you later install Neon CLI globally (`npm install -g neon@latest`), authenticate with `neon login` and run:

```powershell
neon init -y --org-id org-falling-wind-53155703 --project-id winter-poetry-35493018 --branch production --services postgres
neon deploy
```

> **Security:** Never commit `.env`, `backend/.env`, or `.env.local`, and never paste passwords or full connection strings into logs or documentation.
