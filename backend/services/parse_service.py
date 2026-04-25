"""
Resume parser — zero required external API dependencies.
Optional: install spaCy + en_core_web_sm for improved NER-based extraction.
Optional: set GEMINI_API_KEY in .env for AI-powered fallback on scanned/complex PDFs.

Core design principles:
  - Every section is detected by CONTENT INTENT, not just header keywords.
    "AWARDS & RECOGNITION" → achievements; "AWS Certified…" → certifications.
  - Bullets are merged upward when they are too short to stand alone (< 85 chars).
  - Project descriptions are kept verbatim — never rewritten or enhanced.
  - Bullet merging is applied to all sections that produce bullet lists.
  - The parser is deliberately conservative: partial results with empty fields
    are always preferred over crashing.
  - Collect-first approach: ALL lines are collected verbatim before any formatting
    decisions. Nothing is silently discarded.
  - Block-based entry detection: blank lines and title-line heuristics identify
    where one entry ends and the next begins.
  - Gemini fallback: when regex extraction yields poor results (scanned PDF,
    multi-column layout, complex formatting), Gemini Vision reads the file
    visually and returns structured JSON in one shot.
"""
import base64
import io
import json
import os
import re
import threading
import time
import unicodedata
import uuid
from typing import Optional

import fitz          # PyMuPDF
from docx import Document
from dotenv import load_dotenv

load_dotenv()

# ── Optional spaCy NER ───────────────────────────────────────────────────────
_nlp = None
NER_AVAILABLE = False
try:
    import spacy  # type: ignore
    _nlp = spacy.load("en_core_web_sm")

    # ── Resume-domain EntityRuler ─────────────────────────────────────────────
    # Added BEFORE the existing NER component so our rule-based labels take
    # priority over the statistical model for resume-specific entity types.
    if not _nlp.has_pipe("resume_ruler"):
        # Use before="ner" only when the pipeline has an "ner" component
        # (en_core_web_sm always does, but guard against custom models)
        if _nlp.has_pipe("ner"):
            ruler = _nlp.add_pipe("entity_ruler", name="resume_ruler", before="ner")
        else:
            ruler = _nlp.add_pipe("entity_ruler", name="resume_ruler")

        # ── JOB_TITLE patterns ────────────────────────────────────────────────
        _JOB_TITLE_TERMS = [
            "software engineer", "senior software engineer", "staff software engineer",
            "principal engineer", "lead engineer", "engineering manager",
            "software developer", "full stack developer", "backend developer",
            "frontend developer", "full-stack developer", "web developer",
            "mobile developer", "ios developer", "android developer",
            "data scientist", "data engineer", "data analyst", "ml engineer",
            "machine learning engineer", "ai engineer", "research scientist",
            "devops engineer", "site reliability engineer", "sre", "platform engineer",
            "cloud engineer", "cloud architect", "solutions architect",
            "software architect", "system architect", "technical architect",
            "product manager", "technical product manager", "program manager",
            "engineering lead", "tech lead", "technical lead",
            "vp engineering", "vp of engineering", "cto", "chief technology officer",
            "director of engineering", "head of engineering",
            "qa engineer", "test engineer", "sdet", "automation engineer",
            "security engineer", "cybersecurity engineer", "network engineer",
            "database administrator", "dba", "systems administrator",
            "business analyst", "systems analyst", "scrum master",
            "ui developer", "ux developer", "ui/ux designer",
            "embedded engineer", "firmware engineer", "hardware engineer",
            "intern", "software intern", "engineering intern",
            "associate engineer", "junior engineer", "junior developer",
        ]
        _job_title_patterns = [
            {"label": "JOB_TITLE", "pattern": term} for term in _JOB_TITLE_TERMS
        ]
        _job_title_patterns += [
            {"label": "JOB_TITLE", "pattern": [{"LOWER": w} for w in term.split()]}
            for term in _JOB_TITLE_TERMS if len(term.split()) > 1
        ]

        # ── DEGREE patterns ───────────────────────────────────────────────────
        _DEGREE_STRINGS = [
            "b.tech", "m.tech", "b.e", "m.e", "b.sc", "m.sc", "bsc", "msc",
            "b.com", "m.com", "bcom", "mcom", "mba", "phd", "ph.d", "ph.d.",
            "bachelor of technology", "master of technology",
            "bachelor of engineering", "master of engineering",
            "bachelor of science", "master of science",
            "bachelor of commerce", "master of commerce",
            "bachelor of arts", "master of arts",
            "bachelor of computer applications", "bca",
            "master of computer applications", "mca",
            "bachelor of business administration", "bba",
            "master of business administration",
            "doctor of philosophy",
            "associate degree", "associate of science",
            "b.s.", "m.s.", "b.a.", "m.a.", "llb", "llm",
            "b.arch", "m.arch",
            "diploma", "advanced diploma",
            "high school diploma", "ged",
            "10th", "12th", "ssc", "hsc", "cbse", "icse",
        ]
        _degree_patterns = [
            {"label": "DEGREE", "pattern": d} for d in _DEGREE_STRINGS
        ]
        _degree_patterns += [
            {"label": "DEGREE", "pattern": [{"LOWER": w} for w in d.split()]}
            for d in _DEGREE_STRINGS if len(d.split()) > 1
        ]

        # ── INSTITUTION patterns ──────────────────────────────────────────────
        _INSTITUTION_STRINGS = [
            "iit bombay", "iit delhi", "iit madras", "iit kanpur", "iit kharagpur",
            "iit roorkee", "iit guwahati", "iit hyderabad", "iit bhubaneswar",
            "iit indore", "iit jodhpur", "iit mandi", "iit patna", "iit tirupati",
            "nit warangal", "nit trichy", "nit surathkal", "nit calicut",
            "nit rourkela", "nit silchar", "nit kurukshetra",
            "bits pilani", "bits goa", "bits hyderabad",
            "iiit hyderabad", "iiit bangalore", "iiit delhi", "iiit allahabad",
            "vit vellore", "vit chennai", "srm university", "amity university",
            "manipal university", "manipal institute of technology",
            "anna university", "pune university", "mumbai university",
            "delhi university", "university of delhi",
            "mit", "stanford university", "harvard university",
            "carnegie mellon university", "cmu", "georgia tech",
            "university of california", "uc berkeley", "ucla", "ucsd",
            "university of michigan", "university of texas", "ut austin",
            "university of illinois", "uiuc",
            "columbia university", "cornell university", "yale university",
            "princeton university", "nyu", "new york university",
            "oxford university", "cambridge university",
        ]
        _inst_patterns = [
            {"label": "INSTITUTION", "pattern": s} for s in _INSTITUTION_STRINGS
        ]
        _inst_patterns += [
            {"label": "INSTITUTION", "pattern": [{"LOWER": w} for w in s.split()]}
            for s in _INSTITUTION_STRINGS if len(s.split()) > 1
        ]

        # ── COMPANY patterns ──────────────────────────────────────────────────
        _COMPANY_STRINGS = [
            "google", "microsoft", "amazon", "meta", "apple", "netflix", "uber",
            "airbnb", "twitter", "linkedin", "salesforce", "oracle", "ibm",
            "intel", "nvidia", "amd", "qualcomm", "broadcom",
            "infosys", "tcs", "wipro", "hcl", "cognizant", "tech mahindra",
            "accenture", "capgemini", "deloitte", "pwc", "kpmg", "ey",
            "jpmorgan", "jp morgan", "goldman sachs", "morgan stanley",
            "citibank", "bank of america", "wells fargo", "barclays",
            "paypal", "stripe", "square", "visa", "mastercard",
            "adobe", "atlassian", "servicenow", "workday", "sap", "vmware",
            "cisco", "juniper", "palo alto networks", "crowdstrike",
            "spotify", "snapchat", "tiktok", "bytedance",
            "samsung", "lg", "sony", "toshiba", "fujitsu", "nec",
            "zoho", "freshworks", "razorpay", "swiggy", "zomato",
            "flipkart", "paytm", "ola", "meesho",
            "mphasis", "hexaware", "mindtree", "niit technologies",
        ]
        _company_patterns = [
            {"label": "COMPANY", "pattern": c} for c in _COMPANY_STRINGS
        ]
        _company_patterns += [
            {"label": "COMPANY", "pattern": [{"LOWER": w} for w in c.split()]}
            for c in _COMPANY_STRINGS if len(c.split()) > 1
        ]

        # ── SKILL patterns ────────────────────────────────────────────────────
        _SKILL_STRINGS = [
            "langchain", "llamaindex", "crewai", "dspy", "autogen",
            "pinecone", "weaviate", "chroma", "qdrant", "faiss",
            "vllm", "ollama", "hugging face", "transformers", "diffusers",
            "openai", "anthropic", "gemini", "mistral", "llama",
            "supabase", "neon", "planetscale", "turso", "cockroachdb",
            "bun", "deno", "htmx", "astro", "remix",
            "shadcn", "radix ui", "tanstack", "zustand", "jotai",
            "prisma", "drizzle", "sqlalchemy", "tortoise",
            "celery", "dramatiq", "rq", "apscheduler",
            "pydantic", "marshmallow", "typer", "click",
            "pytest", "vitest", "playwright", "cypress", "storybook",
            "github copilot", "cursor", "tabnine",
            "datadog", "grafana", "prometheus", "jaeger", "opentelemetry",
            "pulumi", "crossplane", "argo cd", "flux cd",
            "apache airflow", "dagster", "prefect", "dbt", "great expectations",
        ]
        _skill_patterns = [
            {"label": "SKILL", "pattern": s} for s in _SKILL_STRINGS
        ]
        _skill_patterns += [
            {"label": "SKILL", "pattern": [{"LOWER": w} for w in s.split()]}
            for s in _SKILL_STRINGS if len(s.split()) > 1
        ]

        # ── DATE_RANGE patterns ───────────────────────────────────────────────
        _date_range_patterns = [
            {
                "label": "DATE_RANGE",
                "pattern": [
                    {"TEXT": {"REGEX": r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?'}, "OP": "?"},
                    {"TEXT": {"REGEX": r'\d{4}'}},
                    {"TEXT": {"REGEX": r'[-–—]'}, "OP": "?"},
                    {"TEXT": {"REGEX": r'(?:\d{4}|[Pp]resent|[Cc]urrent|[Nn]ow)'}, "OP": "?"},
                ],
            },
        ]

        # Combine and register all patterns
        all_patterns = (
            _job_title_patterns
            + _degree_patterns
            + _inst_patterns
            + _company_patterns
            + _skill_patterns
            + _date_range_patterns
        )
        ruler.add_patterns(all_patterns)

    NER_AVAILABLE = True
except Exception:
    pass

# ── Optional Gemini Vision (structured extraction fallback) ──────────────────
# Uses google-genai (new SDK) — install: pip install google-genai
_gemini_client = None
GEMINI_AVAILABLE = False
try:
    from google import genai as _genai          # type: ignore
    from google.genai import types as _gtypes   # type: ignore
    _gemini_key = os.getenv("GEMINI_API_KEY", "")
    if _gemini_key:
        _gemini_client = _genai.Client(api_key=_gemini_key)
        GEMINI_AVAILABLE = True
except Exception:
    pass

# Model fallback order — tries each until one responds
_GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
]

# ── Optional instructor structured-output client ─────────────────────────────
# instructor wraps Gemini to return validated Pydantic models directly.
_instructor_client = None
INSTRUCTOR_AVAILABLE = False
try:
    import instructor as _instructor  # type: ignore
    if GEMINI_AVAILABLE and _gemini_client is not None:
        _instructor_client = _instructor.from_gemini(
            client=_gemini_client,
            mode=_instructor.Mode.GEMINI_JSON,
        )
        INSTRUCTOR_AVAILABLE = True
except Exception:
    pass


def _ner_entities(text: str) -> list[tuple[str, str]]:
    if _nlp is None:
        return []
    doc = _nlp(text[:5000])
    return [(ent.text.strip(), ent.label_) for ent in doc.ents]


def _ner_resume_entities(text: str) -> dict[str, list[str]]:
    """
    Run spaCy NER (with EntityRuler) on resume text and return entities grouped
    by label.  Keys include resume-specific labels (JOB_TITLE, COMPANY,
    INSTITUTION, DEGREE, SKILL, DATE_RANGE) as well as standard OntoNotes labels
    (PERSON, ORG, GPE, LOC, …).  Values are deduplicated lists preserving
    first-seen order.  Returns an empty dict when spaCy is unavailable.
    """
    if _nlp is None:
        return {}
    doc = _nlp(text[:5000])
    result: dict[str, list[str]] = {}
    for ent in doc.ents:
        label = ent.label_
        val = ent.text.strip()
        if not val:
            continue
        bucket = result.setdefault(label, [])
        if val not in bucket:
            bucket.append(val)
    return result


# ── Unicode normalization helpers ─────────────────────────────────────────────

def normalize_unicode(text: str) -> str:
    """
    Normalize Unicode text before parsing:
    - NFC normalization (precomposed forms)
    - Replace non-breaking/thin/narrow spaces → regular space
    - Replace smart quotes → ASCII quotes
    - Expand common ligatures (fi, fl, ffi, ffl)
    """
    text = unicodedata.normalize("NFC", text)
    # Non-breaking and narrow space variants
    text = (text
            .replace("\u00a0", " ")   # NO-BREAK SPACE
            .replace("\u2009", " ")   # THIN SPACE
            .replace("\u202f", " ")   # NARROW NO-BREAK SPACE
            .replace("\u2002", " ")   # EN SPACE
            .replace("\u2003", " "))  # EM SPACE
    # Smart quotes → ASCII
    text = (text
            .replace("\u2018", "'").replace("\u2019", "'")
            .replace("\u201c", '"').replace("\u201d", '"')
            .replace("\u2013", "-").replace("\u2014", "-"))
    # Common ligatures that break keyword matching
    text = (text
            .replace("\ufb01", "fi")
            .replace("\ufb02", "fl")
            .replace("\ufb03", "ffi")
            .replace("\ufb04", "ffl"))
    return text


def fix_hyphenation(text: str) -> str:
    """
    Rejoin words that were split across lines with a hard hyphen.
    e.g. "develop-\\nment" → "development"
    Also strips soft hyphens (U+00AD).
    """
    text = text.replace("\u00ad", "")            # soft hyphen
    text = re.sub(r'(\w)-\n(\w)', r'\1\2', text) # hard line-break hyphen
    return text


# ── Text extraction ──────────────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise ValueError(f"Could not open PDF — the file may be corrupt or password-protected. ({exc})")
    try:
        pages = [page.get_text("text") for page in doc]
    finally:
        doc.close()
    return "\n".join(pages).strip()


def extract_docx_with_styles(file_bytes: bytes) -> tuple[str, list[dict]]:
    """
    Extract text AND style metadata from a DOCX file.

    For each non-empty paragraph collects:
      {"text": str, "style": str, "is_heading": bool, "font_size": float|None, "is_bold": bool}

    is_heading = True when the paragraph style name starts with "heading",
                 or equals "title" or "subtitle" (case-insensitive).
    font_size  = first run's font.size.pt if set, else None.
    is_bold    = any run has run.bold == True.

    Also processes tables (same as the old extract_text_from_docx).
    Returns (plain_text, style_blocks).
    """
    doc = Document(io.BytesIO(file_bytes))
    parts: list[str] = []
    style_blocks: list[dict] = []

    for p in doc.paragraphs:
        text = p.text
        if not text.strip():
            continue

        style_name = (p.style.name or "").lower()
        is_heading = (
            style_name.startswith("heading")
            or style_name in ("title", "subtitle")
        )

        # Font size: first run that has a size set
        font_size: float | None = None
        for run in p.runs:
            if run.font.size is not None:
                try:
                    font_size = run.font.size.pt
                except Exception:
                    pass
                break

        # Bold: any run with bold == True
        is_bold = any(run.bold is True for run in p.runs)

        style_blocks.append({
            "text":       text,
            "style":      p.style.name or "",
            "is_heading": is_heading,
            "font_size":  font_size,
            "is_bold":    is_bold,
        })
        parts.append(text)

    for table in doc.tables:
        for row in table.rows:
            row_texts = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_texts:
                parts.append("  |  ".join(row_texts))

    return "\n".join(parts).strip(), style_blocks


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Thin wrapper around extract_docx_with_styles — returns only the plain text."""
    text, _ = extract_docx_with_styles(file_bytes)
    return text


def extract_pdf_with_layout(file_bytes: bytes) -> tuple[str, list[dict]]:
    """
    Extract text AND layout metadata (font_size, is_bold, bounding boxes) from PDF.
    Uses PyMuPDF rawdict for rich per-span metadata.
    Returns (plain_text, layout_blocks).
    Falls back to plain text extraction if rawdict fails.
    """
    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
    except Exception:
        return extract_text_from_pdf(file_bytes), []
    try:
        all_blocks: list[dict] = []
        pages_text: list[str] = []
        for page_num, page in enumerate(doc):
            try:
                rawdict = page.get_text("rawdict")
                page_lines: list[str] = []
                for block in rawdict.get("blocks", []):
                    if block.get("type") != 0:
                        continue
                    for line in block.get("lines", []):
                        line_parts: list[str] = []
                        for span in line.get("spans", []):
                            text = span.get("text", "").strip()
                            if not text:
                                continue
                            bbox = span.get("bbox", [0, 0, 0, 0])
                            all_blocks.append({
                                "text":      text,
                                "x0":        bbox[0],
                                "y0":        bbox[1],
                                "x1":        bbox[2],
                                "y1":        bbox[3],
                                "page":      page_num,
                                "font_size": round(span.get("size", 11.0), 1),
                                "is_bold":   (
                                    "bold" in span.get("font", "").lower()
                                    or bool(span.get("flags", 0) & 16)
                                ),
                            })
                            line_parts.append(text)
                        if line_parts:
                            page_lines.append(" ".join(line_parts))
                pages_text.append("\n".join(page_lines))
            except Exception:
                pages_text.append(page.get_text("text"))
        plain = "\n".join(pages_text).strip()
        return plain, all_blocks
    except Exception:
        return extract_text_from_pdf(file_bytes), []
    finally:
        doc.close()


def detect_columns(blocks: list[dict]) -> list[list[dict]]:
    """
    Detect multi-column layout using KMeans on x-coordinate centers.
    Returns list of columns, each sorted top-to-bottom.
    Returns single-element list for single-column layouts.
    """
    if not blocks or len(blocks) < 10:
        return [sorted(blocks, key=lambda b: (b["page"], b["y0"]))]
    try:
        import numpy as np
        from sklearn.cluster import KMeans
        x_centers = np.array(
            [(b["x0"] + b["x1"]) / 2 for b in blocks]
        ).reshape(-1, 1)
        k1_inertia = KMeans(n_clusters=1, n_init=5, random_state=0).fit(x_centers).inertia_
        k2_model   = KMeans(n_clusters=2, n_init=5, random_state=0).fit(x_centers)
        k2_inertia = k2_model.inertia_
        # Split only if two clusters explain >40% more variance
        if k1_inertia > 0 and (k1_inertia - k2_inertia) / k1_inertia > 0.40:
            labels = k2_model.labels_
            centroids = k2_model.cluster_centers_.flatten()
            # Sort by centroid x-position so label 0 is always the LEFT column
            left_label  = int(np.argmin(centroids))
            right_label = 1 - left_label
            col0 = sorted(
                [b for b, l in zip(blocks, labels) if l == left_label],
                key=lambda b: (b["page"], b["y0"])
            )
            col1 = sorted(
                [b for b, l in zip(blocks, labels) if l == right_label],
                key=lambda b: (b["page"], b["y0"])
            )
            return [col0, col1]
    except Exception:
        pass
    return [sorted(blocks, key=lambda b: (b["page"], b["y0"]))]


def detect_section_headers_by_font(blocks: list[dict]) -> set[str]:
    """
    Detect section headers in a PDF by analysing font size and bold flags.

    Input: the layout_blocks list from extract_pdf_with_layout() —
           each dict has at least: text (str), font_size (float), is_bold (bool).

    Algorithm:
      - Compute median_size = median of all non-zero font_size values.
      - A block is a heading candidate if:
          • font_size >= median_size * 1.2  AND  text length 2–65 chars
          • OR  is_bold == True  AND  text length 2–50 chars  AND  word count <= 6
      - Returns a set[str] of stripped text values for all heading candidates.
    """
    if not blocks:
        return set()

    try:
        import statistics
        sizes = [b["font_size"] for b in blocks if b.get("font_size", 0) > 0]
        if not sizes:
            return set()
        median_size = statistics.median(sizes)
    except Exception:
        return set()

    headers: set[str] = set()
    for b in blocks:
        text = b.get("text", "").strip()
        if not text:
            continue
        tlen   = len(text)
        fsize  = b.get("font_size", 0)
        bold   = b.get("is_bold", False)
        wcount = len(text.split())

        is_large = (fsize >= median_size * 1.2) and (2 <= tlen <= 65)
        is_bold_short = bold and (2 <= tlen <= 50) and (wcount <= 6)

        if is_large or is_bold_short:
            headers.add(text)

    return headers


# ── Regex helpers ────────────────────────────────────────────────────────────

EMAIL_RE    = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')
# Indian 10-digit mobiles (start 6-9) matched first; generic international second
PHONE_RE    = re.compile(r'(\b[6-9]\d{9}\b|\+?\d[\d\s\-().]{7,}\d)')
LINKEDIN_RE = re.compile(r'(?:https?://)?(?:www\.)?linkedin\.com/in/[\w\-]+', re.I)
GITHUB_RE   = re.compile(r'(?:https?://)?(?:www\.)?github\.com/[\w\-]+(?:/[\w\-]+)?', re.I)
URL_RE      = re.compile(r'https?://[\w./\-?=#&@%+:~]+', re.I)
LOCATION_RE = re.compile(r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z][A-Za-z]+(?:\s+[A-Z][a-z]+)*)\b')

DATE_RE = re.compile(
    r'(?:'
    r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}'
    r'|\d{4}\s*[-–—]\s*(?:\d{4}|present|current|now)'
    r'|\d{1,2}[/\-]\d{4}'
    r'|Q[1-4]\s*\d{4}'                                      # Q3 2023, Q1 2025
    r'|(?:Spring|Summer|Fall|Winter|Autumn)\s+\d{4}'        # Spring 2022
    r'|(?:Since|From)\s+(?:19|20)\d{2}'                     # Since 2019
    r'|\d{4}'
    r')',
    re.I,
)
YEAR_RE    = re.compile(r'\b(19|20)\d{2}\b')

_MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
_MONTHS_LONG  = ["january","february","march","april","may","june",
                 "july","august","september","october","november","december"]
_MONTHS_SHORT_LOWER = [m.lower() for m in _MONTHS_SHORT]
_CURRENT_INDICATORS_NORM = {"present","current","now","ongoing","till date","to date","till now"}

def normalize_date(raw: str) -> str:
    """Normalize any date string to 'Mon YYYY' format. Returns input unchanged if unrecognized."""
    if not raw:
        return raw
    cleaned = raw.strip().lower().rstrip(".")
    if cleaned in _CURRENT_INDICATORS_NORM:
        return "Present"
    # "MM/YYYY" or "M/YYYY"
    m = re.match(r'^(\d{1,2})[/\-](\d{4})$', cleaned)
    if m:
        idx = int(m.group(1)) - 1
        if 0 <= idx < 12:
            return f"{_MONTHS_SHORT[idx]} {m.group(2)}"
    # "YYYY-MM"
    m = re.match(r'^(\d{4})-(\d{2})$', cleaned)
    if m:
        idx = int(m.group(2)) - 1
        if 0 <= idx < 12:
            return f"{_MONTHS_SHORT[idx]} {m.group(1)}"
    # "Jan 2023" or "January 2023"
    for i, month in enumerate(_MONTHS_LONG):
        if cleaned.startswith(month) or cleaned.startswith(_MONTHS_SHORT_LOWER[i]):
            year_m = re.search(r'\b((?:19|20)\d{2})\b', raw)
            if year_m:
                return f"{_MONTHS_SHORT[i]} {year_m.group(1)}"
            break
    # Pure year "2023"
    if re.match(r'^(19|20)\d{2}$', cleaned):
        return raw.strip()
    return raw.strip()

CGPA_RE    = re.compile(r'(?:CGPA|GPA|Grade)[:\s]+(\d+\.\d+)', re.I)
PERCENT_RE = re.compile(r'(\d{2,3}(?:\.\d+)?)\s*%')

# ── Section header classification ────────────────────────────────────────────

_RAW_SECTION_PATTERNS = [
    ("header",        r"(contact|contact\s+info|personal\s+info|personal\s+details)"),
    ("summary",       r"(summary|professional\s+summary|executive\s+summary|"
                       r"objective|career\s+objective|profile|professional\s+profile|"
                       r"about\s+me|overview|highlights?|personal\s+statement)"),
    ("experience",    r"(experience|work\s+experience|professional\s+experience|"
                       r"employment|employment\s+history|work\s+history|career\s+history|"
                       r"positions?\s+held|internship|internships|roles?)"),
    ("education",     r"(education|educational?\s+background|academic|academic\s+background|"
                       r"academics|qualification|qualifications|degrees?|schooling|"
                       r"academic\s+qualification)"),
    ("skills",        r"(skills?|technical\s+skills?|key\s+skills?|core\s+skills?|"
                       r"competenc|core\s+competenc|technologies|tech\s+stack|"
                       r"tools?\s*(?:&\s*technologies?)?|expertise|areas?\s+of\s+expertise|"
                       r"technical\s+expertise|programming\s+languages?|languages?\s+(?:&|and)\s+tools?)"),
    ("projects",      r"(projects?|personal\s+projects?|academic\s+projects?|"
                       r"key\s+projects?|notable\s+projects?|side\s+projects?|"
                       r"open[\s\-]?source|portfolio|selected\s+projects?)"),
    ("certifications", r"(certifications?|certificates?|licensed?|licenses?|"
                        r"credentials?|accreditations?|professional\s+certifications?|"
                        r"training|courses?\s+completed?|online\s+courses?|mooc|"
                        r"professional\s+development)"),
    ("achievements",  r"(awards?|achievements?|honors?|honours?|distinctions?|"
                       r"accomplishments?|recognitions?|prizes?|fellowships?|scholarships?|"
                       r"rankings?|competitive\s+programming|hackathon|coding\s+challenge|"
                       r"extra.?curricular|activities|positions?\s+of\s+responsibility|"
                       r"volunteer|community\s+service|leadership)"),
    ("other",         r"(publications?|research|papers?|conferences?|presentations?|"
                       r"references?|languages?\s+spoken|languages?\s+known)"),
]

SECTION_PATTERNS: list[tuple[str, re.Pattern]] = [
    (key, re.compile(r'^\s*' + pat + r'\s*$', re.I))
    for key, pat in _RAW_SECTION_PATTERNS
]

_TECH_SKILLS_DEFAULT = {
    "languages": [
        "java","python","sql","javascript","typescript","c++","c#","kotlin","go","rust",
        "ruby","scala","swift","r","matlab","bash","shell","php","dart","html","css",
    ],
    "frameworks": [
        "spring boot","spring","react","next.js","nextjs","angular","vue","node.js","nodejs",
        "express","django","flask","fastapi","hibernate","tensorflow","pytorch","scikit-learn",
        "bootstrap","tailwind","graphql","rest api","microservices","spring batch","spring mvc",
        "junit","mockito","selenium","kafka","spark","hadoop",
    ],
    "databases": [
        "postgresql","mysql","mongodb","redis","sqlite","oracle","cassandra","elasticsearch",
        "dynamodb","firebase","neo4j","mssql","sql server","nosql",
    ],
    "cloud": [
        "aws","azure","gcp","google cloud","docker","kubernetes","ci/cd","jenkins","github actions",
        "terraform","ansible","linux","nginx","apache","heroku","netlify","vercel","ec2","s3",
        "lambda","cloudfront","rds",
    ],
    "tools": [
        "git","github","gitlab","bitbucket","jira","confluence","agile","scrum","postman",
        "swagger","maven","gradle","npm","pip","vscode","intellij","eclipse","figma",
        "tableau","power bi","pandas","numpy","opencv","streamlit",
    ],
}

CERT_ISSUERS = {
    "aws", "google", "microsoft", "meta", "coursera", "udemy", "nptel",
    "hackerrank", "linkedin", "oracle", "cisco", "ibm", "comptia",
    "salesforce", "infosys", "tcs", "red hat", "mongodb", "scrum",
    "edx", "pluralsight", "datacamp", "codecademy", "alison",
}

# Normalization map: lowercased variant → canonical display name
_SKILL_ALIASES_DEFAULT: dict[str, str] = {
    # Node.js
    "node js": "Node.js", "nodejs": "Node.js", "node.js": "Node.js",
    # React
    "react js": "React", "reactjs": "React", "react.js": "React",
    # Vue
    "vue": "Vue.js", "vuejs": "Vue.js", "vue js": "Vue.js", "vue.js": "Vue.js",
    # Angular
    "angularjs": "Angular",
    # Next.js
    "next js": "Next.js", "nextjs": "Next.js",
    # Databases
    "postgres": "PostgreSQL", "psql": "PostgreSQL",
    "mongo": "MongoDB", "mongo db": "MongoDB",
    "mssql": "SQL Server",
    "redis cache": "Redis",
    "elastic": "Elasticsearch",
    # Cloud/DevOps
    "k8s": "Kubernetes",
    "google cloud": "GCP",
    "gh actions": "GitHub Actions",
    "ci/cd": "CI/CD", "cicd": "CI/CD",
    # Languages
    "js": "JavaScript", "ts": "TypeScript",
    "py": "Python",
    "c plus plus": "C++", "cpp": "C++",
    "c sharp": "C#",
    "golang": "Go",
    # ML/AI
    "tf": "TensorFlow",
    "sk-learn": "scikit-learn", "sklearn": "scikit-learn",
    "llm": "LLM", "llms": "LLM",
    "genai": "Generative AI", "gen ai": "Generative AI",
    "rag": "RAG",
    # Frameworks
    "fast api": "FastAPI",
    "spring boot": "Spring Boot",
    "express js": "Express", "expressjs": "Express",
    "nest js": "NestJS", "nestjs": "NestJS",
    "django rest": "Django",
    "flask api": "Flask",
}

# ── Skills taxonomy — loaded from YAML, hot-reloadable ───────────────────────

_TAXONOMY_PATH = os.path.join(os.path.dirname(__file__), "..", "skills_taxonomy.yaml")
_ALIASES_PATH  = os.path.join(os.path.dirname(__file__), "..", "skill_aliases.yaml")


def _load_taxonomy() -> tuple[dict[str, list[str]], dict[str, str]]:
    """
    Load TECH_SKILLS and SKILL_ALIASES from YAML files.
    Falls back to the hardcoded defaults if files are missing or malformed.
    Returns (tech_skills_dict, skill_aliases_dict).
    """
    try:
        import yaml  # type: ignore  (PyYAML)
        with open(_TAXONOMY_PATH, encoding="utf-8") as f:
            taxonomy = yaml.safe_load(f) or {}
        # Normalize: all skill names stored lowercase for matching
        tech_skills: dict[str, list[str]] = {}
        for cat, skills in taxonomy.items():
            if isinstance(skills, list):
                tech_skills[cat] = [str(s) for s in skills if s]

        with open(_ALIASES_PATH, encoding="utf-8") as f:
            raw_aliases = yaml.safe_load(f) or {}
        aliases: dict[str, str] = {
            str(k).lower().strip(): str(v).strip()
            for k, v in raw_aliases.items()
            if k and v
        }
        return tech_skills, aliases
    except Exception:
        # YAML not installed or files missing — use hardcoded fallback
        return _TECH_SKILLS_DEFAULT, _SKILL_ALIASES_DEFAULT


# Live references — updated by hot-reload
TECH_SKILLS, SKILL_ALIASES = _load_taxonomy()


def _build_reverse_lookup(
    tech_skills: dict[str, list[str]], aliases: dict[str, str]
) -> dict[str, tuple[str, str]]:
    """
    Build a reverse lookup: lowercased skill text → (canonical_name, category).
    Covers all skills in TECH_SKILLS and all alias targets.
    """
    lookup: dict[str, tuple[str, str]] = {}
    for cat, skill_list in tech_skills.items():
        for skill in skill_list:
            lookup[skill.lower()] = (skill, cat)
    for alias_lower, canonical in aliases.items():
        # Find category for this canonical name
        for cat, skill_list in tech_skills.items():
            if any(s.lower() == canonical.lower() for s in skill_list):
                lookup[alias_lower] = (canonical, cat)
                break
        else:
            lookup[alias_lower] = (canonical, "tools")  # default category
    return lookup


_SKILL_REVERSE: dict[str, tuple[str, str]] = _build_reverse_lookup(TECH_SKILLS, SKILL_ALIASES)


def lookup_skill(text: str) -> tuple[str, str] | None:
    """
    Given any skill text (any case), return (canonical_name, category) or None.

    Example:
        lookup_skill("langchain")  → ("LangChain", "frameworks")
        lookup_skill("k8s")        → ("Kubernetes", "cloud")
        lookup_skill("unknown")    → None
    """
    return _SKILL_REVERSE.get(text.strip().lower())


def _start_taxonomy_watcher() -> None:
    """
    Start a background thread that watches skills_taxonomy.yaml and
    skill_aliases.yaml for changes and reloads them automatically.
    Runs as a daemon thread so it doesn't block process exit.
    """
    def _watch() -> None:
        global TECH_SKILLS, SKILL_ALIASES, _SKILL_REVERSE
        paths = [_TAXONOMY_PATH, _ALIASES_PATH]
        try:
            last_mtimes = [os.path.getmtime(p) if os.path.exists(p) else 0 for p in paths]
        except Exception:
            last_mtimes = [0, 0]

        while True:
            time.sleep(10)  # check every 10 seconds
            try:
                new_mtimes = [os.path.getmtime(p) if os.path.exists(p) else 0 for p in paths]
                if new_mtimes != last_mtimes:
                    new_skills, new_aliases = _load_taxonomy()
                    TECH_SKILLS    = new_skills
                    SKILL_ALIASES  = new_aliases
                    _SKILL_REVERSE = _build_reverse_lookup(TECH_SKILLS, SKILL_ALIASES)
                    last_mtimes    = new_mtimes
                    print("[SkillsTaxonomy] Reloaded from YAML.")
            except Exception:
                pass

    t = threading.Thread(target=_watch, daemon=True, name="taxonomy-watcher")
    t.start()


_start_taxonomy_watcher()

ACHIEVEMENT_SIGNALS = {
    "hackathon", "winner", "1st", "2nd", "3rd", "rank", "ranked", "award",
    "honor", "honour", "scholar", "fellowship", "prize", "distinction",
    "merit", "gold", "silver", "bronze", "medal", "recognition", "finalist",
}

# ── Degree / institution / entry-title helpers ────────────────────────────────

# Expanded degree pattern including secondary education markers
_DEGREE_RE = re.compile(
    r'\b(b\.?tech|m\.?tech|b\.?e\.?|m\.?e\.?|b\.?sc|m\.?sc|b\.?com|mba|phd|ph\.d|'
    r'bachelor|master|doctor|doctorate|diploma|associate|b\.?s\.?|m\.?s\.?|'
    r'b\.?a\.?|m\.?a\.?|llb|llm|bca|mca|bba|b\.?arch|'
    r'intermediate|high\s+school|secondary|ssc|hsc|'
    r'(?:10|12)(?:th)?|class\s+(?:x{1,3}|10|12)|plus\s+two|pre-?university|'
    r'matriculation|higher\s+secondary|senior\s+secondary|graduation)\b', re.I
)

_INSTITUTION_RE = re.compile(
    r'\b(university|college|institute|iit|nit|bits|iiit|school|academy|polytechnic)\b', re.I
)

# Action verbs that appear in content lines, not in entry titles
_TITLE_ACTION_VERBS = frozenset({
    'built', 'implemented', 'developed', 'created', 'designed', 'used', 'leveraged',
    'integrated', 'deployed', 'configured', 'managed', 'led', 'worked', 'handled',
    'maintained', 'automated', 'optimized', 'improved', 'enhanced', 'reduced',
    'increased', 'established', 'coordinated', 'collaborated', 'architected',
    'migrated', 'refactored', 'delivered', 'achieved', 'analyzed', 'researched',
    'performed', 'executed', 'wrote', 'tested', 'debugged', 'supported', 'assisted',
    'conducted', 'generated', 'applied', 'utilized', 'ensured', 'enabled',
})


def _is_date_only_line(stripped: str) -> bool:
    """True if the line contains only a date range and no meaningful other text."""
    remainder = DATE_RE.sub('', stripped)
    remainder = re.sub(r'\s*[-–—]\s*', ' ', remainder)
    remainder = re.sub(r'\b(present|current|now|ongoing|till\s+date)\b', '', remainder, flags=re.I)
    remainder = remainder.strip(' |.,–-/()')
    return len(remainder) < 4


def _looks_like_entry_title(stripped: str) -> bool:
    """True if the line plausibly looks like a project/job title rather than content."""
    if not stripped or re.match(r'^[•\-–—▪▸➤●○◦✓✔]\s', stripped):
        return False
    if len(stripped) > 90 or len(stripped.split()) > 12:
        return False
    # Sentence-final punctuation → prose, not a title
    if stripped.endswith(('.', '!', '?', ',')):
        return False
    # Must start with a capital letter
    if not stripped[0].isupper():
        return False
    # Date lines are experience triggers, not project/section titles
    if DATE_RE.search(stripped):
        return False
    # Action verbs signal content lines, not headers
    if any(w.lower() in _TITLE_ACTION_VERBS for w in stripped.split()):
        return False
    return True


# ── Tech keywords (used by projects and the tech-stack-line detector) ─────────

_TECH_KEYWORDS_RE = re.compile(
    r'\b(React|Spring Boot|Python|Java|Node\.js|MongoDB|PostgreSQL|MySQL|'
    r'Docker|AWS|TensorFlow|PyTorch|FastAPI|Django|Next\.js|Angular|'
    r'Flutter|Kotlin|Swift|Redis|GraphQL|TypeScript|Vue|Express|Laravel|'
    r'Spring|Hibernate|Jenkins|Kubernetes|Terraform|Firebase|Svelte|'
    r'Tailwind|Prisma|Supabase|Vercel|Netlify|Stripe|OpenAI|Langchain|'
    r'Ollama|Postgres|Cassandra|SQLite|Elasticsearch|RabbitMQ|Kafka)\b'
)


def _is_tech_stack_line(stripped: str) -> bool:
    """
    True if the line is a pure tech-stack listing (not a bullet describing usage).
    A line like "Technologies: React, Python, MongoDB" is a tech-stack line.
    A line like "Built a REST API using React and Python" is content, not a stack line.
    """
    tech_matches = _TECH_KEYWORDS_RE.findall(stripped)
    if len(tech_matches) < 2:
        return False
    words = stripped.split()
    if len(words) > 15:
        return False
    # Action verbs indicate the line describes usage → it's content, not a pure listing
    if any(w.lower() in _TITLE_ACTION_VERBS for w in words):
        return False
    # Tech terms must make up a significant fraction of the words
    return len(tech_matches) / max(len(words), 1) >= 0.3


# ── Location helper ──────────────────────────────────────────────────────────

# Words that look like "City, State" but are actually tech/resume terms
_NON_LOCATION_WORDS = frozenset({
    # Programming languages / frameworks that start with a capital
    "java", "python", "javascript", "typescript", "sql", "html", "css",
    "react", "angular", "vue", "next", "node", "express", "django", "flask",
    "spring", "boot", "hibernate", "kafka", "spark", "hadoop", "flutter",
    "kotlin", "swift", "scala", "ruby", "golang", "rust", "dart", "php",
    "docker", "kubernetes", "aws", "azure", "gcp", "linux", "unix",
    "git", "github", "gitlab", "jenkins", "maven", "gradle", "terraform",
    "mysql", "mongodb", "postgresql", "postgres", "redis", "oracle", "sqlite",
    "rest", "api", "graphql", "microservices", "agile", "scrum",
    # Common resume section / title words that share capitalisation
    "present", "current", "ongoing", "remote",
    "bachelor", "master", "degree", "university", "college",
    "intern", "senior", "junior", "lead", "principal", "associate",
    "engineer", "developer", "analyst", "manager", "architect",
})


def _extract_location_from_text(text: str, exclude: list[str]) -> str:
    if NER_AVAILABLE:
        for ent_text, ent_label in _ner_entities(text):
            if ent_label in ("GPE", "LOC") and ent_text.strip() not in exclude:
                return ent_text.strip()
    m = LOCATION_RE.search(text)
    if m and m.group() not in exclude:
        # Guard: reject matches where either component is a known non-location word
        city_word  = m.group(1).split()[0].lower()
        state_word = m.group(2).split()[0].lower()
        if city_word not in _NON_LOCATION_WORDS and state_word not in _NON_LOCATION_WORDS:
            return m.group()
    return ""


# ── Section classifier ────────────────────────────────────────────────────────

def _classify_header_line(raw: str) -> str | None:
    """Returns a section key if `raw` looks like a section header, else None."""
    clean = raw.strip()
    clean = re.sub(r'^\s*(?:\d+[\.\)]\s*|[IVXLC]+\.\s*)', '', clean)
    clean = re.sub(r'^[-=*#_~]+\s*', '', clean)
    clean = re.sub(r'\s*[-=*#_~]+$', '', clean)
    clean = clean.rstrip(':').strip()

    if not clean or len(clean) > 65:
        return None

    for key, pat in SECTION_PATTERNS:
        if pat.match(clean):
            return key if key != "other" else None

    # ALL-CAPS headers: "WORK EXPERIENCE", "PROFESSIONAL SUMMARY", etc.
    if clean.upper() == clean and clean.lower() != clean and len(clean.split()) <= 6:
        title_clean = clean.title()
        for key, pat in SECTION_PATTERNS:
            if pat.match(title_clean):
                return key if key != "other" else None
        # Strip one leading word ("PROFESSIONAL WORK EXPERIENCE" → "WORK EXPERIENCE")
        # and retry — handles prefixed decorators like "PROFESSIONAL", "KEY", "MY"
        words = clean.split()
        for skip in range(1, min(3, len(words))):
            title_short = " ".join(words[skip:]).title()
            for key, pat in SECTION_PATTERNS:
                if pat.match(title_short):
                    return key if key != "other" else None

    return None


def _line_is_header_candidate(line: str) -> bool:
    """Heuristics: is this line *shaped* like a section header?"""
    stripped = line.strip()
    if not stripped or len(stripped) > 70 or len(stripped) < 2:
        return False
    if stripped.endswith((',', ';', '!', '?')):
        return False
    if re.match(r'^[•\-–—▪▸➤●○◦✓✔]', stripped):
        return False
    return True


# ── Section splitter ─────────────────────────────────────────────────────────

def split_sections(text: str, heading_hints: set[str] | None = None) -> dict:
    """
    Split resume text into named sections.

    heading_hints: optional set of text strings known to be headings
    (from DOCX style metadata or PDF font analysis).  When a stripped line is
    found in heading_hints the normal _line_is_header_candidate gate is bypassed
    and _classify_header_line() is called directly.
    """
    lines = text.split("\n")
    sections: dict = {
        "header": [], "summary": [], "experience": [], "education": [],
        "skills": [], "projects": [], "certifications": [], "achievements": [], "other": [],
    }
    current     = "header"
    header_done = False

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        # ── Heading-hints fast path (bypass shape check) ──────────────────────
        if heading_hints is not None and stripped in heading_hints:
            matched = _classify_header_line(stripped)
            if matched is None:
                # Try stripping colon / decoration
                matched = _classify_header_line(stripped.split(":")[0].strip())
            # Whether classifiable or not, this IS a heading line
            if matched:
                current = matched
            header_done = True
            continue

        # ── Normal path ───────────────────────────────────────────────────────
        matched = None
        if _line_is_header_candidate(stripped):
            matched = _classify_header_line(stripped)

        if matched:
            current     = matched
            header_done = True
        else:
            if not header_done and i < 25:
                sections["header"].append(stripped)
            else:
                sections[current].append(stripped)

    return sections


# ── Content-based section re-classification ───────────────────────────────────

def _reclassify_by_content(sections: dict) -> dict:
    """After header-based split, move entries that clearly belong elsewhere."""
    cert_lines = sections.get("certifications", [])
    ach_lines  = sections.get("achievements", [])

    cert_body = " ".join(cert_lines).lower()

    cert_ach_signals  = sum(1 for s in ACHIEVEMENT_SIGNALS if s in cert_body)
    cert_cert_signals = sum(1 for s in CERT_ISSUERS      if s in cert_body)

    if cert_ach_signals > 0 and cert_cert_signals == 0 and not ach_lines:
        sections["achievements"] = cert_lines
        sections["certifications"] = []
    elif cert_ach_signals > 0 and cert_cert_signals > 0:
        new_cert, new_ach = [], []
        for ln in cert_lines:
            ll = ln.lower()
            if any(s in ll for s in ACHIEVEMENT_SIGNALS):
                new_ach.append(ln)
            else:
                new_cert.append(ln)
        sections["certifications"] = new_cert
        sections["achievements"]   = new_ach + ach_lines

    return sections


# ── Bullet merging ───────────────────────────────────────────────────────────

def _merge_short_bullets(bullets: list[str], min_len: int = 85) -> list[str]:
    """
    Merge consecutive bullets until each reaches at least min_len characters.
    Stops merging when a bullet ends with sentence-terminal punctuation.
    """
    if len(bullets) <= 1:
        return bullets

    merged: list[str] = []
    i = 0
    while i < len(bullets):
        b = bullets[i].strip()
        while (
            i + 1 < len(bullets)
            and len(b) < min_len
            and not re.search(r'[.!?]\s*$', b)
        ):
            i += 1
            sep = "; " if re.search(r'\w$', b) else " "
            b = b + sep + bullets[i].strip()
        merged.append(b)
        i += 1
    return merged


# ── High-level content block processor ───────────────────────────────────────

_BULLET_PAT = re.compile(r'^[•\-–—▪▸➤●○◦✓✔]\s')


def _process_content_block(raw_lines: list[str], min_bullet_len: int = 85) -> list[str]:
    """
    AI-style content block processor for experience and project descriptions.

    Pipeline:
      1. COLLECT  — accept every line verbatim; nothing is discarded.
      2. ANALYSE  — examine the full block as one paragraph to decide format.
      3. DECIDE   — bullet-list or prose?
          • If ≥ 35% of non-empty lines start with a bullet character → bullet list.
          • Otherwise → prose / paragraph mode.
      4. PRODUCE  — generate well-formed, full-width output lines.
          Bullet mode : plain lines that follow a bullet = continuation of that bullet
                        (they were wrapped in the original PDF, not separate points).
                        After reconstruction, merge any still-short bullets.
          Para mode   : join all lines into one paragraph, split on sentence
                        boundaries, then merge short sentences into full-width bullets.
    """
    if not raw_lines:
        return []

    non_empty = [l.strip() for l in raw_lines if l.strip() and len(l.strip()) > 3]
    if not non_empty:
        return []

    n_bullet_char = sum(1 for l in non_empty if _BULLET_PAT.match(l))
    bullet_ratio  = n_bullet_char / len(non_empty)

    if bullet_ratio >= 0.35:
        ordered: list[str] = []
        for line in non_empty:
            if _BULLET_PAT.match(line):
                clean = _BULLET_PAT.sub('', line).strip()
                if clean:
                    ordered.append(clean)
            elif ordered:
                prev = ordered[-1].rstrip(" ,;:")
                sep  = " " if re.search(r'\w$', prev) else ""
                ordered[-1] = prev + sep + line
            else:
                if len(line) > 10:
                    ordered.append(line)

        return _merge_short_bullets(
            [b for b in ordered if len(b) > 5], min_bullet_len
        )

    else:
        full_para = " ".join(non_empty)
        full_para = re.sub(r'\s{2,}', ' ', full_para).strip()

        if not full_para:
            return []

        sentences = re.split(r'(?<=[.!?])\s+(?=[A-Z])', full_para)
        sentences = [s.strip() for s in sentences if s.strip() and len(s.strip()) > 10]

        if not sentences:
            return [full_para]

        return _merge_short_bullets(sentences, min_bullet_len)


# ── Block-based entry splitters ───────────────────────────────────────────────

def _split_into_blocks(lines: list[str]) -> list[list[str]]:
    """
    Split a list of lines into entry blocks using blank lines as primary separators.
    Each consecutive run of non-blank lines forms one block.
    """
    blocks: list[list[str]] = []
    cur: list[str] = []
    for line in lines:
        stripped = line.strip()
        if not stripped:
            if cur:
                blocks.append(cur)
                cur = []
        else:
            cur.append(stripped)
    if cur:
        blocks.append(cur)
    return blocks


def _split_by_titles(lines: list[str]) -> list[list[str]]:
    """
    Fallback splitter when there are no blank lines between entries.
    Splits whenever a line that looks like an entry title appears AFTER
    at least one content line (bullet or long prose) in the current block.
    """
    blocks: list[list[str]] = []
    current: list[str] = []
    has_content = False

    for line in lines:
        stripped = line.strip()
        is_content = bool(_BULLET_PAT.match(stripped)) or len(stripped.split()) > 8

        if _looks_like_entry_title(stripped) and has_content and current:
            blocks.append(current)
            current = [stripped]
            has_content = False
        else:
            current.append(stripped)
            if is_content:
                has_content = True

    if current:
        blocks.append(current)

    return blocks if len(blocks) > 1 else [lines]


def _split_experience_blocks(lines: list[str]) -> list[list[str]]:
    """
    Split experience lines into individual job-entry blocks.

    Strategy:
      - Primary: blank lines separate blocks (most common in modern resumes).
      - Secondary: a date line triggers a new block ONLY when the current block
        already has content (bullet lines or long prose). This preserves multi-line
        headers where title/company appear on lines before the date.
    """
    # First try blank-line splitting
    blank_blocks = _split_into_blocks(lines)
    if len(blank_blocks) > 1:
        return blank_blocks

    # No blank lines: split at date lines when content has accumulated
    blocks: list[list[str]] = []
    current: list[str] = []
    has_content = False  # True once we see bullet/long prose in current block

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        is_date_trigger = (
            bool(DATE_RE.search(stripped))
            and len(stripped) < 150
            and not _BULLET_PAT.match(stripped)
        )
        is_content = bool(_BULLET_PAT.match(stripped)) or len(stripped.split()) > 10

        if is_date_trigger and has_content and current:
            # Date line after content → new job entry
            blocks.append(current)
            current = [stripped]
            has_content = False
        else:
            current.append(stripped)
            if is_content:
                has_content = True

    if current:
        blocks.append(current)

    return blocks if blocks else [lines]


# ── Contact parser ───────────────────────────────────────────────────────────

def parse_contact(header_lines: list, full_text: str) -> dict:
    blob = "\n".join(header_lines) or full_text[:600]

    email = ""
    m = EMAIL_RE.search(blob)
    if m:
        email = m.group()

    phone = ""
    m = PHONE_RE.search(blob)
    if m:
        phone = re.sub(r'\s+', ' ', m.group().strip())

    linkedin = ""
    m = LINKEDIN_RE.search(full_text)
    if m:
        linkedin = re.sub(r'^(?:https?://)?(?:www\.)?', '', m.group(), flags=re.I)

    github = ""
    m = GITHUB_RE.search(full_text)
    if m:
        github = re.sub(r'^(?:https?://)?(?:www\.)?', '', m.group(), flags=re.I)

    portfolio = ""
    for url in URL_RE.findall(full_text):
        if "linkedin" not in url.lower() and "github" not in url.lower():
            portfolio = url
            break

    name = ""
    if NER_AVAILABLE:
        resume_ents = _ner_resume_entities(blob)
        # PERSON entities carry the highest confidence for a candidate name
        for candidate in resume_ents.get("PERSON", []):
            if len(candidate.split()) >= 2:
                name = candidate
                break

    if not name:
        for line in header_lines[:6]:
            if (
                not EMAIL_RE.search(line)
                and not PHONE_RE.search(line)
                and not LINKEDIN_RE.search(line)
                and not GITHUB_RE.search(line)
                and not URL_RE.search(line)
                and 1 <= len(line.split()) <= 6
            ):
                candidate = line.strip()
                if candidate and candidate[0].isupper():
                    name = candidate
                    break

    location = _extract_location_from_text(blob, [name])

    return dict(
        name=name, email=email, phone=phone,
        location=location, linkedin=linkedin,
        github=github, portfolio=portfolio,
    )


# ── Summary parser ───────────────────────────────────────────────────────────

def parse_summary(lines: list) -> str:
    return " ".join(lines).strip()[:600]


# ── Experience parser ────────────────────────────────────────────────────────

def _extract_dates(stripped: str) -> tuple[str, str, bool]:
    is_current = bool(re.search(r'\b(present|current|now|till\s+date|ongoing)\b', stripped, re.I))
    all_dates  = DATE_RE.findall(stripped)
    start, end = "", ""
    if len(all_dates) >= 2:
        start = normalize_date(str(all_dates[0]).strip())
        end   = "Present" if is_current else normalize_date(str(all_dates[1]).strip())
    elif len(all_dates) == 1:
        raw_match = str(all_dates[0]).strip()
        # A single DATE_RE match like "2020 – 2023" or "2020-present" is itself a range
        range_parts = re.split(r'\s*[-–—]\s*', raw_match, maxsplit=1)
        if len(range_parts) == 2:
            start = normalize_date(range_parts[0])
            end_raw = range_parts[1].strip().lower()
            end = "Present" if end_raw in _CURRENT_INDICATORS_NORM else normalize_date(range_parts[1])
            is_current = end == "Present"
        else:
            start = normalize_date(raw_match)
            if is_current:
                end = "Present"
    elif is_current:
        end = "Present"
    return start, end, is_current


def parse_experience(lines: list) -> list:
    """
    Block-based experience parser.

    Each job entry is identified by splitting on blank lines (or date lines
    when content has already been collected in the current block).

    Within each block:
      - Date line → extract start/end dates; any title/company on same line.
      - Short non-bullet lines BEFORE the date → title / company / location.
      - Short non-bullet lines AFTER date (first 1-2, no content yet) → company/location.
      - Everything else → raw_content buffer, processed by _process_content_block().

    The lookback handles multi-line headers where title and company appear on
    separate lines before the date line, with blank lines between them.
    """
    entries = []
    uid_c   = [0]
    SEP_RE  = re.compile(r'\s*[|·•,]\s*|\s+(?:at|@)\s+')

    def uid() -> str:
        uid_c[0] += 1
        return f"exp_{uid_c[0]}"

    blocks = _split_experience_blocks(lines)

    for block in blocks:
        if not block:
            continue

        entry = {
            "id": uid(), "title": "", "company": "", "location": "",
            "startDate": "", "endDate": "", "current": False, "bullets": [],
        }
        raw_content: list[str] = []
        # Lines collected before the date line (title/company candidates)
        pre_date: list[str] = []
        date_found  = False
        meta_done   = False  # True once we start collecting raw content

        for line in block:
            stripped = line.strip()
            if not stripped:
                continue

            has_date  = bool(DATE_RE.search(stripped)) and len(stripped) < 150
            is_bullet = bool(_BULLET_PAT.match(stripped))
            clean     = _BULLET_PAT.sub('', stripped).strip()

            # ── Date line: extract dates + any inline title/company ────────
            if has_date and not is_bullet and not date_found:
                date_found = True
                start, end, is_cur = _extract_dates(stripped)
                entry["startDate"] = start
                entry["endDate"]   = end
                entry["current"]   = is_cur

                date_clean = DATE_RE.sub("", stripped).strip(" –-|·•,")
                date_clean = re.sub(
                    r'\b(present|current|now|till\s+date|ongoing)\b',
                    '', date_clean, flags=re.I
                ).strip(" –-|·•,/()")
                parts = [p.strip() for p in SEP_RE.split(date_clean)
                         if p.strip() and len(p.strip()) > 1]

                if len(parts) >= 3 and not entry["title"]:
                    entry["title"], entry["company"], entry["location"] = \
                        parts[0], parts[1], parts[2]
                elif len(parts) == 2 and not entry["title"]:
                    entry["title"], entry["company"] = parts[0], parts[1]
                elif len(parts) == 1 and not entry["title"]:
                    entry["title"] = parts[0]

                # Lookback: use lines collected before the date line
                if not entry["title"] and not entry["company"] and pre_date:
                    if len(pre_date) >= 3:
                        entry["title"]    = pre_date[-3]
                        entry["company"]  = pre_date[-2]
                        entry["location"] = pre_date[-1]
                    elif len(pre_date) >= 2:
                        entry["title"]   = pre_date[-2]
                        entry["company"] = pre_date[-1]
                    elif len(pre_date) == 1:
                        ctx = pre_date[-1]
                        ctx_parts = [p.strip() for p in SEP_RE.split(ctx) if p.strip()]
                        if len(ctx_parts) >= 2:
                            entry["title"], entry["company"] = ctx_parts[0], ctx_parts[1]
                        else:
                            entry["title"] = ctx

                if not entry["location"]:
                    entry["location"] = _extract_location_from_text(
                        stripped, [entry["title"], entry["company"]]
                    )
                if NER_AVAILABLE and entry["title"] and not entry["company"]:
                    _ents = _ner_resume_entities(stripped)
                    # Prefer specific COMPANY label; fall back to generic ORG
                    for et in _ents.get("COMPANY", []) + _ents.get("ORG", []):
                        if et.lower() != entry["title"].lower():
                            entry["company"] = et
                            break
                continue

            # ── Before date: collect short lines as title/company candidates ─
            if not date_found and not is_bullet:
                if len(clean.split()) <= 8:
                    pre_date.append(clean)
                    if len(pre_date) > 4:
                        pre_date.pop(0)
                else:
                    # Long line before date → content, not a header
                    raw_content.append(stripped)
                    meta_done = True
                continue

            # ── After date: first 1-2 short non-bullet lines = company/location
            if date_found and not is_bullet and not meta_done:
                if not entry["company"] and len(clean.split()) <= 7:
                    org = ""
                    if NER_AVAILABLE:
                        _ents = _ner_resume_entities(clean)
                        # Prefer specific COMPANY label; fall back to generic ORG
                        for et in _ents.get("COMPANY", []) + _ents.get("ORG", []):
                            org = et
                            break
                    entry["company"] = org or clean
                    continue
                if not entry["location"] and len(clean.split()) <= 7:
                    loc = _extract_location_from_text(
                        clean, [entry["title"], entry["company"]]
                    )
                    if loc:
                        entry["location"] = loc
                        continue

            # ── Everything else → raw content ─────────────────────────────
            if len(clean) > 4:
                meta_done = True
                raw_content.append(stripped)

        entry["bullets"] = _process_content_block(raw_content)

        if entry["title"] or entry["company"]:
            entries.append(entry)

    return [e for e in entries if e["title"] or e["company"]][:8]


# ── Education parser ─────────────────────────────────────────────────────────

def parse_education(lines: list) -> list:
    """
    Block-based education parser.

    Step 1 — Split into entry blocks using blank lines.
    Step 2 — If only one block, try to split by degree keyword lines
             (handles single-paragraph education sections).
    Step 3 — Parse each block: extract degree, institution, location,
             dates, GPA, and any honours/extra info.

    Key fix: date-only lines (like "2019 – 2023") are consumed to set
    startDate/endDate on the CURRENT entry, never trigger a new entry.
    """
    entries = []
    uid_c   = [0]

    def uid() -> str:
        uid_c[0] += 1
        return f"edu_{uid_c[0]}"

    # ── Step 1: split into blocks by blank lines ─────────────────────────────
    blocks = _split_into_blocks(lines)

    # ── Step 2: if one block, try degree-keyword sub-splitting ───────────────
    if len(blocks) == 1 and len(blocks[0]) > 2:
        raw = blocks[0]
        sub_blocks: list[list[str]] = []
        cur: list[str] = []
        for ln in raw:
            if _DEGREE_RE.search(ln) and cur:
                sub_blocks.append(cur)
                cur = [ln]
            else:
                cur.append(ln)
        if cur:
            sub_blocks.append(cur)
        if len(sub_blocks) > 1:
            blocks = sub_blocks

    # ── Step 3: parse each block ─────────────────────────────────────────────
    for block in blocks:
        if not block:
            continue

        entry = {
            "id": uid(), "degree": "", "institution": "",
            "location": "", "startDate": "", "endDate": "", "gpa": "", "honors": "",
        }

        for ln in block:
            # Always extract years, GPA, percentage — they may appear on any line
            years = YEAR_RE.findall(ln)

            m = CGPA_RE.search(ln)
            if not m:
                m = PERCENT_RE.search(ln)
            if m and not entry["gpa"]:
                entry["gpa"] = m.group(1)

            if years and not entry["startDate"] and not entry["endDate"]:
                if len(years) >= 2:
                    entry["startDate"] = years[0]
                    entry["endDate"]   = years[-1]
                else:
                    entry["endDate"] = years[0]

            # Date-only lines: nothing else to parse from them
            if _is_date_only_line(ln):
                continue

            # Degree line
            if not entry["degree"] and _DEGREE_RE.search(ln):
                clean = YEAR_RE.sub("", ln)
                clean = CGPA_RE.sub("", clean)
                clean = PERCENT_RE.sub("", clean).strip(" –-|·•,:/")
                parts = re.split(r'\s*[|,·]\s*', clean, 1)
                entry["degree"] = parts[0].strip()
                if len(parts) > 1 and not entry["institution"]:
                    inst_candidate = parts[1].strip()
                    if inst_candidate and not _is_date_only_line(inst_candidate):
                        entry["institution"] = inst_candidate
                if not entry["location"]:
                    entry["location"] = _extract_location_from_text(
                        ln, [entry["degree"], entry["institution"]]
                    )
                continue

            # Institution line (contains university/college/school keywords)
            if not entry["institution"] and _INSTITUTION_RE.search(ln):
                clean = YEAR_RE.sub("", ln)
                clean = CGPA_RE.sub("", clean)
                clean = PERCENT_RE.sub("", clean).strip(" –-|·•,:/")
                if clean and len(clean) > 2:
                    entry["institution"] = clean
                    if not entry["location"]:
                        entry["location"] = _extract_location_from_text(
                            ln, [entry["degree"], entry["institution"]]
                        )
                continue

            # First unclaimed non-date line → degree if empty, then institution
            clean_ln = YEAR_RE.sub("", ln)
            clean_ln = CGPA_RE.sub("", clean_ln)
            clean_ln = PERCENT_RE.sub("", clean_ln).strip(" –-|·•,:/")
            if not clean_ln or len(clean_ln) <= 2:
                continue

            if not entry["degree"]:
                entry["degree"] = clean_ln
                continue

            if not entry["institution"]:
                entry["institution"] = clean_ln
                if not entry["location"]:
                    entry["location"] = _extract_location_from_text(
                        ln, [entry["degree"], entry["institution"]]
                    )
                continue

            # Honors / extra info (last resort)
            if not entry["honors"]:
                clean2 = re.sub(r'^[•\-–—]\s*', '', ln).strip()
                if clean2 and len(clean2) > 3:
                    entry["honors"] = clean2

        if entry["degree"] or entry["institution"]:
            entries.append(entry)

    return entries[:5]


# ── Skills parser ────────────────────────────────────────────────────────────

def parse_skills(lines: list, full_text: str) -> dict:
    from difflib import get_close_matches
    skills: dict = {k: [] for k in TECH_SKILLS}
    combined_lower = (full_text + "\n" + "\n".join(lines)).lower()

    # Step 1: exact match against TECH_SKILLS dict
    for category, skill_list in TECH_SKILLS.items():
        found: list[str] = []
        for skill in skill_list:
            pattern = re.compile(r'\b' + re.escape(skill) + r'\b', re.I)
            if pattern.search(combined_lower):
                found.append(skill.title() if skill.islower() else skill)
        skills[category] = list(dict.fromkeys(found))

    # Step 2: tokenize skills section, apply aliases + fuzzy matching
    skills_text = " ".join(lines).lower()
    tokens = re.split(r'[,|/•;\n\t]+', skills_text)

    # Flatten all known skills for fuzzy matching
    all_known_lower = [(s.lower(), cat) for cat, sl in TECH_SKILLS.items() for s in sl]
    known_strs = [s for s, _ in all_known_lower]

    for token in tokens:
        token_clean = token.strip().strip("()[]").lower()
        if not 1 < len(token_clean) < 40:
            continue

        # Check alias map first
        if token_clean in SKILL_ALIASES:
            canonical = SKILL_ALIASES[token_clean]
            # Find its category
            cat_found = "tools"
            for cat, sl in TECH_SKILLS.items():
                if any(s.lower() == canonical.lower() for s in sl):
                    cat_found = cat
                    break
            if canonical not in skills[cat_found]:
                skills[cat_found].append(canonical)
            continue

        # Reverse lookup: check SKILL_REVERSE for exact/alias match
        rev = lookup_skill(token_clean)
        if rev:
            canonical, cat_found = rev
            if canonical not in skills.get(cat_found, []):
                skills.setdefault(cat_found, []).append(canonical)
            continue

        # Fuzzy match against known skills (0.88 cutoff = tight, avoids false positives)
        close = get_close_matches(token_clean, known_strs, n=1, cutoff=0.88)
        if close:
            matched = close[0]
            for s_lower, cat in all_known_lower:
                if s_lower == matched:
                    # Use alias if available, else title-case
                    display = SKILL_ALIASES.get(token_clean, matched.title() if matched.islower() else matched)
                    if display not in skills[cat]:
                        skills[cat].append(display)
                    break

    return skills


# ── Projects parser ──────────────────────────────────────────────────────────

def parse_projects(lines: list) -> list:
    """
    Block-based collect-first project parser.

    Step 1 — Split into project blocks using blank lines (primary separator).
    Step 2 — If no blank lines, fall back to _split_by_titles() which detects
             a new title line appearing after content has been collected.
    Step 3 — Parse each block:
             • First non-bullet, short line → project name.
             • URL lines → link.
             • Tech-stack-only lines → tech[].
             • Everything else → raw_content buffer.
             _process_content_block() decides bullet vs paragraph format.

    Fixes vs. previous version:
      - No longer gates on `not raw_content` — multiple projects always detected.
      - `_is_tech_stack_line()` requires action-verb-free lines, so "Built with
        React and Python" is treated as content, not a tech listing.
    """
    entries = []
    uid_c   = [0]

    def uid() -> str:
        uid_c[0] += 1
        return f"proj_{uid_c[0]}"

    def _parse_block(block: list[str]) -> Optional[dict]:
        entry = {
            "id": uid(), "name": "", "description": "",
            "tech": [], "link": "", "bullets": [],
        }
        raw_content: list[str] = []

        for line in block:
            stripped = line.strip()
            if not stripped:
                continue

            # URL extraction
            url_m = URL_RE.search(stripped)
            if url_m and not entry["link"]:
                entry["link"] = url_m.group()
                remaining = URL_RE.sub("", stripped).strip()
                if len(remaining) < 4:
                    continue
                stripped = remaining

            # Tech-stack-only line (pure listing, no action verbs)
            if _is_tech_stack_line(stripped):
                for t in _TECH_KEYWORDS_RE.findall(stripped):
                    if t not in entry["tech"]:
                        entry["tech"].append(t)
                continue

            # Project name: first non-bullet, short-to-medium line in block
            if not entry["name"] and not _BULLET_PAT.match(stripped) and len(stripped.split()) <= 12:
                clean = _BULLET_PAT.sub('', stripped).strip()
                entry["name"] = clean
                for t in _TECH_KEYWORDS_RE.findall(stripped):
                    if t not in entry["tech"]:
                        entry["tech"].append(t)
                continue

            # Everything else → raw content
            clean = _BULLET_PAT.sub('', stripped).strip()
            if len(clean) > 4:
                raw_content.append(stripped)

        # Decide format and populate
        result       = _process_content_block(raw_content)
        n_bullet_src = sum(1 for l in raw_content if _BULLET_PAT.match(l.strip()))
        bullet_ratio = n_bullet_src / len(raw_content) if raw_content else 0

        if bullet_ratio >= 0.35:
            entry["bullets"]     = result
        else:
            entry["description"] = " ".join(result)
            entry["bullets"]     = []

        return entry if entry["name"] else None

    # ── Step 1: split by blank lines ─────────────────────────────────────────
    blocks = _split_into_blocks(lines)

    # ── Step 2: if only one block, try title-based splitting ─────────────────
    if len(blocks) == 1 and len(blocks[0]) > 2:
        blocks = _split_by_titles(blocks[0])

    # ── Step 3: parse each block ─────────────────────────────────────────────
    for block in blocks:
        if not block:
            continue
        parsed = _parse_block(block)
        if parsed:
            entries.append(parsed)

    return entries[:6]


# ── Certifications parser ────────────────────────────────────────────────────

def parse_certifications(lines: list) -> list:
    entries = []
    uid_c   = [0]

    def uid() -> str:
        uid_c[0] += 1
        return f"cert_{uid_c[0]}"

    for line in lines:
        raw = line.strip()
        if not raw:
            continue

        link = ""
        url_m = URL_RE.search(raw)
        if url_m:
            link = url_m.group()
            raw  = URL_RE.sub("", raw).strip()

        stripped = re.sub(r'^[•\-–—▪]\s*', '', raw)
        if not stripped:
            continue

        years = YEAR_RE.findall(stripped)
        date  = years[0] if years else ""

        issuer = ""
        for iss in sorted(CERT_ISSUERS, key=len, reverse=True):
            if iss in stripped.lower():
                issuer = iss.title()
                break

        name = YEAR_RE.sub("", stripped).strip(" –-,")
        if len(name) > 3:
            entries.append({
                "id": uid(), "name": name, "issuer": issuer, "date": date, "link": link,
            })

    return entries[:10]


# ── Achievements parser ───────────────────────────────────────────────────────

def parse_achievements(lines: list) -> list:
    """
    Achievements are competitive wins, rankings, honours, and recognition events.
    Unlike certifications, achievements have context that matters.
    """
    entries   = []
    current: Optional[dict] = None
    uid_c     = [0]

    def uid() -> str:
        uid_c[0] += 1
        return f"ach_{uid_c[0]}"

    def flush():
        nonlocal current
        if current and current["title"]:
            entries.append(current)
            current = None

    BULLET_RE = re.compile(r'^[•\-–—▪▸]\s')

    for line in lines:
        raw = line.strip()
        if not raw:
            flush()
            continue

        is_bullet = bool(BULLET_RE.match(raw))
        clean     = re.sub(r'^[•\-–—▪▸]\s*', '', raw).strip()

        years = YEAR_RE.findall(clean)
        date  = years[0] if years else ""

        lower_clean = clean.lower()
        has_signal  = any(s in lower_clean for s in ACHIEVEMENT_SIGNALS)

        # Improved heuristic: ANY short non-bullet line that starts with a capital
        # letter OR contains an achievement signal is treated as a new entry title.
        # This fixes cases like "Teaching Assistant, CS Dept" that lack signal words.
        looks_like_title = (
            len(clean) < 120
            and not is_bullet
            and (
                has_signal
                or date
                or (len(clean.split()) <= 14 and clean and clean[0].isupper())
            )
        )

        if looks_like_title and (current is None or has_signal or date):
            flush()
            # Try to split "Title — Issuer" or "Title, Issuer" patterns
            issuer = ""
            name = YEAR_RE.sub("", clean).strip(" –-,")
            for sep in [" — ", " – ", " - "]:
                if sep in name:
                    parts = name.split(sep, 1)
                    name = parts[0].strip()
                    issuer = parts[1].strip()
                    break
            current = {
                "id": uid(), "title": name, "issuer": issuer, "date": date, "description": "",
            }
        elif looks_like_title and current is not None:
            # Short line that looks like a title but we already have one: treat as issuer or description
            if not current["issuer"] and len(clean.split()) <= 8:
                current["issuer"] = YEAR_RE.sub("", clean).strip(" –-,")
            else:
                sep = ". " if current["description"] else ""
                current["description"] = (current["description"] + sep + clean)[:300]
        elif current and is_bullet and len(clean) > 3:
            sep = "; " if current["description"] else ""
            current["description"] = (current["description"] + sep + clean)[:300]
        elif current and not is_bullet and len(clean) > 3 and len(clean) < 200:
            if not current["issuer"] and len(clean.split()) <= 6:
                current["issuer"] = YEAR_RE.sub("", clean).strip(" –-,")
            else:
                sep = ". " if current["description"] else ""
                current["description"] = (current["description"] + sep + clean)[:300]
        elif current is None and clean:
            # Fallback: start an entry from any non-empty line
            flush()
            current = {
                "id": uid(), "title": clean, "issuer": "", "date": date, "description": "",
            }

    flush()
    return [e for e in entries if e["title"]][:10]


# ── Gemini structured extraction ─────────────────────────────────────────────

_GEMINI_PROMPT = """You are a precise resume data extractor.
Extract ALL information from this resume and return it as a single valid JSON object.

CRITICAL RULES:
- Return ONLY the JSON object — no markdown, no code fences, no explanation
- Do NOT invent, enhance, or infer any information not explicitly present
- Do NOT summarize or rephrase content — copy bullets and descriptions verbatim
- Remove bullet characters (•, -, –) from bullet text — store only the text
- dates: use the exact format shown in the resume (e.g. "Jan 2022", "2020", "2022–2024")
- current: true only if the role says "Present", "Current", "Now", or "Ongoing"
- skills: categorize each skill into the correct bucket (languages/frameworks/databases/cloud/tools)
- Empty fields → use "" for strings, [] for arrays, false for booleans

Return this exact JSON structure:
{
  "personal": {
    "name": "",
    "email": "",
    "phone": "",
    "location": "",
    "linkedin": "",
    "github": "",
    "portfolio": ""
  },
  "summary": "",
  "experience": [
    {
      "title": "",
      "company": "",
      "location": "",
      "startDate": "",
      "endDate": "",
      "current": false,
      "bullets": []
    }
  ],
  "education": [
    {
      "degree": "",
      "institution": "",
      "location": "",
      "startDate": "",
      "endDate": "",
      "gpa": "",
      "honors": ""
    }
  ],
  "skills": {
    "languages": [],
    "frameworks": [],
    "databases": [],
    "cloud": [],
    "tools": []
  },
  "projects": [
    {
      "name": "",
      "description": "",
      "tech": [],
      "link": "",
      "bullets": []
    }
  ],
  "certifications": [
    {
      "name": "",
      "issuer": "",
      "date": "",
      "link": ""
    }
  ],
  "achievements": [
    {
      "title": "",
      "issuer": "",
      "date": "",
      "description": ""
    }
  ]
}"""


def _extraction_quality(parsed: dict) -> int:
    """
    Score how much useful data the regex parser extracted (0–100).
    Used to decide whether to trigger the Gemini fallback.

    Weights:
      name present         → 20 pts
      ≥1 experience entry  → 25 pts
      ≥1 education entry   → 15 pts
      any skills           → 15 pts
      summary non-empty    → 10 pts
      ≥1 project entry     → 15 pts
    """
    score = 0
    personal = parsed.get("personal", {})
    if personal.get("name"):
        score += 20
    if parsed.get("experience"):
        score += 25
    if parsed.get("education"):
        score += 15
    skills = parsed.get("skills", {})
    if any(skills.get(k) for k in skills):
        score += 15
    if parsed.get("summary"):
        score += 10
    if parsed.get("projects"):
        score += 15
    return score


def _add_ids(parsed: dict) -> dict:
    """Post-process Gemini JSON: add unique IDs to every entry array."""
    for entry in parsed.get("experience", []):
        entry.setdefault("id", f"exp_{uuid.uuid4().hex[:8]}")
        entry.setdefault("bullets", [])
        entry.setdefault("current", False)

    for entry in parsed.get("education", []):
        entry.setdefault("id", f"edu_{uuid.uuid4().hex[:8]}")
        entry.setdefault("gpa", "")
        entry.setdefault("honors", "")

    for entry in parsed.get("projects", []):
        entry.setdefault("id", f"proj_{uuid.uuid4().hex[:8]}")
        entry.setdefault("bullets", [])
        entry.setdefault("tech", [])
        entry.setdefault("link", "")

    for entry in parsed.get("certifications", []):
        entry.setdefault("id", f"cert_{uuid.uuid4().hex[:8]}")
        entry.setdefault("link", "")

    for entry in parsed.get("achievements", []):
        entry.setdefault("id", f"ach_{uuid.uuid4().hex[:8]}")

    # Ensure personal has all keys
    personal_defaults = {
        "name": "", "email": "", "phone": "",
        "location": "", "linkedin": "", "github": "", "portfolio": "",
    }
    parsed.setdefault("personal", {})
    for k, v in personal_defaults.items():
        parsed["personal"].setdefault(k, v)

    # Ensure skills has all categories
    for cat in ("languages", "frameworks", "databases", "cloud", "tools"):
        parsed.setdefault("skills", {})
        parsed["skills"].setdefault(cat, [])

    # Ensure top-level arrays exist
    for key in ("experience", "education", "projects", "certifications", "achievements"):
        parsed.setdefault(key, [])
    parsed.setdefault("summary", "")

    return parsed


def _extract_with_gemini(file_bytes: bytes, filename: str) -> dict | None:
    """
    Gemini Vision structured extraction using google-genai (new SDK).

    Sends the file directly to Gemini 2.0 Flash as inline bytes.
    Gemini reads the PDF/image visually — handles scanned PDFs, multi-column
    layouts, tables, and complex formatting that breaks regex parsers.

    DOCX/DOC files are never sent here — python-docx handles them perfectly
    and Gemini cannot read binary Office formats visually.

    Returns the parsed dict (with IDs added), or None on any failure.
    Falls back silently on every exception so the regex result is used instead.
    """
    if not GEMINI_AVAILABLE or _gemini_client is None:
        return None

    try:
        ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else "pdf"

        # DOCX/DOC: python-docx extraction is reliable; Gemini can't read binary Office formats
        if ext in ("docx", "doc"):
            return None

        mime = {
            "pdf":  "application/pdf",
            "png":  "image/png",
            "jpg":  "image/jpeg",
            "jpeg": "image/jpeg",
            "webp": "image/webp",
        }.get(ext, "application/pdf")

        # ── instructor path: returns a validated Pydantic ResumeData model ────
        if INSTRUCTOR_AVAILABLE and _instructor_client is not None:
            try:
                # Import here to avoid circular dependency at module level
                from models.resume import ResumeData as _ResumeData
                contents_text = _GEMINI_PROMPT
                result_model = _instructor_client.chat.completions.create(
                    model=_GEMINI_MODELS[0],
                    response_model=_ResumeData,
                    messages=[{
                        "role": "user",
                        "content": [
                            _gtypes.Part.from_bytes(data=file_bytes, mime_type=mime),
                            contents_text,
                        ]
                    }],
                )
                # Convert Pydantic model to dict and add IDs
                data = result_model.model_dump()
                return _add_ids(data)
            except Exception:
                pass  # fall through to manual Gemini path

        # Build request: file bytes inline + prompt text
        # Try each model in fallback order — stops on first success
        contents = [
            _gtypes.Part.from_bytes(data=file_bytes, mime_type=mime),
            _GEMINI_PROMPT,
        ]
        response = None
        last_err = None
        for model_name in _GEMINI_MODELS:
            try:
                response = _gemini_client.models.generate_content(
                    model=model_name,
                    contents=contents,
                )
                break  # success — stop trying
            except Exception as e:
                last_err = e
                continue

        if response is None:
            return None  # all models failed → fall back to regex result

        raw = response.text.strip()
        # Strip markdown fences if Gemini added them despite instructions
        raw = re.sub(r"^```(?:json)?\s*", "", raw, flags=re.M)
        raw = re.sub(r"\s*```\s*$", "", raw, flags=re.M)
        raw = raw.strip()

        data = json.loads(raw)
        return _add_ids(data)

    except Exception:
        return None


# ── Main entry point ─────────────────────────────────────────────────────────

# Per-source confidence ceilings: AI sources are slightly less trusted than
# direct regex extraction because they may hallucinate or misformat fields.
_SOURCE_CONFIDENCE_CEILING: dict[str, float] = {
    "regex":  1.00,
    "gemini": 0.92,
    "spacy":  0.88,
}


def score_parsed_resume(result: dict, source: str = "regex") -> dict:
    """
    Compute per-field confidence scores (0.0–1.0) and add as '_confidence' key.
    Does not modify any existing fields.

    source: one of "regex" (default), "gemini", or "spacy".
            Each source has a confidence ceiling defined in
            _SOURCE_CONFIDENCE_CEILING — AI-sourced results are capped lower
            because they may misformat or hallucinate field values.
    """
    personal = result.get("personal", {})
    conf: dict[str, float] = {}

    name = personal.get("name", "")
    if re.match(r'^[A-Z][a-z]+ [A-Z]', name):
        conf["name"] = 0.92
    elif name and len(name.split()) >= 2:
        conf["name"] = 0.65
    else:
        conf["name"] = 0.0

    email = personal.get("email", "")
    conf["email"] = 0.98 if email and EMAIL_RE.match(email) else 0.0

    conf["phone"] = 0.90 if personal.get("phone") else 0.0

    # Experience: average completeness across all entries
    exp_list = result.get("experience", [])
    if exp_list:
        exp_scores = [
            (0.30 if e.get("title")    else 0) +
            (0.30 if e.get("company")  else 0) +
            (0.20 if e.get("startDate") else 0) +
            (0.20 if e.get("bullets")  else 0)
            for e in exp_list
        ]
        conf["experience"] = round(sum(exp_scores) / len(exp_scores), 2)
    else:
        conf["experience"] = 0.0

    # Skills: fraction of categories that have ≥1 skill
    skills = result.get("skills", {})
    filled_cats = sum(1 for v in skills.values() if v)
    conf["skills"] = round(filled_cats / max(len(skills), 1), 2)

    # Education
    edu_list = result.get("education", [])
    if edu_list:
        edu_scores = [
            (0.40 if e.get("degree") else 0) +
            (0.40 if e.get("institution") else 0) +
            (0.20 if e.get("endDate") else 0)
            for e in edu_list
        ]
        conf["education"] = round(sum(edu_scores) / len(edu_scores), 2)
    else:
        conf["education"] = 0.0

    # Overall: weighted average of key fields
    weights = {"name": 2, "email": 2, "experience": 3, "skills": 2, "education": 1}
    total_w = sum(weights.values())
    weighted = sum(conf.get(k, 0) * w for k, w in weights.items())
    conf["overall"] = round(weighted / total_w, 2)

    # Apply per-source ceiling so AI-sourced results never exceed their trust level
    ceiling = _SOURCE_CONFIDENCE_CEILING.get(source, 1.00)
    conf = {k: min(v, ceiling) for k, v in conf.items()}

    result["_confidence"] = conf
    result["_source"]     = source
    return result


def parse_resume_file(file_bytes: bytes, filename: str) -> dict:
    """
    Quality-gated parsing pipeline:

    1. Extract text (regex, always runs).
    2. Scanned PDF detection — if no extractable text and Gemini is available,
       route directly to Gemini; otherwise raise a clear error.
    3. Multi-column reordering via KMeans (PDF only).
    4. Unicode normalization + hyphenation fix.
    5. Regex parsing (section split → per-field parsers).
    6. Quality check via _extraction_quality():
         ≥ 70 pts  → return regex result directly (no API call needed).
         < 70 pts  → try Gemini Vision as enhancement; fall back to regex result
                     if Gemini is unavailable or fails.

    DOCX files skip Gemini entirely — python-docx handles them reliably and
    Gemini cannot read binary Office formats visually.
    """
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    if ext not in ("pdf", "docx", "doc"):
        raise ValueError(f"Unsupported file type .{ext} — upload PDF or DOCX.")

    # ── DOCX: style-aware regex extraction ──────────────────────────────────
    if ext in ("docx", "doc"):
        text, style_blocks = extract_docx_with_styles(file_bytes)
        if not text.strip():
            raise ValueError("No text found in the DOCX file. The document may be empty or corrupt.")
        text = normalize_unicode(fix_hyphenation(text))

        # Build heading hints from DOCX style metadata
        heading_hints: set[str] = {
            b["text"].strip() for b in style_blocks if b["is_heading"]
        }
        # Also treat short bold lines as potential section headers
        heading_hints |= {
            b["text"].strip() for b in style_blocks
            if b["is_bold"]
            and 0 < len(b["text"].strip()) <= 50
            and len(b["text"].strip().split()) <= 6
        }

        sections = split_sections(text, heading_hints=heading_hints if heading_hints else None)
        sections = _reclassify_by_content(sections)
        result = {
            "personal":       parse_contact(sections["header"], text),
            "summary":        parse_summary(sections["summary"]),
            "experience":     parse_experience(sections["experience"]),
            "education":      parse_education(sections["education"]),
            "skills":         parse_skills(sections["skills"], text),
            "projects":       parse_projects(sections["projects"]),
            "certifications": parse_certifications(sections["certifications"]),
            "achievements":   parse_achievements(sections["achievements"]),
        }
        return score_parsed_resume(result)

    # ── PDF: extract text + layout ───────────────────────────────────────────
    text, layout_blocks = extract_pdf_with_layout(file_bytes)

    # Scanned / image-based PDF detection
    if len(text.strip()) < 80:
        if GEMINI_AVAILABLE:
            gemini_result = _extract_with_gemini(file_bytes, filename)
            if gemini_result:
                return score_parsed_resume(gemini_result, source="gemini")
        raise ValueError(
            "This appears to be a scanned or image-based PDF — no extractable text was found. "
            "Please upload a digitally-created PDF, export your resume to DOCX, "
            "or enable AI parsing by setting GEMINI_API_KEY to process scanned documents."
        )

    # Multi-column reordering: read each column top-to-bottom before the next
    if layout_blocks:
        columns = detect_columns(layout_blocks)
        if len(columns) > 1:
            text = "\n".join(
                "\n".join(b["text"] for b in col)
                for col in columns
            )

    # Font-based section header hints for PDF
    font_hints = detect_section_headers_by_font(layout_blocks) if layout_blocks else set()

    # Normalize Unicode ligatures, smart quotes, soft hyphens, etc.
    text = normalize_unicode(fix_hyphenation(text))

    # Regex parsing — pass font-based heading hints to improve section detection
    sections = split_sections(text, heading_hints=font_hints if font_hints else None)
    sections = _reclassify_by_content(sections)
    result = {
        "personal":       parse_contact(sections["header"], text),
        "summary":        parse_summary(sections["summary"]),
        "experience":     parse_experience(sections["experience"]),
        "education":      parse_education(sections["education"]),
        "skills":         parse_skills(sections["skills"], text),
        "projects":       parse_projects(sections["projects"]),
        "certifications": parse_certifications(sections["certifications"]),
        "achievements":   parse_achievements(sections["achievements"]),
    }

    # Quality-gated Gemini enhancement: only call the API when regex result is weak
    quality = _extraction_quality(result)
    if quality < 70 and GEMINI_AVAILABLE:
        gemini_result = _extract_with_gemini(file_bytes, filename)
        if gemini_result:
            return score_parsed_resume(gemini_result, source="gemini")

    return score_parsed_resume(result)
