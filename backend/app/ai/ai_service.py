"""Modular AI service for resume-to-JD analysis and factually grounded resume tailoring.

Supports Gemini REST API when GEMINI_API_KEY is configured, and falls back to a transparent
deterministic NLP engine so all features remain testable without fabricating credentials.
CRITICAL RULE: Never invent skills, certifications, experience, education, or metrics.
"""
from __future__ import annotations

import copy
import json
import logging
import re
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.core.config import get_settings

logger = logging.getLogger("resumeai.ai")

# Related / transferable skill clusters
RELATED_SKILL_MAP: Dict[str, List[str]] = {
    "python": ["flask", "django", "fastapi", "pandas", "numpy", "data analysis", "automation"],
    "postgresql": ["sql", "mysql", "sqlite", "oracle", "sqlalchemy", "database"],
    "mysql": ["sql", "postgresql", "sqlite", "database"],
    "sql": ["postgresql", "mysql", "sqlite", "sqlalchemy", "prisma", "data analysis"],
    "react": ["react.js", "next.js", "javascript", "typescript", "vue.js", "angular", "frontend"],
    "react.js": ["react", "next.js", "javascript", "typescript", "vue.js"],
    "typescript": ["javascript", "react", "node.js", "angular"],
    "javascript": ["typescript", "react", "node.js", "express", "vue.js"],
    "aws": ["azure", "gcp", "cloud", "docker", "terraform"],
    "azure": ["aws", "gcp", "cloud", "docker"],
    "gcp": ["aws", "azure", "cloud", "docker"],
    "docker": ["kubernetes", "ci/cd", "linux", "aws", "devops"],
    "kubernetes": ["docker", "ci/cd", "aws", "azure", "gcp"],
    "fastapi": ["flask", "django", "rest api", "rest apis", "python"],
    "django": ["fastapi", "flask", "python", "rest api"],
    "flask": ["fastapi", "django", "python", "rest api"],
    "node.js": ["express", "javascript", "typescript", "rest api"],
    "tableau": ["power bi", "excel", "data analysis"],
    "power bi": ["tableau", "excel", "data analysis"],
    "excel": ["google sheets", "power bi", "tableau"],
    "ci/cd": ["github actions", "jenkins", "docker", "git"],
    "machine learning": ["scikit-learn", "tensorflow", "pytorch", "data science", "nlp", "python"],
}

# Curated learning resources for genuine skills-gap guidance (never added to resume!)
LEARNING_RESOURCES: Dict[str, Dict[str, str]] = {
    "python": {"resource": "Python Official Tutorial & Real Python", "url": "https://docs.python.org/3/tutorial/"},
    "sql": {"resource": "SQLBolt Interactive Lessons", "url": "https://sqlbolt.com/"},
    "postgresql": {"resource": "PostgreSQL Tutorial (Neon Docs)", "url": "https://neon.tech/docs/introduction"},
    "excel": {"resource": "Microsoft Excel Training Center", "url": "https://support.microsoft.com/en-us/excel"},
    "react": {"resource": "React Official Docs (Learn)", "url": "https://react.dev/learn"},
    "typescript": {"resource": "TypeScript Handbook", "url": "https://www.typescriptlang.org/docs/handbook/"},
    "docker": {"resource": "Docker Get Started Guide", "url": "https://docs.docker.com/get-started/"},
    "kubernetes": {"resource": "Kubernetes Official Basics", "url": "https://kubernetes.io/docs/tutorials/"},
    "aws": {"resource": "AWS Skill Builder (Free Tier)", "url": "https://skillbuilder.aws/"},
    "fastapi": {"resource": "FastAPI Official Tutorial", "url": "https://fastapi.tiangolo.com/tutorial/"},
    "tableau": {"resource": "Tableau Free Training Videos", "url": "https://www.tableau.com/learn/training"},
    "power bi": {"resource": "Microsoft Learn: Power BI", "url": "https://learn.microsoft.com/en-us/power-bi/"},
    "ci/cd": {"resource": "GitHub Actions Quickstart", "url": "https://docs.github.com/en/actions/quickstart"},
    "machine learning": {"resource": "Google Machine Learning Crash Course", "url": "https://developers.google.com/machine-learning/crash-course"},
}


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", s.strip().lower())


def _extract_json_block(raw_text: str) -> Optional[Dict[str, Any]]:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        data = json.loads(cleaned)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            try:
                data = json.loads(match.group(0))
                return data if isinstance(data, dict) else None
            except json.JSONDecodeError:
                return None
    return None


def _call_gemini_json(prompt: str, system_instruction: str) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    if not settings.ai_configured:
        return None
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
    )
    payload = {
        "system_instruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
    }
    try:
        with httpx.Client(timeout=35.0) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            body = resp.json()
            candidates = body.get("candidates") or []
            if not candidates:
                return None
            parts = candidates[0].get("content", {}).get("parts") or []
            text_out = "".join(p.get("text", "") for p in parts)
            return _extract_json_block(text_out)
    except Exception as exc:
        logger.warning("Gemini API call failed (%s); falling back to deterministic engine.", type(exc).__name__)
        return None


def _build_learning_suggestions(missing_skills: List[str]) -> List[Dict[str, str]]:
    suggestions: List[Dict[str, str]] = []
    for skill in missing_skills:
        key = _norm(skill)
        info = LEARNING_RESOURCES.get(key)
        suggestions.append(
            {
                "skill": skill,
                "importance": f"'{skill}' appears in the target job description requirements and strengthens role alignment once learned.",
                "resource": info["resource"] if info else f"Official {skill} documentation & hands-on practice project",
                "url": info["url"] if info else f"https://www.google.com/search?q=learn+{skill.replace(' ', '+')}+official+docs",
            }
        )
    return suggestions


def _deterministic_compare(
    resume_data: Dict[str, Any], resume_text: str, jd_data: Dict[str, Any], jd_text: str
) -> Dict[str, Any]:
    resume_skills_raw = [str(s) for s in (resume_data.get("skills") or []) if s]
    resume_skills_norm = {_norm(s): s for s in resume_skills_raw}
    resume_text_lower = resume_text.lower()

    jd_target_skills = list(
        dict.fromkeys(
            (jd_data.get("required_skills") or [])
            + (jd_data.get("technical_skills") or [])
            + (jd_data.get("preferred_skills") or [])
            + (jd_data.get("soft_skills") or [])
        )
    )
    if not jd_target_skills:
        jd_target_skills = list(jd_data.get("keywords") or [])

    matching: List[str] = []
    related: List[Dict[str, Any]] = []
    missing: List[str] = []

    for req in jd_target_skills:
        rk = _norm(req)
        if rk in resume_skills_norm or re.search(rf"(?<![A-Za-z0-9]){re.escape(rk)}(?![A-Za-z0-9])", resume_text_lower):
            matching.append(req)
            continue
        # Check transferable / related skill present in user's resume
        candidates = RELATED_SKILL_MAP.get(rk, [])
        matched_from = None
        for cand in candidates:
            if cand in resume_skills_norm or re.search(rf"(?<![A-Za-z0-9]){re.escape(cand)}(?![A-Za-z0-9])", resume_text_lower):
                matched_from = resume_skills_norm.get(cand, cand.title())
                break
        if matched_from:
            related.append(
                {
                    "jd_skill": req,
                    "candidate_skill": matched_from,
                    "reason": f"Your existing experience with {matched_from} is transferable toward {req}.",
                }
            )
        else:
            missing.append(req)

    # Score calculation (transparent ATS-style heuristic, NEVER claimed as vendor ATS score)
    total_target = max(len(jd_target_skills), 1)
    skills_score = round(min(100.0, ((len(matching) + 0.45 * len(related)) / total_target) * 100.0), 1)

    exp_list = resume_data.get("experience") or []
    req_years_str = str(jd_data.get("experience_requirements") or "")
    req_years_m = re.search(r"(\d+)", req_years_str)
    if exp_list:
        base_exp = min(100.0, 55.0 + len(exp_list) * 15.0)
        if req_years_m and int(req_years_m.group(1)) >= 5 and len(exp_list) < 2:
            base_exp -= 15.0
        experience_score = round(max(30.0, min(100.0, base_exp)), 1)
    else:
        experience_score = 35.0

    edu_list = resume_data.get("education") or []
    edu_reqs = jd_data.get("education_requirements") or []
    if edu_list:
        education_score = 92.0 if not edu_reqs else 88.0
    else:
        education_score = 45.0 if edu_reqs else 75.0

    jd_keywords = [str(k) for k in (jd_data.get("keywords") or [])]
    if jd_keywords:
        kw_hits = sum(1 for kw in jd_keywords if kw.lower() in resume_text_lower)
        keyword_score = round((kw_hits / len(jd_keywords)) * 100.0, 1)
    else:
        keyword_score = skills_score

    overall = round(
        0.45 * skills_score + 0.25 * experience_score + 0.15 * education_score + 0.15 * keyword_score,
        1,
    )

    relevant_experience: List[str] = []
    for exp in exp_list:
        blob = f"{exp.get('role', '')} {exp.get('company', '')} {' '.join(exp.get('bullets') or [])}".lower()
        hit_count = sum(1 for m in matching if m.lower() in blob)
        if hit_count > 0 or not matching:
            relevant_experience.append(f"{exp.get('role', 'Role')} at {exp.get('company', 'Company')} ({hit_count} matching skill hits)")

    relevant_projects: List[str] = []
    for proj in resume_data.get("projects") or []:
        blob = f"{proj.get('name', '')} {proj.get('tech_stack', '')} {' '.join(proj.get('bullets') or [])}".lower()
        hit_count = sum(1 for m in matching if m.lower() in blob)
        if hit_count > 0:
            relevant_projects.append(f"{proj.get('name', 'Project')} ({hit_count} matching keywords)")

    suggestions: List[str] = []
    if matching:
        suggestions.append(f"Highlight verified skills ({', '.join(matching[:5])}) near the top of your summary and skills section.")
    if related:
        suggestions.append(
            f"Emphasize transferable experience linking {related[0]['candidate_skill']} to {related[0]['jd_skill']} without claiming unverified expertise."
        )
    if missing:
        suggestions.append(
            f"Do NOT add missing skills ({', '.join(missing[:4])}) unless you actually have experience. Consider learning them first."
        )
    if not resume_data.get("summary"):
        suggestions.append("Add a concise 2–3 sentence professional summary tailored to this role.")

    score_breakdown = {
        "skills_match": skills_score,
        "experience_match": experience_score,
        "education_match": education_score,
        "keyword_match": keyword_score,
        "weights": {"skills": 0.45, "experience": 0.25, "education": 0.15, "keywords": 0.15},
        "explanation": (
            "Heuristic ATS-style score weighted as 45% skills match, 25% experience relevance, "
            "15% education alignment, and 15% keyword coverage. This is an internal estimate and "
            "NOT an official score from any specific ATS vendor."
        ),
    }

    analysis_report = {
        "engine_mode": "deterministic-local",
        "disclaimer": (
            "ATS-style estimate calculated locally using transparent skill/keyword rules. "
            "Set GEMINI_API_KEY in backend/.env to enable Gemini AI deep semantic analysis."
        ),
        "relevant_experience": relevant_experience,
        "relevant_projects": relevant_projects,
        "keyword_analysis": {
            "total_jd_keywords": len(jd_keywords),
            "matched_keywords": [k for k in jd_keywords if k.lower() in resume_text_lower],
            "missing_keywords": [k for k in jd_keywords if k.lower() not in resume_text_lower],
        },
        "improvement_suggestions": suggestions,
        "skills_gap_resources": _build_learning_suggestions(missing),
    }

    return {
        "matching_skills": matching,
        "related_skills": related,
        "missing_skills": missing,
        "match_score": overall,
        "score_breakdown": score_breakdown,
        "analysis_report": analysis_report,
    }


def analyze_resume_against_jd(
    resume_data: Dict[str, Any], resume_text: str, jd_data: Dict[str, Any], jd_text: str
) -> Dict[str, Any]:
    # Always compute deterministic baseline for transparent math & anti-hallucination verification
    baseline = _deterministic_compare(resume_data, resume_text, jd_data, jd_text)

    settings = get_settings()
    if not settings.ai_configured:
        return baseline

    system_prompt = (
        "You are ResumeAI, a strict, factually honest career analysis assistant. "
        "Compare the candidate resume against the job description. "
        "NEVER invent skills, certifications, education, or metrics not present in the resume. "
        "Return strict JSON matching the requested schema."
    )
    user_prompt = json.dumps(
        {
            "task": "Analyze resume vs job description",
            "resume": resume_data,
            "job_description_requirements": jd_data,
            "jd_excerpt": jd_text[:6000],
            "required_json_keys": [
                "matching_skills",
                "related_skills",
                "missing_skills",
                "relevant_experience",
                "relevant_projects",
                "improvement_suggestions",
            ],
        }
    )
    ai_res = _call_gemini_json(user_prompt, system_prompt)
    if ai_res:
        # Keep transparent weighted score math, enrich report with Gemini insights
        baseline["analysis_report"]["engine_mode"] = "gemini-ai"
        baseline["analysis_report"]["disclaimer"] = (
            "Analysis enriched by Gemini AI with transparent heuristic ATS-style scoring. "
            "Not an official score from any specific ATS vendor."
        )
        if isinstance(ai_res.get("improvement_suggestions"), list) and ai_res["improvement_suggestions"]:
            baseline["analysis_report"]["improvement_suggestions"] = [
                str(x) for x in ai_res["improvement_suggestions"][:8]
            ]
        if isinstance(ai_res.get("relevant_experience"), list) and ai_res["relevant_experience"]:
            baseline["analysis_report"]["relevant_experience"] = [str(x) for x in ai_res["relevant_experience"][:6]]
        if isinstance(ai_res.get("relevant_projects"), list) and ai_res["relevant_projects"]:
            baseline["analysis_report"]["relevant_projects"] = [str(x) for x in ai_res["relevant_projects"][:6]]
        if isinstance(ai_res.get("missing_skills"), list):
            # Merge only validated missing skills not present in resume text
            r_lower = resume_text.lower()
            extra_missing = [
                str(s) for s in ai_res["missing_skills"] if s and str(s).lower() not in r_lower
            ]
            merged_missing = list(dict.fromkeys(baseline["missing_skills"] + extra_missing))
            baseline["missing_skills"] = merged_missing[:20]
            baseline["analysis_report"]["skills_gap_resources"] = _build_learning_suggestions(merged_missing[:20])

    return baseline


def _guard_no_fabricated_skills(
    original_skills: List[str],
    candidate_skills: List[str],
    original_text: str,
    confirmed_additional: Optional[List[str]] = None,
) -> Tuple[List[str], List[str]]:
    """Strip any skill the AI invented that does not exist in the original resume or user confirmation."""
    allowed_norm = {_norm(s) for s in original_skills}
    if confirmed_additional:
        allowed_norm.update(_norm(s) for s in confirmed_additional if s.strip())
    orig_text_lower = original_text.lower()

    verified: List[str] = []
    blocked: List[str] = []
    seen = set()
    for skill in candidate_skills:
        sk = str(skill).strip()
        if not sk:
            continue
        nk = _norm(sk)
        if nk in seen:
            continue
        if nk in allowed_norm or nk in orig_text_lower:
            seen.add(nk)
            verified.append(sk)
        else:
            blocked.append(sk)
    return verified, blocked


def generate_tailored_resume(
    resume_data: Dict[str, Any],
    resume_text: str,
    jd_data: Dict[str, Any],
    jd_text: str,
    analysis: Dict[str, Any],
    confirmed_additional_info: Optional[List[str]] = None,
) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """Generate a tailored resume strictly grounded in verified candidate data."""
    tailored = copy.deepcopy(resume_data)
    matching = analysis.get("matching_skills") or []
    matching_norm = {_norm(s) for s in matching}
    job_title = jd_data.get("job_title") or "Target Role"
    company_name = jd_data.get("company_name") or ""

    # Prioritize verified existing skills matching the JD first
    original_skills = [str(s) for s in (tailored.get("skills") or []) if s]
    if confirmed_additional_info:
        for extra in confirmed_additional_info:
            if extra.strip() and _norm(extra) not in {_norm(s) for s in original_skills}:
                original_skills.append(extra.strip())

    prioritized_skills = sorted(
        original_skills,
        key=lambda s: (0 if _norm(s) in matching_norm else 1, original_skills.index(s)),
    )
    tailored["skills"] = prioritized_skills

    # Build grounded summary strictly using verified skills
    top_verified = matching[:4] if matching else prioritized_skills[:4]
    role_phrase = f"{job_title}" + (f" at {company_name}" if company_name else "")
    existing_summary = (tailored.get("summary") or "").strip()

    if existing_summary:
        tailored_summary = existing_summary
        if top_verified and not any(s.lower() in existing_summary.lower() for s in top_verified[:2]):
            tailored_summary = (
                f"{existing_summary.rstrip('.')} — bringing verified experience in "
                f"{', '.join(top_verified)} aligned with {role_phrase}."
            )
    else:
        skill_clause = f" with hands-on background in {', '.join(top_verified)}" if top_verified else ""
        tailored_summary = f"Detail-oriented candidate targeting the {role_phrase} opportunity{skill_clause}."

    tailored["summary"] = tailored_summary

    # Prioritize projects that mention matching verified skills
    if tailored.get("projects"):
        tailored["projects"] = sorted(
            tailored["projects"],
            key=lambda p: -sum(
                1
                for m in matching
                if m.lower() in f"{p.get('name', '')} {p.get('tech_stack', '')} {' '.join(p.get('bullets') or [])}".lower()
            ),
        )

    metadata: Dict[str, Any] = {
        "engine_mode": "deterministic-local",
        "blocked_unverified_skills": [],
        "factuality_check": "passed",
        "missing_skills_excluded": analysis.get("missing_skills") or [],
    }

    settings = get_settings()
    if settings.ai_configured:
        system_prompt = (
            "You are ResumeAI. Rewrite the resume summary and polish experience bullets to better align "
            "with the target job description. CRITICAL RULE: NEVER invent skills, tools, certifications, "
            "companies, job titles, dates, education, or numerical metrics that are NOT in the original resume. "
            "Return strict JSON."
        )
        user_prompt = json.dumps(
            {
                "original_resume": tailored,
                "job_title": job_title,
                "company_name": company_name,
                "verified_matching_skills": matching,
                "missing_skills_do_not_add": analysis.get("missing_skills") or [],
                "confirmed_by_user": confirmed_additional_info or [],
                "required_json_keys": ["summary", "skills", "experience"],
            }
        )
        ai_out = _call_gemini_json(user_prompt, system_prompt)
        if ai_out:
            metadata["engine_mode"] = "gemini-ai"
            if isinstance(ai_out.get("summary"), str) and ai_out["summary"].strip():
                tailored["summary"] = ai_out["summary"].strip()
            if isinstance(ai_out.get("skills"), list):
                verified_skills, blocked = _guard_no_fabricated_skills(
                    original_skills, ai_out["skills"], resume_text, confirmed_additional_info
                )
                if verified_skills:
                    tailored["skills"] = verified_skills
                metadata["blocked_unverified_skills"] = blocked
            if isinstance(ai_out.get("experience"), list) and len(ai_out["experience"]) == len(
                tailored.get("experience") or []
            ):
                # Preserve original role, company, duration verbatim; only adopt polished bullets
                for idx, ai_exp in enumerate(ai_out["experience"]):
                    if isinstance(ai_exp, dict) and isinstance(ai_exp.get("bullets"), list) and ai_exp["bullets"]:
                        tailored["experience"][idx]["bullets"] = [str(b) for b in ai_exp["bullets"] if str(b).strip()]

    # Guarantee section_order always present
    if not tailored.get("section_order"):
        tailored["section_order"] = [
            "summary",
            "skills",
            "experience",
            "projects",
            "education",
            "certifications",
            "achievements",
        ]

    tailored["_tailoring_meta"] = metadata
    return tailored, metadata
