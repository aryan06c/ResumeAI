"""Comprehensive end-to-end API tests for ResumeAI backend."""
from __future__ import annotations

import io
import os
import sys
from pathlib import Path

import docx
import pytest
from fastapi.testclient import TestClient
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Use isolated temporary SQLite DB for automated tests
TEST_DB_PATH = BACKEND_DIR / "tests" / "test_resumeai.db"
if TEST_DB_PATH.exists():
    TEST_DB_PATH.unlink()

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB_PATH.as_posix()}"
os.environ["APP_ENV"] = "development"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-automated-suite-only-123456"
os.environ["JWT_REFRESH_SECRET_KEY"] = "test-refresh-key-for-automated-suite-only-654321"
os.environ["GEMINI_API_KEY"] = ""

from app.core.config import get_settings  # noqa: E402

get_settings.cache_clear()

from app.core.database import init_db  # noqa: E402
from app.main import app  # noqa: E402

init_db()
client = TestClient(app)


def _make_sample_pdf_bytes() -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    lines = [
        "Jordan Rivera",
        "jordan.rivera@example.com | +1 555-234-5678 | Singapore",
        "github.com/jordanrivera",
        "",
        "PROFESSIONAL SUMMARY",
        "Software Engineer focused on Python, FastAPI, React, and SQL backends.",
        "",
        "SKILLS",
        "Python, FastAPI, React, TypeScript, SQL, PostgreSQL, Git, Docker",
        "",
        "EXPERIENCE",
        "Software Engineer | Nova Labs | Jan 2023 - Present",
        "- Built REST APIs with FastAPI and SQLAlchemy serving internal dashboards.",
        "- Developed responsive React and TypeScript interfaces.",
        "",
        "PROJECTS",
        "TaskFlow | Python, React, PostgreSQL",
        "- Designed workflow tracking app with automated unit testing.",
        "",
        "EDUCATION",
        "B.Tech in Computer Science | National Institute | 2019 - 2023",
    ]
    y = 750
    for line in lines:
        c.drawString(50, y, line)
        y -= 18
    c.save()
    return buf.getvalue()


def _make_sample_docx_bytes() -> bytes:
    d = docx.Document()
    d.add_paragraph("Taylor Kim")
    d.add_paragraph("taylor.kim@example.com | 555-987-6543")
    d.add_paragraph("SUMMARY")
    d.add_paragraph("Frontend developer skilled in React, TypeScript, and Tailwind CSS.")
    d.add_paragraph("SKILLS")
    d.add_paragraph("React, TypeScript, JavaScript, Tailwind CSS, HTML, CSS, Git")
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()


def _register_and_headers(email: str, name: str = "Test User") -> tuple[dict, str]:
    reg = client.post("/api/auth/register", json={"name": name, "email": email, "password": "StrongPassword123!"})
    assert reg.status_code == 201, reg.text
    data = reg.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["refresh_token"]


def test_health_endpoint():
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["database"]["status"] == "connected"
    assert "ai" in body

    r_db = client.get("/api/db-health")
    assert r_db.status_code == 200
    db_body = r_db.json()
    assert db_body["status"] == "connected"
    assert db_body["select_1"] == 1


def test_full_user_journey_and_isolation():
    # 1. Register & login User A
    headers_a, refresh_a = _register_and_headers("usera@example.com", "User A")
    dup = client.post("/api/auth/register", json={"name": "Dup", "email": "usera@example.com", "password": "StrongPassword123!"})
    assert dup.status_code == 409

    bad_login = client.post("/api/auth/login", json={"email": "usera@example.com", "password": "wrong"})
    assert bad_login.status_code == 401

    login_ok = client.post("/api/auth/login", json={"email": "usera@example.com", "password": "StrongPassword123!"})
    assert login_ok.status_code == 200

    # Refresh token flow
    ref = client.post("/api/auth/refresh", json={"refresh_token": refresh_a})
    assert ref.status_code == 200
    assert "access_token" in ref.json()

    # 2. Upload PDF resume & verify extraction
    pdf_bytes = _make_sample_pdf_bytes()
    up_pdf = client.post(
        "/api/resumes/upload",
        headers=headers_a,
        files={"file": ("jordan_resume.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_pdf.status_code == 201, up_pdf.text
    resume_a = up_pdf.json()
    assert "Python" in resume_a["structured_resume_data"]["skills"]
    assert "FastAPI" in resume_a["structured_resume_data"]["skills"]
    resume_id = resume_a["id"]

    # 3. Upload DOCX resume
    docx_bytes = _make_sample_docx_bytes()
    up_docx = client.post(
        "/api/resumes/upload",
        headers=headers_a,
        files={"file": ("taylor_resume.docx", docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert up_docx.status_code == 201, up_docx.text
    docx_id = up_docx.json()["id"]
    assert "React" in up_docx.json()["structured_resume_data"]["skills"]

    # Reject invalid file extension
    bad_file = client.post(
        "/api/resumes/upload",
        headers=headers_a,
        files={"file": ("malware.exe", b"MZ", "application/octet-stream")},
    )
    assert bad_file.status_code == 400

    # Update resume extracted info
    updated_struct = dict(resume_a["structured_resume_data"])
    updated_struct["summary"] = "Updated verified summary for Jordan."
    upd_res = client.put(f"/api/resumes/{resume_id}", headers=headers_a, json={"structured_resume_data": updated_struct})
    assert upd_res.status_code == 200
    assert upd_res.json()["structured_resume_data"]["summary"] == "Updated verified summary for Jordan."

    # 4. Create Job Description (with missing skill: Kubernetes & Excel)
    jd_resp = client.post(
        "/api/jobs/analyze",
        headers=headers_a,
        json={
            "company_name": "CloudScale",
            "job_title": "Full-Stack Engineer",
            "job_location": "Singapore",
            "jd_text": (
                "We are looking for a Full-Stack Engineer with 3+ years of experience in Python, FastAPI, React, "
                "PostgreSQL, Kubernetes, and AWS. Preferred qualifications: Excel analytics, CI/CD, and Communication. "
                "Responsibilities:\n- Design scalable APIs\n- Build modern web interfaces\n"
                "Bachelor's degree in Computer Science required."
            ),
        },
    )
    assert jd_resp.status_code == 201, jd_resp.text
    jd_id = jd_resp.json()["id"]
    assert "Python" in jd_resp.json()["extracted_requirements"]["required_skills"]
    assert "Kubernetes" in jd_resp.json()["extracted_requirements"]["required_skills"]

    # 5. Run comparison analysis & check anti-fabrication / transparent score
    ana = client.post("/api/analysis/compare", headers=headers_a, json={"resume_id": resume_id, "jd_id": jd_id})
    assert ana.status_code == 201, ana.text
    ana_data = ana.json()
    assert "Python" in ana_data["matching_skills"]
    # Docker is transferable toward Kubernetes -> appears in related_skills (NOT fabricated into resume!)
    related_jd_skills = [r["jd_skill"] for r in ana_data["related_skills"]]
    assert "Kubernetes" in related_jd_skills or "Kubernetes" in ana_data["missing_skills"]
    assert "Excel" in ana_data["missing_skills"]
    assert 0 <= ana_data["match_score"] <= 100
    assert "skills_match" in ana_data["score_breakdown"]

    # 6. Generate tailored resume (v1) and verify missing skills NOT fabricated into skills
    gen1 = client.post(
        "/api/resume/generate",
        headers=headers_a,
        json={"resume_id": resume_id, "jd_id": jd_id, "template_name": "modern"},
    )
    assert gen1.status_code == 201, gen1.text
    g1 = gen1.json()
    assert g1["version_number"] == 1
    gen_skills_lower = [s.lower() for s in g1["generated_content"]["skills"]]
    assert "kubernetes" not in gen_skills_lower
    assert "excel" not in gen_skills_lower

    # Generate v2 and verify v1 preserved separately
    gen2 = client.post(
        "/api/resume/generate",
        headers=headers_a,
        json={"resume_id": resume_id, "jd_id": jd_id, "template_name": "technical"},
    )
    assert gen2.status_code == 201
    assert gen2.json()["version_number"] == 2

    hist = client.get("/api/history", headers=headers_a)
    assert hist.status_code == 200
    assert len(hist.json()) == 2

    # Edit generated resume
    edited_content = dict(g1["generated_content"])
    edited_content["summary"] = "Edited tailored summary."
    edit_resp = client.put(
        f"/api/resume/{g1['id']}",
        headers=headers_a,
        json={"title": "CloudScale Tailored Final", "template_name": "corporate", "generated_content": edited_content},
    )
    assert edit_resp.status_code == 200
    assert edit_resp.json()["template_name"] == "corporate"

    # Export PDF & DOCX
    pdf_exp = client.get(f"/api/resume/{g1['id']}/export/pdf", headers=headers_a)
    assert pdf_exp.status_code == 200
    assert pdf_exp.content.startswith(b"%PDF")

    docx_exp = client.get(f"/api/resume/{g1['id']}/export/docx", headers=headers_a)
    assert docx_exp.status_code == 200
    assert docx_exp.content[:2] == b"PK"  # ZIP/DOCX magic header

    # 7. Application tracker CRUD
    app_create = client.post(
        "/api/applications",
        headers=headers_a,
        json={
            "company_name": "CloudScale",
            "job_title": "Full-Stack Engineer",
            "status": "Applied",
            "application_date": "2026-12-24",
            "notes": "Submitted tailored resume.",
        },
    )
    assert app_create.status_code == 201
    app_id = app_create.json()["id"]

    app_upd = client.put(f"/api/applications/{app_id}", headers=headers_a, json={"status": "Interview"})
    assert app_upd.status_code == 200
    assert app_upd.json()["status"] == "Interview"

    # 8. Dashboard stats
    dash = client.get("/api/dashboard/stats", headers=headers_a)
    assert dash.status_code == 200
    d = dash.json()
    assert d["total_resumes"] == 2
    assert d["total_generated_resumes"] == 2
    assert d["total_jds"] == 1
    assert d["total_analyses"] == 1
    assert d["total_applications"] == 1

    # 9. Cross-user authorization check (User B MUST NOT access User A's resources!)
    headers_b, _ = _register_and_headers("userb@example.com", "User B")
    assert client.get(f"/api/resumes/{resume_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/jobs/{jd_id}", headers=headers_b).status_code == 404
    assert client.get(f"/api/resume/{g1['id']}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/history/{g1['id']}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/applications/{app_id}", headers=headers_b).status_code == 404

    # 10. Cleanup
    assert client.delete(f"/api/history/{gen2.json()['id']}", headers=headers_a).status_code == 200
    assert client.delete(f"/api/resumes/{docx_id}", headers=headers_a).status_code == 200
    assert client.delete(f"/api/applications/{app_id}", headers=headers_a).status_code == 200
    assert client.delete("/api/auth/me", headers=headers_a).status_code == 200
    assert client.delete("/api/auth/me", headers=headers_b).status_code == 200


@pytest.fixture(scope="session", autouse=True)
def cleanup_test_db():
    yield
    from app.core.database import engine

    engine.dispose()
    if TEST_DB_PATH.exists():
        try:
            TEST_DB_PATH.unlink()
        except OSError:
            pass
