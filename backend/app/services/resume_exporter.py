"""PDF (ReportLab) and DOCX (python-docx) export preserving clean styling for all 4 templates."""
from __future__ import annotations

import io
from typing import Any, Dict, List

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, Pt, RGBColor
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import HRFlowable, Paragraph, SimpleDocTemplate, Spacer

TEMPLATE_PALETTES = {
    "modern": {"primary": "#4F46E5", "accent": "#7C3AED", "rgb": (79, 70, 229), "font": "Helvetica"},
    "minimal": {"primary": "#0F172A", "accent": "#334155", "rgb": (15, 23, 42), "font": "Helvetica"},
    "corporate": {"primary": "#1E3A8A", "accent": "#1D4ED8", "rgb": (30, 58, 138), "font": "Times-Roman"},
    "technical": {"primary": "#4338CA", "accent": "#0F766E", "rgb": (67, 56, 202), "font": "Helvetica"},
}


def _safe_xml(text: Any) -> str:
    s = str(text or "")
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def generate_pdf_bytes(content: Dict[str, Any], template_name: str = "modern") -> bytes:
    palette = TEMPLATE_PALETTES.get(template_name, TEMPLATE_PALETTES["modern"])
    primary_color = colors.HexColor(palette["primary"])
    muted_color = colors.HexColor("#475569")
    body_color = colors.HexColor("#1E293B")
    font_base = palette["font"]
    font_bold = "Times-Bold" if font_base == "Times-Roman" else "Helvetica-Bold"

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf,
        pagesize=letter,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.55 * inch,
        bottomMargin=0.55 * inch,
    )

    styles = getSampleStyleSheet()
    name_style = ParagraphStyle(
        "Name",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=20,
        leading=24,
        textColor=primary_color,
        alignment=1 if template_name == "corporate" else 0,
        spaceAfter=4,
    )
    contact_style = ParagraphStyle(
        "Contact",
        parent=styles["Normal"],
        fontName=font_base,
        fontSize=9,
        leading=12,
        textColor=muted_color,
        alignment=1 if template_name == "corporate" else 0,
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "Section",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=10.5,
        leading=13,
        textColor=primary_color,
        spaceBefore=10,
        spaceAfter=3,
    )
    item_title_style = ParagraphStyle(
        "ItemTitle",
        parent=styles["Normal"],
        fontName=font_bold,
        fontSize=9.8,
        leading=13,
        textColor=body_color,
        spaceBefore=4,
        spaceAfter=1,
    )
    meta_style = ParagraphStyle(
        "Meta",
        parent=styles["Normal"],
        fontName=font_base,
        fontSize=8.8,
        leading=11.5,
        textColor=muted_color,
        spaceAfter=2,
    )
    body_style = ParagraphStyle(
        "Body",
        parent=styles["Normal"],
        fontName=font_base,
        fontSize=9.3,
        leading=13,
        textColor=body_color,
        spaceAfter=3,
    )
    bullet_style = ParagraphStyle(
        "Bullet",
        parent=body_style,
        leftIndent=14,
        firstLineIndent=-8,
        spaceAfter=2,
    )

    story: List[Any] = []
    pi = content.get("personal_info") or {}
    story.append(Paragraph(_safe_xml(pi.get("full_name") or "Candidate Name"), name_style))

    contact_parts = [
        pi.get("email"),
        pi.get("phone"),
        pi.get("location"),
        pi.get("linkedin"),
        pi.get("github"),
        pi.get("portfolio"),
    ]
    contact_line = "  |  ".join([_safe_xml(p) for p in contact_parts if p])
    if contact_line:
        story.append(Paragraph(contact_line, contact_style))
    story.append(HRFlowable(width="100%", thickness=1.2 if template_name != "minimal" else 0.7, color=primary_color, spaceAfter=6))

    order = content.get("section_order") or [
        "summary",
        "skills",
        "experience",
        "projects",
        "education",
        "certifications",
        "achievements",
    ]

    def add_section_header(title: str) -> None:
        story.append(Paragraph(_safe_xml(title.upper()), section_style))
        story.append(HRFlowable(width="100%", thickness=0.5, color=colors.HexColor("#CBD5E1"), spaceAfter=4))

    for sec in order:
        if sec == "summary" and content.get("summary"):
            add_section_header("Professional Summary")
            story.append(Paragraph(_safe_xml(content["summary"]), body_style))

        elif sec == "skills" and content.get("skills"):
            add_section_header("Skills")
            skills = [str(s) for s in content["skills"] if s]
            sep = "  •  " if template_name in {"modern", "technical"} else ", "
            story.append(Paragraph(_safe_xml(sep.join(skills)), body_style))

        elif sec == "experience" and content.get("experience"):
            add_section_header("Work Experience")
            for exp in content["experience"]:
                title = " — ".join([x for x in [exp.get("role"), exp.get("company")] if x])
                story.append(Paragraph(_safe_xml(title or "Experience"), item_title_style))
                meta = " | ".join([x for x in [exp.get("location"), exp.get("duration")] if x])
                if meta:
                    story.append(Paragraph(_safe_xml(meta), meta_style))
                for b in exp.get("bullets") or []:
                    if b:
                        story.append(Paragraph(f"• {_safe_xml(b)}", bullet_style))

        elif sec == "projects" and content.get("projects"):
            add_section_header("Projects")
            for proj in content["projects"]:
                title = proj.get("name") or "Project"
                if proj.get("tech_stack"):
                    title += f"  ({proj['tech_stack']})"
                story.append(Paragraph(_safe_xml(title), item_title_style))
                if proj.get("description"):
                    story.append(Paragraph(_safe_xml(proj["description"]), body_style))
                for b in proj.get("bullets") or []:
                    if b:
                        story.append(Paragraph(f"• {_safe_xml(b)}", bullet_style))

        elif sec == "education" and content.get("education"):
            add_section_header("Education")
            for edu in content["education"]:
                title = " — ".join([x for x in [edu.get("degree"), edu.get("institution")] if x])
                story.append(Paragraph(_safe_xml(title or "Education"), item_title_style))
                meta = " | ".join([x for x in [edu.get("year"), edu.get("details")] if x])
                if meta:
                    story.append(Paragraph(_safe_xml(meta), meta_style))

        elif sec == "certifications" and content.get("certifications"):
            add_section_header("Certifications")
            for cert in content["certifications"]:
                if cert:
                    story.append(Paragraph(f"• {_safe_xml(cert)}", bullet_style))

        elif sec == "achievements" and content.get("achievements"):
            add_section_header("Achievements")
            for ach in content["achievements"]:
                if ach:
                    story.append(Paragraph(f"• {_safe_xml(ach)}", bullet_style))

    doc.build(story)
    return buf.getvalue()


def generate_docx_bytes(content: Dict[str, Any], template_name: str = "modern") -> bytes:
    palette = TEMPLATE_PALETTES.get(template_name, TEMPLATE_PALETTES["modern"])
    r, g, b = palette["rgb"]
    accent_rgb = RGBColor(r, g, b)

    document = Document()
    for section in document.sections:
        section.top_margin = Inches(0.55)
        section.bottom_margin = Inches(0.55)
        section.left_margin = Inches(0.65)
        section.right_margin = Inches(0.65)

    pi = content.get("personal_info") or {}
    name_p = document.add_paragraph()
    if template_name == "corporate":
        name_p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    name_p.paragraph_format.space_after = Pt(2)
    name_run = name_p.add_run(str(pi.get("full_name") or "Candidate Name"))
    name_run.bold = True
    name_run.font.size = Pt(19)
    name_run.font.color.rgb = accent_rgb

    contact_parts = [
        pi.get("email"),
        pi.get("phone"),
        pi.get("location"),
        pi.get("linkedin"),
        pi.get("github"),
        pi.get("portfolio"),
    ]
    contact_line = "  |  ".join([str(p) for p in contact_parts if p])
    if contact_line:
        cp = document.add_paragraph()
        if template_name == "corporate":
            cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        cp.paragraph_format.space_after = Pt(8)
        cr = cp.add_run(contact_line)
        cr.font.size = Pt(9.5)
        cr.font.color.rgb = RGBColor(71, 85, 105)

    def add_heading(text: str) -> None:
        hp = document.add_paragraph()
        hp.paragraph_format.space_before = Pt(9)
        hp.paragraph_format.space_after = Pt(3)
        hr = hp.add_run(text.upper())
        hr.bold = True
        hr.font.size = Pt(10.5)
        hr.font.color.rgb = accent_rgb

    order = content.get("section_order") or [
        "summary",
        "skills",
        "experience",
        "projects",
        "education",
        "certifications",
        "achievements",
    ]

    for sec in order:
        if sec == "summary" and content.get("summary"):
            add_heading("Professional Summary")
            p = document.add_paragraph(str(content["summary"]))
            p.paragraph_format.space_after = Pt(4)
            for run in p.runs:
                run.font.size = Pt(10)

        elif sec == "skills" and content.get("skills"):
            add_heading("Skills")
            skills_text = ", ".join([str(s) for s in content["skills"] if s])
            p = document.add_paragraph(skills_text)
            p.paragraph_format.space_after = Pt(4)
            for run in p.runs:
                run.font.size = Pt(10)

        elif sec == "experience" and content.get("experience"):
            add_heading("Work Experience")
            for exp in content["experience"]:
                title = " — ".join([x for x in [exp.get("role"), exp.get("company")] if x])
                tp = document.add_paragraph()
                tp.paragraph_format.space_before = Pt(4)
                tp.paragraph_format.space_after = Pt(1)
                tr = tp.add_run(title or "Experience")
                tr.bold = True
                tr.font.size = Pt(10)
                meta = " | ".join([x for x in [exp.get("location"), exp.get("duration")] if x])
                if meta:
                    mp = document.add_paragraph()
                    mp.paragraph_format.space_after = Pt(2)
                    mr = mp.add_run(meta)
                    mr.italic = True
                    mr.font.size = Pt(9)
                    mr.font.color.rgb = RGBColor(100, 116, 139)
                for bullet in exp.get("bullets") or []:
                    if bullet:
                        bp = document.add_paragraph(str(bullet), style="List Bullet")
                        bp.paragraph_format.space_after = Pt(1.5)
                        for run in bp.runs:
                            run.font.size = Pt(9.5)

        elif sec == "projects" and content.get("projects"):
            add_heading("Projects")
            for proj in content["projects"]:
                title = proj.get("name") or "Project"
                if proj.get("tech_stack"):
                    title += f" ({proj['tech_stack']})"
                tp = document.add_paragraph()
                tp.paragraph_format.space_before = Pt(4)
                tp.paragraph_format.space_after = Pt(1)
                tr = tp.add_run(title)
                tr.bold = True
                tr.font.size = Pt(10)
                if proj.get("description"):
                    dp = document.add_paragraph(str(proj["description"]))
                    dp.paragraph_format.space_after = Pt(1.5)
                for bullet in proj.get("bullets") or []:
                    if bullet:
                        bp = document.add_paragraph(str(bullet), style="List Bullet")
                        bp.paragraph_format.space_after = Pt(1.5)

        elif sec == "education" and content.get("education"):
            add_heading("Education")
            for edu in content["education"]:
                title = " — ".join([x for x in [edu.get("degree"), edu.get("institution")] if x])
                tp = document.add_paragraph()
                tp.paragraph_format.space_before = Pt(3)
                tp.paragraph_format.space_after = Pt(1)
                tr = tp.add_run(title or "Education")
                tr.bold = True
                tr.font.size = Pt(10)
                meta = " | ".join([x for x in [edu.get("year"), edu.get("details")] if x])
                if meta:
                    mp = document.add_paragraph(meta)
                    mp.paragraph_format.space_after = Pt(2)
                    for run in mp.runs:
                        run.font.size = Pt(9)

        elif sec == "certifications" and content.get("certifications"):
            add_heading("Certifications")
            for cert in content["certifications"]:
                if cert:
                    document.add_paragraph(str(cert), style="List Bullet")

        elif sec == "achievements" and content.get("achievements"):
            add_heading("Achievements")
            for ach in content["achievements"]:
                if ach:
                    document.add_paragraph(str(ach), style="List Bullet")

    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()
