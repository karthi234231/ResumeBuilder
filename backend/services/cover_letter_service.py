"""
Cover Letter Generation Service.

Spec: cover_letter
  inputs:     resume_json + job_description + company_name
  modes:      ["formal", "startup", "technical"]
  pipeline:
    1. extract_highlights  — pull all meaningful content from resume_json
    2. rank_by_jd          — embed highlights + JD, cosine-rank, keep top-5
    3. match_jd            — embed JD requirements, find matched / missing
    4. generate            — Gemini LLM × 3 tones in parallel (asyncio.gather)
    5. personalize         — company name, candidate name, job title
    6. export              — PDF (playwright), DOCX (python-docx), LaTeX
  output:
    3 editable variants, each with pdf_b64 + docx_b64 + latex

Embedding model: reuses the MiniLM-L6-v2 already warmed at startup by
quick_ats_service — zero additional cold-load cost.

Gemini chain: gemini-2.5-flash → gemini-2.0-flash → gemini-2.0-flash-lite
with rule-based fallback when GEMINI_API_KEY is absent.
"""

from __future__ import annotations

import asyncio
import base64
import io
import os
import re
import textwrap
from dataclasses import dataclass
from typing import Optional

# ─── Embeddings — reuse model already loaded by quick_ats_service ─────────────
_SBERT_LOCAL: object = None   # cached reference for this module


def _get_sbert():
    global _SBERT_LOCAL
    if _SBERT_LOCAL is not None:
        return _SBERT_LOCAL
    # Try to reuse the model already loaded at startup
    try:
        from services.quick_ats_service import _SBERT_MODEL as _ats_model  # type: ignore[attr-defined]
        if _ats_model is not None:
            _SBERT_LOCAL = _ats_model
            return _SBERT_LOCAL
    except Exception:
        pass
    # Load fresh (cold path — only happens if quick_ats warmup hasn't run)
    try:
        from sentence_transformers import SentenceTransformer
        _SBERT_LOCAL = SentenceTransformer("all-MiniLM-L6-v2")
    except Exception:
        _SBERT_LOCAL = None
    return _SBERT_LOCAL


# ─── Sklearn (cosine similarity) ──────────────────────────────────────────────
try:
    from sklearn.metrics.pairwise import cosine_similarity as _cos_sim
    import numpy as np
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

# ─── Gemini LLM ───────────────────────────────────────────────────────────────
try:
    import google.generativeai as genai
    _GEMINI_KEY = os.getenv("GEMINI_API_KEY", "")
    if _GEMINI_KEY:
        genai.configure(api_key=_GEMINI_KEY)
    GEMINI_AVAILABLE = bool(_GEMINI_KEY)
except ImportError:
    GEMINI_AVAILABLE = False

_GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite"]

# ─── python-docx ──────────────────────────────────────────────────────────────
try:
    import docx
    from docx.shared import Pt, RGBColor
    from docx.enum.text import WD_ALIGN_PARAGRAPH
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False

# ─── Playwright ───────────────────────────────────────────────────────────────
try:
    from playwright.async_api import async_playwright
    PLAYWRIGHT_AVAILABLE = True
except ImportError:
    PLAYWRIGHT_AVAILABLE = False


# ─── Data Structures ──────────────────────────────────────────────────────────
@dataclass
class CoverLetterVariant:
    mode:     str            # "formal" | "startup" | "technical"
    content:  str            # plain text, paragraphs separated by \n\n
    pdf_b64:  Optional[str]  # base64-encoded PDF
    docx_b64: str            # base64-encoded DOCX (always present)
    latex:    str            # LaTeX source


@dataclass
class CoverLetterResult:
    variants:             list[CoverLetterVariant]
    highlights:           list[str]   # top-5 resume highlights used
    matched_requirements: list[str]
    missing_requirements: list[str]
    candidate_name:       str
    company_name:         str
    job_title:            str


# ─── 1. Extract highlights from resume_json ───────────────────────────────────
def extract_resume_highlights(resume_json: dict) -> list[str]:
    """
    Pull all meaningful content items from the resume JSON.
    Handles multiple common key naming conventions (camelCase, snake_case, spaces).
    Returns a flat list of content strings suitable for embedding.
    """
    items: list[str] = []

    def _get(d: dict, *keys: str, default=""):
        for k in keys:
            if k in d:
                return d[k]
        return default

    # Summary / objective
    summary = _get(resume_json, "summary", "objective", "profile", "about")
    if summary and isinstance(summary, str):
        items.append(summary.strip())

    # Experience bullets
    experience = _get(resume_json, "experience", "work_experience", "workExperience", "work", default=[])
    if isinstance(experience, list):
        for exp in experience:
            if not isinstance(exp, dict):
                continue
            role = _get(exp, "role", "title", "position", "jobTitle")
            company = _get(exp, "company", "employer", "organization")
            if role and company:
                items.append(f"{role} at {company}")
            bullets = _get(exp, "bullets", "highlights", "achievements", "description", "responsibilities", default=[])
            if isinstance(bullets, list):
                items.extend(b.strip() for b in bullets if isinstance(b, str) and b.strip())
            elif isinstance(bullets, str):
                items.append(bullets.strip())

    # Skills
    skills = _get(resume_json, "skills", "technical_skills", "technicalSkills", default=[])
    if isinstance(skills, list):
        # Flatten skill categories
        for sk in skills:
            if isinstance(sk, str):
                items.append(sk)
            elif isinstance(sk, dict):
                cat = _get(sk, "category", "name", "type")
                skill_list = _get(sk, "skills", "items", "technologies", default=[])
                if isinstance(skill_list, list):
                    all_sk = ", ".join(str(s) for s in skill_list if s)
                    items.append(f"{cat}: {all_sk}" if cat else all_sk)
    elif isinstance(skills, dict):
        for cat, vals in skills.items():
            if isinstance(vals, list):
                items.append(f"{cat}: {', '.join(str(v) for v in vals)}")

    # Education
    education = _get(resume_json, "education", default=[])
    if isinstance(education, list):
        for edu in education:
            if not isinstance(edu, dict):
                continue
            degree = _get(edu, "degree", "qualification")
            institution = _get(edu, "institution", "school", "university")
            if degree and institution:
                items.append(f"{degree} from {institution}")

    # Projects
    projects = _get(resume_json, "projects", default=[])
    if isinstance(projects, list):
        for proj in projects:
            if not isinstance(proj, dict):
                continue
            name = _get(proj, "name", "title")
            desc = _get(proj, "description", "summary")
            if name and desc:
                items.append(f"Project: {name} — {desc}")

    # Certifications
    certs = _get(resume_json, "certifications", "certificates", default=[])
    if isinstance(certs, list):
        for cert in certs:
            if isinstance(cert, str):
                items.append(f"Certified: {cert}")
            elif isinstance(cert, dict):
                name = _get(cert, "name", "title")
                if name:
                    items.append(f"Certified: {name}")

    return [i for i in items if len(i) > 10][:60]   # cap at 60 items


# ─── 2. Rank highlights by JD relevance (embeddings + cosine) ─────────────────
def rank_highlights_by_jd(highlights: list[str], jd_text: str, top_k: int = 5) -> list[str]:
    """
    Embed all highlights and the JD, compute cosine similarity, return top-k.
    Falls back to first-k if embeddings unavailable.
    """
    if not highlights:
        return []
    if not SKLEARN_AVAILABLE:
        return highlights[:top_k]

    model = _get_sbert()
    if model is None:
        return highlights[:top_k]

    try:
        all_texts = highlights + [jd_text[:1024]]  # cap JD for speed
        embeddings = model.encode(all_texts, show_progress_bar=False, batch_size=32)
        jd_vec = embeddings[-1].reshape(1, -1)
        highlight_vecs = embeddings[:-1]
        sims = _cos_sim(highlight_vecs, jd_vec).flatten()
        top_indices = np.argsort(sims)[::-1][:top_k]
        return [highlights[i] for i in top_indices]
    except Exception:
        return highlights[:top_k]


# ─── 3. Extract JD requirements and match against resume ──────────────────────
_REQ_SECTION_HEADERS = re.compile(
    r"(?i)^(?:requirements?|qualifications?|what\s+you'?l?l?\s+(?:bring|need|have)|"
    r"must\s+have|nice\s+to\s+have|skills?\s+(?:required|needed)|responsibilities?)",
)
_BULLET_CLEAN = re.compile(r"^[\s•\-–—*►▸◆▶✓✔○●]+")
_MIN_REQ_LEN = 20


def extract_jd_requirements(jd_text: str) -> list[str]:
    """
    Heuristically extract requirement lines from a job description.
    Looks for requirement section headers and pulls subsequent bullet lines.
    Falls back to all substantial non-header lines.
    """
    lines = jd_text.splitlines()
    requirements: list[str] = []
    in_section = False

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        if _REQ_SECTION_HEADERS.match(stripped):
            in_section = True
            continue
        # End of section if we hit another header-like line (all caps, ends with colon, etc.)
        if in_section and len(stripped) < 60 and (stripped.endswith(":") or stripped.isupper()):
            in_section = False
        if in_section:
            cleaned = _BULLET_CLEAN.sub("", stripped)
            if len(cleaned) >= _MIN_REQ_LEN:
                requirements.append(cleaned)

    # Fallback: pull all substantial bullet-like lines
    if not requirements:
        for line in lines:
            stripped = line.strip()
            if stripped.startswith(("•", "-", "–", "*", "►", "▸")) or (
                stripped and len(stripped) >= _MIN_REQ_LEN
            ):
                cleaned = _BULLET_CLEAN.sub("", stripped)
                if len(cleaned) >= _MIN_REQ_LEN:
                    requirements.append(cleaned)

    # Deduplicate while preserving order
    seen: set[str] = set()
    deduped = []
    for r in requirements:
        key = r.lower()[:60]
        if key not in seen:
            seen.add(key)
            deduped.append(r)

    return deduped[:25]  # cap at 25


def match_requirements(
    resume_json: dict,
    requirements: list[str],
    threshold: float = 0.45,
) -> tuple[list[str], list[str]]:
    """
    For each JD requirement, compute max cosine similarity to any resume content.
    Returns (matched, missing) lists.
    Falls back to heuristic keyword matching if embeddings unavailable.
    """
    if not requirements:
        return [], []

    # Build resume corpus for matching
    highlights = extract_resume_highlights(resume_json)
    if not highlights:
        return [], requirements[:]

    model = _get_sbert()

    if model is not None and SKLEARN_AVAILABLE:
        try:
            all_texts = highlights + requirements
            embeddings = model.encode(all_texts, show_progress_bar=False, batch_size=32)
            h_vecs = embeddings[:len(highlights)]
            r_vecs = embeddings[len(highlights):]
            # For each requirement, find max similarity to any highlight
            sims = _cos_sim(r_vecs, h_vecs)  # shape: (n_req, n_highlights)
            max_sims = sims.max(axis=1)
            matched = [r for r, s in zip(requirements, max_sims) if s >= threshold]
            missing = [r for r, s in zip(requirements, max_sims) if s < threshold]
            return matched, missing
        except Exception:
            pass

    # Heuristic fallback: keyword overlap
    resume_text = " ".join(highlights).lower()
    matched, missing = [], []
    for req in requirements:
        words = set(re.findall(r"\b[a-z]{3,}\b", req.lower()))
        overlap = sum(1 for w in words if w in resume_text)
        if overlap >= max(1, len(words) * 0.3):
            matched.append(req)
        else:
            missing.append(req)
    return matched, missing


# ─── 4. Candidate info extraction ─────────────────────────────────────────────
def _extract_candidate_info(resume_json: dict) -> dict:
    """Extract name, current role, email from resume_json."""
    def _get(d, *keys, default=""):
        for k in keys:
            if k in d:
                return d[k]
        return default

    name = _get(resume_json, "name", "full_name", "fullName", "candidate_name")
    email = _get(resume_json, "email", "contact_email")
    phone = _get(resume_json, "phone", "mobile", "contact_phone")

    # Current role: first experience entry's title, or explicit field
    current_role = _get(resume_json, "current_role", "currentRole", "title", "headline")
    if not current_role:
        experience = _get(resume_json, "experience", "work_experience", "workExperience", default=[])
        if isinstance(experience, list) and experience:
            first_exp = experience[0]
            if isinstance(first_exp, dict):
                current_role = _get(first_exp, "role", "title", "position", "jobTitle")

    return {
        "name":         str(name).strip() if name else "Applicant",
        "email":        str(email).strip() if email else "",
        "phone":        str(phone).strip() if phone else "",
        "current_role": str(current_role).strip() if current_role else "Professional",
    }


def _jd_job_title(jd_text: str) -> str:
    """
    Best-effort extraction of the job title from the JD text.
    Looks at the first non-empty line or common header patterns.
    """
    lines = [l.strip() for l in jd_text.splitlines() if l.strip()]
    if not lines:
        return "the role"
    # First line is usually the job title
    first = lines[0]
    # If it looks like a sentence (long or has multiple words in sentence case), take it
    if len(first.split()) <= 8:
        return first
    # Otherwise look for "Job Title:", "Position:", etc.
    for line in lines[:10]:
        m = re.match(r"(?i)(?:job\s+title|position|role|opening)[:\s]+(.+)", line)
        if m:
            return m.group(1).strip()
    return first[:60]


# ─── 5. LLM Prompt Construction ───────────────────────────────────────────────
_TONE_INSTRUCTIONS: dict[str, str] = {
    "formal": (
        "Write in a formal, professional tone. Use traditional cover letter structure:\n"
        "- Opening paragraph: express interest and mention the role + company by name\n"
        "- Body paragraph 1: highlight 2-3 most relevant achievements (use specific metrics)\n"
        "- Body paragraph 2: connect skills to company needs\n"
        "- Closing paragraph: call to action and gratitude\n"
        "Use 'Dear Hiring Manager,' as the salutation. Keep to 3-4 paragraphs, ~250 words."
    ),
    "startup": (
        "Write in an energetic, conversational startup tone. Be direct and enthusiastic:\n"
        "- Open with a hook — what excites you about this company/problem\n"
        "- 1-2 paragraphs: specific achievements that show you can move fast and ship\n"
        "- Close with genuine enthusiasm and a clear call to action\n"
        "Use 'Hi [Company] team,' as the salutation. Keep it punchy, ~200 words max."
    ),
    "technical": (
        "Write in a concise, technical tone aimed at engineering managers:\n"
        "- Lead with your technical stack and most impressive quantified achievement\n"
        "- One paragraph on specific technical skills matching the JD requirements\n"
        "- One paragraph on collaboration/impact (code review, mentoring, system design)\n"
        "- Short, direct closing\n"
        "Use 'Dear Hiring Team,' as the salutation. Use technical terminology naturally. ~220 words."
    ),
}


def _build_prompt(
    candidate: dict,
    company_name: str,
    job_title: str,
    highlights: list[str],
    matched_reqs: list[str],
    jd_snippet: str,
    mode: str,
) -> str:
    h_list = "\n".join(f"  - {h}" for h in highlights)
    m_list = "\n".join(f"  - {r}" for r in matched_reqs[:8])
    tone_instr = _TONE_INSTRUCTIONS.get(mode, _TONE_INSTRUCTIONS["formal"])

    return f"""You are an expert career coach writing a cover letter.

## Candidate Information
Name: {candidate['name']}
Current Role: {candidate['current_role']}
Email: {candidate['email']}

## Target Role
Company: {company_name}
Position: {job_title}

## Top Resume Highlights (most relevant to this JD)
{h_list}

## Matched JD Requirements (candidate has these)
{m_list}

## JD Excerpt (first 400 characters)
{jd_snippet[:400]}

## Tone & Format Instructions
{tone_instr}

## Output Rules
- Output ONLY the cover letter text. No explanations, no markdown headers, no "Here is the cover letter:" preamble.
- Do NOT include the date, address block, or subject line — those will be added separately.
- Paragraphs separated by blank lines.
- Replace [Company] with the actual company name: {company_name}
- Replace [Position] with: {job_title}
"""


# ─── 6. LLM Generation ────────────────────────────────────────────────────────
async def _call_gemini(prompt: str) -> Optional[str]:
    """Try Gemini model chain, return raw text or None."""
    if not GEMINI_AVAILABLE:
        return None
    for model_name in _GEMINI_MODELS:
        try:
            model = genai.GenerativeModel(model_name)
            loop = asyncio.get_running_loop()
            response = await loop.run_in_executor(
                None, lambda m=model, p=prompt: m.generate_content(p)
            )
            text = response.text.strip()
            if text:
                return text
        except Exception:
            continue
    return None


def _rule_based_cover_letter(
    candidate: dict,
    company_name: str,
    job_title: str,
    highlights: list[str],
    matched_reqs: list[str],
    mode: str,
) -> str:
    """
    Rule-based fallback when Gemini is unavailable.
    Produces a grammatically correct but template-driven cover letter.
    """
    name = candidate["name"]
    role = candidate["current_role"]
    h1 = highlights[0] if highlights else f"extensive experience as {role}"
    h2 = highlights[1] if len(highlights) > 1 else "delivering high-quality results"
    h3 = highlights[2] if len(highlights) > 2 else "collaborating effectively with cross-functional teams"
    reqs = ", ".join(matched_reqs[:3]) if matched_reqs else "the key requirements listed"

    if mode == "startup":
        salutation = f"Hi {company_name} team,"
        opening = (
            f"I'm thrilled to apply for the {job_title} role at {company_name}. "
            f"Your work on solving real-world problems at scale is exactly the kind of mission I want to contribute to."
        )
        body1 = (
            f"In my current role as {role}, I've focused on {h1}. "
            f"Most recently, I tackled {h2}, which directly maps to your need for {reqs}."
        )
        body2 = (
            f"I move fast, write clean code, and care deeply about shipping things that matter. "
            f"I'm confident I can hit the ground running and make an immediate impact."
        )
        closing = (
            f"I'd love to chat about how I can help {company_name} grow. Thanks for considering my application!"
        )
    elif mode == "technical":
        salutation = "Dear Hiring Team,"
        opening = (
            f"I am applying for the {job_title} position at {company_name}. "
            f"My background as {role} aligns directly with your technical requirements."
        )
        body1 = (
            f"Technically, I bring: {h1}. "
            f"My experience with {h2} gives me strong foundational knowledge in {reqs}."
        )
        body2 = (
            f"Beyond individual contribution, I prioritize code quality, documentation, and knowledge sharing. "
            f"I have a track record of {h3} that helps engineering teams deliver reliably."
        )
        closing = (
            f"I look forward to discussing how my technical background can benefit {company_name}. "
            f"Thank you for your time."
        )
    else:  # formal
        salutation = "Dear Hiring Manager,"
        opening = (
            f"I am writing to express my strong interest in the {job_title} position at {company_name}. "
            f"With my background as {role}, I am confident I can make a meaningful contribution to your team."
        )
        body1 = (
            f"Throughout my career, I have demonstrated: {h1}. "
            f"Additionally, {h2} has prepared me well to address {reqs}."
        )
        body2 = (
            f"I am particularly drawn to {company_name}'s commitment to excellence and innovation. "
            f"My experience with {h3} positions me to contribute from day one."
        )
        closing = (
            f"I welcome the opportunity to discuss how my skills and experience align with {company_name}'s needs. "
            f"Thank you for your consideration."
        )

    return "\n\n".join([salutation, opening, body1, body2, closing])


async def _generate_variant_content(
    candidate: dict,
    company_name: str,
    job_title: str,
    highlights: list[str],
    matched_reqs: list[str],
    jd_text: str,
    mode: str,
) -> str:
    """Generate cover letter content for one mode. Returns plain text."""
    prompt = _build_prompt(candidate, company_name, job_title, highlights, matched_reqs, jd_text, mode)
    result = await _call_gemini(prompt)
    if result:
        # Strip any accidental markdown fences
        result = re.sub(r"^```[a-z]*\n?", "", result, flags=re.MULTILINE)
        result = re.sub(r"\n?```$", "", result, flags=re.MULTILINE)
        return result.strip()
    return _rule_based_cover_letter(candidate, company_name, job_title, highlights, matched_reqs, mode)


# ─── 7. Export: DOCX ──────────────────────────────────────────────────────────
def _to_docx(content: str, candidate_name: str, company_name: str, job_title: str) -> bytes:
    """Convert cover letter plain text to a formatted DOCX."""
    if not DOCX_AVAILABLE:
        # Minimal fallback: plain bytes of the text
        return content.encode("utf-8")

    document = docx.Document()

    # Page margins
    from docx.shared import Inches, Pt as _Pt_inner  # noqa: PLC0415
    for section in document.sections:
        section.top_margin    = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin   = Inches(1.25)
        section.right_margin  = Inches(1.25)

    # Document title / heading
    heading = document.add_heading(candidate_name, level=1)
    heading.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = heading.runs[0]
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)  # dark slate

    # Sub-heading: position applied for
    sub = document.add_paragraph(f"Application for: {job_title} — {company_name}")
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub.runs[0].font.size = Pt(11)
    sub.runs[0].font.color.rgb = RGBColor(0x6B, 0x72, 0x80)

    document.add_paragraph()  # spacer

    # Body paragraphs
    paragraphs = [p.strip() for p in content.split("\n\n") if p.strip()]
    for i, para_text in enumerate(paragraphs):
        p = document.add_paragraph(para_text)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.runs[0].font.size = Pt(11)
        p.runs[0].font.name = "Calibri"
        # Add spacing between paragraphs
        p.paragraph_format.space_after = _Pt_inner(6)

    buf = io.BytesIO()
    document.save(buf)
    return buf.getvalue()


# ─── 8. Export: LaTeX ─────────────────────────────────────────────────────────
def _to_latex(content: str, candidate_name: str, company_name: str, job_title: str) -> str:
    """
    Wrap cover letter content in a clean LaTeX letter document.
    Uses the standard 'letter' class for maximum compiler compatibility.
    """
    # Split content into paragraphs
    paras = [p.strip() for p in content.split("\n\n") if p.strip()]

    # First paragraph is often the salutation — extract it if it matches
    salutation = ""
    body_paras  = paras
    if paras and re.match(r"(?i)^(dear|hi\s+\w|hello)", paras[0]):
        salutation = paras[0]
        body_paras  = paras[1:]

    # Last paragraph might be a closing line — extract "Sincerely," etc.
    closing = ""
    if body_paras and re.match(r"(?i)^(sincerely|regards|best|thank\s+you|warm\s+regards|cheers)", body_paras[-1]):
        closing = body_paras[-1]
        body_paras = body_paras[:-1]

    def _escape(s: str) -> str:
        """Escape special LaTeX characters."""
        for old, new in [
            ("\\", r"\textbackslash{}"),
            ("&",  r"\&"),
            ("%",  r"\%"),
            ("$",  r"\$"),
            ("#",  r"\#"),
            ("_",  r"\_"),
            ("{",  r"\{"),
            ("}",  r"\}"),
            ("~",  r"\textasciitilde{}"),
            ("^",  r"\textasciicircum{}"),
        ]:
            s = s.replace(old, new)
        return s

    body_latex = "\n\n".join(_escape(p) for p in body_paras)
    sal = _escape(salutation) if salutation else r"Dear Hiring Manager,"
    clos = _escape(closing.split(",")[0]) if closing else "Sincerely"

    return textwrap.dedent(f"""\
        \\documentclass{{letter}}
        \\usepackage[T1]{{fontenc}}
        \\usepackage[utf8]{{inputenc}}
        \\usepackage{{geometry}}
        \\geometry{{margin=1in}}
        \\usepackage{{microtype}}
        \\usepackage{{lmodern}}

        \\signature{{{_escape(candidate_name)}}}
        \\address{{}}

        \\begin{{document}}

        \\begin{{letter}}{{{_escape(company_name)}}}

        \\opening{{{sal}}}

        {body_latex}

        \\closing{{{clos},}}

        \\end{{letter}}
        \\end{{document}}
    """)


# ─── 9. Export: PDF ───────────────────────────────────────────────────────────
async def _to_pdf(
    content: str,
    candidate_name: str,
    company_name: str,
    job_title: str,
) -> Optional[bytes]:
    """
    Render cover letter as PDF via headless Chromium (playwright).
    Returns raw PDF bytes, or None if playwright is unavailable.
    """
    if not PLAYWRIGHT_AVAILABLE:
        return None

    import html as _html
    import tempfile
    from pathlib import Path

    # Build styled HTML
    paras = [p.strip() for p in content.split("\n\n") if p.strip()]
    para_html = "".join(f"<p>{_html.escape(p)}</p>" for p in paras)

    html_doc = (
        "<!DOCTYPE html><html><head>"
        '<meta charset="UTF-8">'
        "<style>"
        "body { font-family: Georgia, 'Times New Roman', serif; font-size: 12pt; "
        "       max-width: 720px; margin: 60px auto; color: #1a202c; line-height: 1.7; }"
        "h1 { font-size: 18pt; text-align: center; margin-bottom: 4px; color: #1f2937; }"
        ".subtitle { text-align: center; color: #6b7280; font-size: 11pt; margin-bottom: 32px; }"
        "p { margin: 0 0 14px 0; text-align: justify; }"
        "</style></head><body>"
        f"<h1>{_html.escape(candidate_name)}</h1>"
        f'<div class="subtitle">{_html.escape(job_title)} — {_html.escape(company_name)}</div>'
        f"{para_html}"
        "</body></html>"
    )

    with tempfile.TemporaryDirectory(prefix="cl_pdf_") as tmpdir:
        html_path = Path(tmpdir) / "cover_letter.html"
        pdf_path  = Path(tmpdir) / "cover_letter.pdf"
        html_path.write_text(html_doc, encoding="utf-8")
        html_uri = html_path.as_uri()

        try:
            async with async_playwright() as p:
                browser = await asyncio.wait_for(
                    p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"]),
                    timeout=30,
                )
                page = await browser.new_page()
                await page.goto(html_uri, wait_until="load")
                await page.pdf(
                    path=str(pdf_path),
                    format="A4",
                    margin={"top": "1in", "bottom": "1in", "left": "1.25in", "right": "1.25in"},
                    print_background=True,
                )
                await browser.close()

            if pdf_path.exists():
                return pdf_path.read_bytes()
        except Exception:
            pass

    return None


# ─── 10. Main Orchestrator ────────────────────────────────────────────────────
async def generate_cover_letter(
    resume_json:     dict,
    job_description: str,
    company_name:    str,
    job_title_hint:  str = "",
) -> CoverLetterResult:
    """
    Full cover letter generation pipeline.

    Args:
        resume_json:     Structured resume data (any common key convention).
        job_description: Full job description text.
        company_name:    Target company name.
        job_title_hint:  Optional override for the role title (auto-detected from JD if empty).

    Returns:
        CoverLetterResult with 3 variants (formal, startup, technical),
        each having pdf_b64, docx_b64, and latex.
    """
    # ── Extract candidate info ─────────────────────────────────────────────────
    candidate = _extract_candidate_info(resume_json)
    job_title  = job_title_hint.strip() or _jd_job_title(job_description)

    # ── Stage 1: Extract all resume highlights ────────────────────────────────
    all_highlights = extract_resume_highlights(resume_json)

    # ── Stage 2: Rank highlights by relevance to JD ───────────────────────────
    top_highlights = rank_highlights_by_jd(all_highlights, job_description, top_k=5)

    # ── Stage 3: Extract JD requirements and match ────────────────────────────
    requirements = extract_jd_requirements(job_description)
    matched_reqs, missing_reqs = match_requirements(resume_json, requirements)

    # ── Stage 4: Generate 3 variants in parallel ──────────────────────────────
    modes = ["formal", "startup", "technical"]
    contents = await asyncio.gather(*(
        _generate_variant_content(
            candidate, company_name, job_title,
            top_highlights, matched_reqs, job_description, mode
        )
        for mode in modes
    ))

    # ── Stage 5: Export each variant ─────────────────────────────────────────
    variants: list[CoverLetterVariant] = []
    for mode, content in zip(modes, contents):
        # DOCX — synchronous, always available
        docx_bytes = _to_docx(content, candidate["name"], company_name, job_title)
        docx_b64   = base64.b64encode(docx_bytes).decode("ascii")

        # PDF — async playwright (may be None)
        pdf_bytes = await _to_pdf(content, candidate["name"], company_name, job_title)
        pdf_b64   = base64.b64encode(pdf_bytes).decode("ascii") if pdf_bytes else None

        # LaTeX — synchronous, always available
        latex_src = _to_latex(content, candidate["name"], company_name, job_title)

        variants.append(CoverLetterVariant(
            mode=mode,
            content=content,
            pdf_b64=pdf_b64,
            docx_b64=docx_b64,
            latex=latex_src,
        ))

    return CoverLetterResult(
        variants=variants,
        highlights=top_highlights,
        matched_requirements=matched_reqs,
        missing_requirements=missing_reqs,
        candidate_name=candidate["name"],
        company_name=company_name,
        job_title=job_title,
    )
