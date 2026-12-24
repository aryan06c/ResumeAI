"""Document extraction (PyMuPDF & python-docx) and structured resume/JD parsing."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Dict, List, Tuple

import docx
import pymupdf  # PyMuPDF

# Canonical skill vocabulary for reliable extraction (case-insensitive matching)
KNOWN_TECH_SKILLS = [
    "Python", "JavaScript", "TypeScript", "Java", "C++", "C#", "Go", "Rust", "Ruby", "PHP", "Swift", "Kotlin",
    "SQL", "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Oracle", "GraphQL", "REST API", "REST APIs",
    "React", "React.js", "Next.js", "Vue.js", "Angular", "Tailwind CSS", "HTML", "CSS", "Sass", "Bootstrap",
    "Node.js", "Express", "FastAPI", "Django", "Flask", "Spring Boot", ".NET", "ASP.NET",
    "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform", "CI/CD", "GitHub Actions", "Jenkins", "Linux",
    "Git", "GitHub", "GitLab", "Jira", "Agile", "Scrum", "Kanban",
    "Pandas", "NumPy", "Scikit-learn", "TensorFlow", "PyTorch", "NLP", "Machine Learning", "Deep Learning",
    "Data Analysis", "Data Science", "Power BI", "Tableau", "Excel", "Apache Spark", "Airflow", "ETL",
    "SQLAlchemy", "Pydantic", "Alembic", "Prisma", "Hibernate", "Pytest", "Jest", "Cypress", "Playwright",
    "Selenium", "Unit Testing", "Microservices", "System Design", "OOP", "Data Structures", "Algorithms",
    "Figma", "UI/UX", "Webpack", "Vite", "Redux", "Zustand", "Firebase", "Supabase", "Neon",
]

KNOWN_SOFT_SKILLS = [
    "Communication", "Leadership", "Teamwork", "Collaboration", "Problem Solving", "Critical Thinking",
    "Time Management", "Adaptability", "Mentoring", "Stakeholder Management", "Project Management",
    "Attention to Detail", "Analytical Thinking", "Creativity", "Presentation", "Conflict Resolution",
    "Ownership", "Self-motivated", "Cross-functional",
]

SECTION_HEADERS = {
    "summary": {"summary", "professional summary", "objective", "career objective", "profile", "about", "about me"},
    "skills": {"skills", "technical skills", "core competencies", "technologies", "tech stack", "key skills"},
    "experience": {"experience", "work experience", "employment", "professional experience", "work history", "internships"},
    "education": {"education", "academic background", "academics", "qualifications"},
    "projects": {"projects", "personal projects", "key projects", "academic projects", "portfolio"},
    "certifications": {"certifications", "certificates", "licenses", "licenses & certifications"},
    "achievements": {"achievements", "awards", "honors", "accomplishments", "publications"},
}


def extract_text_from_file(file_path: Path, extension: str) -> str:
    ext = extension.lower().lstrip(".")
    if ext == "pdf":
        parts: List[str] = []
        with pymupdf.open(str(file_path)) as doc:
            for page in doc:
                parts.append(page.get_text("text"))
        return "\n".join(parts).strip()
    if ext == "docx":
        document = docx.Document(str(file_path))
        lines: List[str] = [p.text for p in document.paragraphs if p.text.strip()]
        for table in document.tables:
            for row in table.rows:
                cells = [c.text.strip() for c in row.cells if c.text.strip()]
                if cells:
                    lines.append(" | ".join(dict.fromkeys(cells)))
        return "\n".join(lines).strip()
    if ext == "txt":
        return file_path.read_text(encoding="utf-8", errors="replace").strip()
    raise ValueError(f"Unsupported file extension: .{ext}")


def _find_skills(text: str, vocab: List[str]) -> List[str]:
    found: List[str] = []
    lower_seen = set()
    for skill in vocab:
        escaped = re.escape(skill)
        pattern = rf"(?<![A-Za-z0-9]){escaped}(?![A-Za-z0-9])"
        if re.search(pattern, text, re.IGNORECASE):
            key = skill.lower()
            if key not in lower_seen:
                lower_seen.add(key)
                found.append(skill)
    return found


def _split_sections(text: str) -> Tuple[List[str], Dict[str, List[str]]]:
    header_lines: List[str] = []
    sections: Dict[str, List[str]] = {k: [] for k in SECTION_HEADERS}
    current: str | None = None

    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line:
            continue
        cleaned_header = re.sub(r"[:\-_•]+$", "", line).strip().lower()
        matched_section = None
        if len(cleaned_header) <= 40:
            for sec_key, aliases in SECTION_HEADERS.items():
                if cleaned_header in aliases:
                    matched_section = sec_key
                    break
        if matched_section:
            current = matched_section
            continue
        if current is None:
            header_lines.append(line)
        else:
            sections[current].append(line)

    return header_lines, sections


def _parse_bullets(lines: List[str]) -> List[str]:
    return [re.sub(r"^[•\-*▪◦–—]+\s*", "", l).strip() for l in lines if l.strip()]


def _parse_experience(lines: List[str]) -> List[Dict[str, Any]]:
    if not lines:
        return []
    entries: List[Dict[str, Any]] = []
    date_re = re.compile(
        r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*"
        r"((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current)",
        re.IGNORECASE,
    )
    current: Dict[str, Any] | None = None
    for line in lines:
        is_bullet = bool(re.match(r"^[•\-*▪◦–—]\s+", line))
        date_match = date_re.search(line)
        if not is_bullet and (date_match or (len(line) < 90 and ("|" in line or " at " in line.lower() or " — " in line))):
            if current:
                entries.append(current)
            duration = date_match.group(0) if date_match else ""
            title_part = date_re.sub("", line).strip(" |,-–—")
            parts = [p.strip() for p in re.split(r"\s*[|—–]\s*|\s+at\s+", title_part, maxsplit=1) if p.strip()]
            role = parts[0] if parts else title_part
            company = parts[1] if len(parts) > 1 else ""
            current = {
                "role": role,
                "company": company,
                "location": "",
                "duration": duration,
                "bullets": [],
            }
        else:
            cleaned = re.sub(r"^[•\-*▪◦–—]+\s*", "", line).strip()
            if cleaned:
                if current is None:
                    current = {"role": "Experience", "company": "", "location": "", "duration": "", "bullets": []}
                current["bullets"].append(cleaned)
    if current:
        entries.append(current)
    return entries


def _parse_education(lines: List[str]) -> List[Dict[str, Any]]:
    if not lines:
        return []
    entries: List[Dict[str, Any]] = []
    year_re = re.compile(r"\b(19|20)\d{2}(?:\s*[-–—]\s*(?:(19|20)\d{2}|Present|Expected))?\b", re.IGNORECASE)
    degree_re = re.compile(r"\b(B\.?S\.?|B\.?Tech|B\.?E\.?|M\.?S\.?|M\.?Tech|MBA|Ph\.?D|Bachelor|Master|Diploma|Associate)\b", re.IGNORECASE)
    current: Dict[str, Any] | None = None
    for line in lines:
        cleaned = re.sub(r"^[•\-*▪◦–—]+\s*", "", line).strip()
        if not cleaned:
            continue
        year_m = year_re.search(cleaned)
        if degree_re.search(cleaned) or current is None:
            if current:
                entries.append(current)
            parts = [p.strip() for p in re.split(r"\s*[|—–]\s*", year_re.sub("", cleaned)) if p.strip()]
            current = {
                "degree": parts[0] if parts else cleaned,
                "institution": parts[1] if len(parts) > 1 else "",
                "year": year_m.group(0) if year_m else "",
                "details": "",
            }
        else:
            if not current["institution"]:
                current["institution"] = year_re.sub("", cleaned).strip(" |,-")
                if year_m and not current["year"]:
                    current["year"] = year_m.group(0)
            else:
                current["details"] = (current["details"] + " " + cleaned).strip()
    if current:
        entries.append(current)
    return entries


def _parse_projects(lines: List[str]) -> List[Dict[str, Any]]:
    if not lines:
        return []
    projects: List[Dict[str, Any]] = []
    current: Dict[str, Any] | None = None
    for line in lines:
        is_bullet = bool(re.match(r"^[•\-*▪◦–—]\s+", line))
        cleaned = re.sub(r"^[•\-*▪◦–—]+\s*", "", line).strip()
        if not is_bullet and (len(cleaned) < 85):
            if current:
                projects.append(current)
            parts = [p.strip() for p in re.split(r"\s*[|—–:]\s*", cleaned, maxsplit=1) if p.strip()]
            current = {
                "name": parts[0] if parts else cleaned,
                "tech_stack": parts[1] if len(parts) > 1 else "",
                "description": "",
                "bullets": [],
            }
        else:
            if current is None:
                current = {"name": "Project", "tech_stack": "", "description": "", "bullets": []}
            current["bullets"].append(cleaned)
    if current:
        projects.append(current)
    return projects


def parse_resume_text(text: str, filename: str = "") -> Dict[str, Any]:
    header_lines, sections = _split_sections(text)

    email_m = re.search(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)
    phone_m = re.search(r"(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}", text)
    linkedin_m = re.search(r"(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9_-]+", text, re.IGNORECASE)
    github_m = re.search(r"(?:https?://)?(?:www\.)?github\.com/[A-Za-z0-9_-]+", text, re.IGNORECASE)

    full_name = ""
    location = ""
    for line in header_lines[:4]:
        if email_m and email_m.group(0) in line:
            continue
        if phone_m and phone_m.group(0) in line:
            continue
        if "linkedin.com" in line.lower() or "github.com" in line.lower():
            continue
        if not full_name and 2 <= len(line.split()) <= 5 and len(line) <= 60:
            full_name = line
        elif not location and len(line) <= 60 and "," in line:
            location = line

    # Extract skills from both skills section and full document text
    skills_section_text = " ".join(sections["skills"])
    raw_skill_tokens: List[str] = []
    for line in sections["skills"]:
        cleaned = re.sub(r"^[A-Za-z &/]+:\s*", "", line)
        for token in re.split(r"[,•|;]+", cleaned):
            t = token.strip(" -–—•")
            if 1 < len(t) <= 35:
                raw_skill_tokens.append(t)

    detected_tech = _find_skills(skills_section_text + "\n" + text, KNOWN_TECH_SKILLS)
    detected_soft = _find_skills(text, KNOWN_SOFT_SKILLS)

    skills_merged: List[str] = []
    seen = set()
    for s in detected_tech + raw_skill_tokens + detected_soft:
        key = s.lower()
        if key not in seen and len(s) <= 40:
            seen.add(key)
            skills_merged.append(s)

    return {
        "personal_info": {
            "full_name": full_name or Path(filename).stem.replace("_", " ").replace("-", " ").title(),
            "email": email_m.group(0) if email_m else "",
            "phone": phone_m.group(0) if phone_m else "",
            "location": location,
            "linkedin": linkedin_m.group(0) if linkedin_m else "",
            "github": github_m.group(0) if github_m else "",
            "portfolio": "",
        },
        "summary": " ".join(sections["summary"]).strip(),
        "skills": skills_merged[:45],
        "experience": _parse_experience(sections["experience"]),
        "education": _parse_education(sections["education"]),
        "projects": _parse_projects(sections["projects"]),
        "certifications": _parse_bullets(sections["certifications"]),
        "achievements": _parse_bullets(sections["achievements"]),
        "section_order": ["summary", "skills", "experience", "projects", "education", "certifications", "achievements"],
    }


def extract_jd_requirements(jd_text: str, job_title: str = "", company_name: str = "") -> Dict[str, Any]:
    tech_skills = _find_skills(jd_text, KNOWN_TECH_SKILLS)
    soft_skills = _find_skills(jd_text, KNOWN_SOFT_SKILLS)

    # Split required vs preferred heuristic
    required_skills: List[str] = []
    preferred_skills: List[str] = []
    lower_jd = jd_text.lower()
    pref_idx = -1
    for marker in ["preferred qualifications", "nice to have", "preferred skills", "bonus points", "plus:"]:
        idx = lower_jd.find(marker)
        if idx != -1:
            pref_idx = idx
            break

    if pref_idx != -1:
        req_text = jd_text[:pref_idx]
        pref_text = jd_text[pref_idx:]
        required_skills = _find_skills(req_text, KNOWN_TECH_SKILLS)
        preferred_skills = [s for s in _find_skills(pref_text, KNOWN_TECH_SKILLS) if s not in required_skills]
    else:
        required_skills = list(tech_skills)

    # Years of experience
    exp_matches = re.findall(r"(\d+)\s*\+?\s*(?:-\s*\d+\s*)?years?(?:\s+of)?\s+(?:experience|exp)", jd_text, re.IGNORECASE)
    years_required = f"{exp_matches[0]}+ years" if exp_matches else "Not specified"

    # Education requirement
    edu_reqs: List[str] = []
    for line in jd_text.splitlines():
        if re.search(r"\b(bachelor|master|ph\.?d|b\.?tech|b\.?s\.?|m\.?s\.?|degree|computer science|engineering)\b", line, re.IGNORECASE):
            cleaned = line.strip("•-* ")
            if 10 < len(cleaned) < 180:
                edu_reqs.append(cleaned)

    # Responsibilities
    responsibilities: List[str] = []
    in_resp = False
    for raw_line in jd_text.splitlines():
        line = raw_line.strip()
        if re.match(r"^(responsibilities|what you.?ll do|key responsibilities|role overview|duties)[:\s]*$", line, re.IGNORECASE):
            in_resp = True
            continue
        if re.match(r"^(requirements|qualifications|skills|preferred|benefits|about us)[:\s]*$", line, re.IGNORECASE):
            in_resp = False
            continue
        if in_resp and line:
            cleaned = re.sub(r"^[•\-*▪◦–—]+\s*", "", line).strip()
            if len(cleaned) > 12:
                responsibilities.append(cleaned)

    # Important keywords (tech + soft + capitalized role terms)
    keywords = list(dict.fromkeys(tech_skills + soft_skills))[:30]

    return {
        "job_title": job_title,
        "company_name": company_name,
        "required_skills": required_skills,
        "preferred_skills": preferred_skills,
        "technical_skills": tech_skills,
        "soft_skills": soft_skills,
        "experience_requirements": years_required,
        "education_requirements": edu_reqs[:4],
        "responsibilities": responsibilities[:10],
        "keywords": keywords,
    }
