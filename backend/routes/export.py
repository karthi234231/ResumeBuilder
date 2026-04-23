import io
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel
from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from models.resume import ResumeData

router = APIRouter()


class ExportRequest(BaseModel):
    resume: ResumeData


# ---------------------------------------------------------------------------
# Colour constants
# ---------------------------------------------------------------------------
_NAVY = RGBColor(0x1E, 0x29, 0x3B)
_INDIGO = RGBColor(0x4F, 0x46, 0xE5)
_GRAY = RGBColor(0x64, 0x74, 0x8B)
_BLACK = RGBColor(0x0F, 0x17, 0x2A)


# ---------------------------------------------------------------------------
# Low-level helpers
# ---------------------------------------------------------------------------

def _set_run_font(run, size_pt: float, bold: bool = False, color: RGBColor = None):
    run.font.size = Pt(size_pt)
    run.font.bold = bold
    if color:
        run.font.color.rgb = color


def _add_bottom_border(paragraph):
    p = paragraph._p
    pPr = p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "4")
    bottom.set(qn("w:space"), "2")
    bottom.set(qn("w:color"), "4F46E5")
    pBdr.append(bottom)
    pPr.append(pBdr)


def _section_header(doc: Document, title: str):
    para = doc.add_paragraph()
    para.paragraph_format.space_before = Pt(12)
    para.paragraph_format.space_after = Pt(2)
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = para.add_run(title.upper())
    _set_run_font(run, 11, bold=True, color=_INDIGO)
    _add_bottom_border(para)
    return para


def _bullet_paragraph(doc: Document, text: str):
    para = doc.add_paragraph(style="List Bullet")
    para.paragraph_format.space_before = Pt(0)
    para.paragraph_format.space_after = Pt(1)
    para.paragraph_format.left_indent = Inches(0.25)
    run = para.add_run(text)
    _set_run_font(run, 9.5, color=_BLACK)
    return para


def _date_range(start: str, end: str, current: bool) -> str:
    end_label = "Present" if current else (end or "")
    if start and end_label:
        return f"{start} – {end_label}"
    return start or end_label


# ---------------------------------------------------------------------------
# Document builder
# ---------------------------------------------------------------------------

def _build_document(resume: ResumeData) -> bytes:
    doc = Document()

    # --- Page margins ---
    for section in doc.sections:
        margin = Inches(0.75)
        section.top_margin = margin
        section.bottom_margin = margin
        section.left_margin = margin
        section.right_margin = margin

    # --- Name ---
    name_para = doc.add_paragraph()
    name_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    name_para.paragraph_format.space_before = Pt(0)
    name_para.paragraph_format.space_after = Pt(3)
    name_run = name_para.add_run(resume.personal.name)
    _set_run_font(name_run, 18, bold=True, color=_NAVY)

    # --- Contact line ---
    contact_parts = [
        resume.personal.email,
        resume.personal.phone,
        resume.personal.location,
        resume.personal.linkedin,
        resume.personal.github,
        resume.personal.portfolio,
    ]
    contact_line = "  ·  ".join(p for p in contact_parts if p and p.strip())
    if contact_line:
        contact_para = doc.add_paragraph()
        contact_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        contact_para.paragraph_format.space_before = Pt(0)
        contact_para.paragraph_format.space_after = Pt(4)
        contact_run = contact_para.add_run(contact_line)
        _set_run_font(contact_run, 9, color=_GRAY)

    # --- Summary ---
    if resume.summary and resume.summary.strip():
        _section_header(doc, "Summary")
        para = doc.add_paragraph()
        para.paragraph_format.space_before = Pt(2)
        para.paragraph_format.space_after = Pt(2)
        run = para.add_run(resume.summary.strip())
        _set_run_font(run, 9.5, color=_BLACK)

    # --- Experience ---
    if resume.experience:
        _section_header(doc, "Experience")
        for entry in resume.experience:
            date_str = _date_range(entry.startDate, entry.endDate, entry.current)

            # Title — Company line with right-aligned date
            entry_para = doc.add_paragraph()
            entry_para.paragraph_format.space_before = Pt(5)
            entry_para.paragraph_format.space_after = Pt(1)

            title_run = entry_para.add_run(f"{entry.title}  —  {entry.company}")
            _set_run_font(title_run, 10, bold=True, color=_NAVY)

            if date_str:
                entry_para.add_run("\t")
                date_run = entry_para.add_run(date_str)
                _set_run_font(date_run, 9.5, color=_GRAY)

                # Right-align the date via a tab stop at the right margin
                pPr = entry_para._p.get_or_add_pPr()
                tabs_el = OxmlElement("w:tabs")
                tab_el = OxmlElement("w:tab")
                tab_el.set(qn("w:val"), "right")
                tab_el.set(qn("w:pos"), "8640")
                tabs_el.append(tab_el)
                pPr.append(tabs_el)

            if entry.location and entry.location.strip():
                loc_para = doc.add_paragraph()
                loc_para.paragraph_format.space_before = Pt(0)
                loc_para.paragraph_format.space_after = Pt(1)
                loc_run = loc_para.add_run(entry.location)
                _set_run_font(loc_run, 9, color=_GRAY)

            for bullet in entry.bullets:
                if bullet and bullet.strip():
                    _bullet_paragraph(doc, bullet.strip())

    # --- Education ---
    if resume.education:
        _section_header(doc, "Education")
        for entry in resume.education:
            date_str = _date_range(entry.startDate, entry.endDate, False)

            edu_para = doc.add_paragraph()
            edu_para.paragraph_format.space_before = Pt(5)
            edu_para.paragraph_format.space_after = Pt(1)

            degree_run = edu_para.add_run(f"{entry.degree}  —  {entry.institution}")
            _set_run_font(degree_run, 10, bold=True, color=_NAVY)

            if date_str:
                edu_para.add_run("\t")
                date_run = edu_para.add_run(date_str)
                _set_run_font(date_run, 9.5, color=_GRAY)

                pPr = edu_para._p.get_or_add_pPr()
                tabs_el = OxmlElement("w:tabs")
                tab_el = OxmlElement("w:tab")
                tab_el.set(qn("w:val"), "right")
                tab_el.set(qn("w:pos"), "8640")
                tabs_el.append(tab_el)
                pPr.append(tabs_el)

            meta_parts = []
            if entry.location and entry.location.strip():
                meta_parts.append(entry.location.strip())
            if entry.gpa and entry.gpa.strip():
                meta_parts.append(f"GPA: {entry.gpa.strip()}")
            if entry.honors and entry.honors.strip():
                meta_parts.append(entry.honors.strip())

            if meta_parts:
                meta_para = doc.add_paragraph()
                meta_para.paragraph_format.space_before = Pt(0)
                meta_para.paragraph_format.space_after = Pt(1)
                meta_run = meta_para.add_run("  ·  ".join(meta_parts))
                _set_run_font(meta_run, 9, color=_GRAY)

    # --- Skills ---
    skill_categories = [
        ("Languages", resume.skills.languages),
        ("Frameworks", resume.skills.frameworks),
        ("Tools", resume.skills.tools),
        ("Databases", resume.skills.databases),
        ("Cloud", resume.skills.cloud),
    ]
    non_empty_skills = [(label, items) for label, items in skill_categories if items]

    if non_empty_skills:
        _section_header(doc, "Skills")
        for label, items in non_empty_skills:
            skills_para = doc.add_paragraph()
            skills_para.paragraph_format.space_before = Pt(2)
            skills_para.paragraph_format.space_after = Pt(1)
            label_run = skills_para.add_run(f"{label}: ")
            _set_run_font(label_run, 9.5, bold=True, color=_NAVY)
            items_run = skills_para.add_run(", ".join(items))
            _set_run_font(items_run, 9.5, color=_BLACK)

    # --- Projects ---
    if resume.projects:
        _section_header(doc, "Projects")
        for entry in resume.projects:
            proj_para = doc.add_paragraph()
            proj_para.paragraph_format.space_before = Pt(5)
            proj_para.paragraph_format.space_after = Pt(1)

            name_run = proj_para.add_run(entry.name)
            _set_run_font(name_run, 10, bold=True, color=_NAVY)

            if entry.tech:
                tech_run = proj_para.add_run(f"  [{', '.join(entry.tech)}]")
                _set_run_font(tech_run, 9.5, color=_GRAY)

            if entry.link and entry.link.strip():
                proj_para.add_run("  ")
                link_run = proj_para.add_run(entry.link.strip())
                _set_run_font(link_run, 9, color=_INDIGO)

            if entry.description and entry.description.strip():
                desc_para = doc.add_paragraph()
                desc_para.paragraph_format.space_before = Pt(1)
                desc_para.paragraph_format.space_after = Pt(1)
                desc_run = desc_para.add_run(entry.description.strip())
                _set_run_font(desc_run, 9.5, color=_BLACK)

            for bullet in entry.bullets:
                if bullet and bullet.strip():
                    _bullet_paragraph(doc, bullet.strip())

    # --- Certifications ---
    if resume.certifications:
        _section_header(doc, "Certifications")
        for entry in resume.certifications:
            cert_para = doc.add_paragraph()
            cert_para.paragraph_format.space_before = Pt(3)
            cert_para.paragraph_format.space_after = Pt(1)

            issuer_part = f"  —  {entry.issuer}" if entry.issuer and entry.issuer.strip() else ""
            cert_run = cert_para.add_run(f"{entry.name}{issuer_part}")
            _set_run_font(cert_run, 9.5, bold=True, color=_NAVY)

            meta_parts = []
            if entry.date and entry.date.strip():
                meta_parts.append(entry.date.strip())
            if entry.link and entry.link.strip():
                meta_parts.append(entry.link.strip())

            if meta_parts:
                cert_para.add_run("  ")
                meta_run = cert_para.add_run("  ·  ".join(meta_parts))
                _set_run_font(meta_run, 9, color=_GRAY)

    # --- Achievements ---
    if resume.achievements:
        _section_header(doc, "Achievements")
        for entry in resume.achievements:
            ach_para = doc.add_paragraph()
            ach_para.paragraph_format.space_before = Pt(3)
            ach_para.paragraph_format.space_after = Pt(1)

            issuer_part = f"  —  {entry.issuer}" if entry.issuer and entry.issuer.strip() else ""
            ach_run = ach_para.add_run(f"{entry.title}{issuer_part}")
            _set_run_font(ach_run, 9.5, bold=True, color=_NAVY)

            meta_parts = []
            if entry.date and entry.date.strip():
                meta_parts.append(entry.date.strip())

            if meta_parts:
                ach_para.add_run("  ")
                meta_run = ach_para.add_run("  ·  ".join(meta_parts))
                _set_run_font(meta_run, 9, color=_GRAY)

            if entry.description and entry.description.strip():
                desc_para = doc.add_paragraph()
                desc_para.paragraph_format.space_before = Pt(1)
                desc_para.paragraph_format.space_after = Pt(1)
                desc_run = desc_para.add_run(entry.description.strip())
                _set_run_font(desc_run, 9.5, color=_BLACK)

    # --- Serialise to bytes ---
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer.read()


# ---------------------------------------------------------------------------
# Route
# ---------------------------------------------------------------------------

@router.post("/export/docx")
async def export_docx(request: ExportRequest):
    try:
        docx_bytes = _build_document(request.resume)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"DOCX generation failed: {str(e)}")

    safe_name = (request.resume.personal.name or "").strip().replace(" ", "_") or "resume"
    filename = f"resume_{safe_name}.docx"

    return Response(
        content=docx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(docx_bytes)),
        },
    )
