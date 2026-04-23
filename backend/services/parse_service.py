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


def _ner_entities(text: str) -> list[tuple[str, str]]:
    if _nlp is None:
        return []
    doc = _nlp(text[:5000])
    return [(ent.text.strip(), ent.label_) for ent in doc.ents]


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


def extract_text_from_docx(file_bytes: bytes) -> str:
    doc = Document(io.BytesIO(file_bytes))
    parts = []
    for p in doc.paragraphs:
        if p.text.strip():
            parts.append(p.text)
    for table in doc.tables:
        for row in table.rows:
            row_texts = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_texts:
                parts.append("  |  ".join(row_texts))
    return "\n".join(parts).strip()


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
            col0 = sorted(
                [b for b, l in zip(blocks, labels) if l == 0],
                key=lambda b: (b["page"], b["y0"])
            )
            col1 = sorted(
                [b for b, l in zip(blocks, labels) if l == 1],
                key=lambda b: (b["page"], b["y0"])
            )
            return [col0, col1]
    except Exception:
        pass
    return [sorted(blocks, key=lambda b: (b["page"], b["y0"]))]


# ── Regex helpers ────────────────────────────────────────────────────────────

EMAIL_RE    = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')
PHONE_RE    = re.compile(r'(\+?\d[\d\s\-().]{7,}\d)')
LINKEDIN_RE = re.compile(r'(?:https?://)?(?:www\.)?linkedin\.com/in/[\w\-]+', re.I)
GITHUB_RE   = re.compile(r'(?:https?://)?(?:www\.)?github\.com/[\w\-]+(?:/[\w\-]+)?', re.I)
URL_RE      = re.compile(r'https?://[\w./\-?=#&@%+:~]+', re.I)
LOCATION_RE = re.compile(r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*),\s*([A-Z][A-Za-z]+(?:\s+[A-Z][a-z]+)*)\b')

DATE_RE = re.compile(
    r'(?:'
    r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}'
    r'|\d{4}\s*[-–—]\s*(?:\d{4}|present|current|now)'
    r'|\d{1,2}[/\-]\d{4}'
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

TECH_SKILLS = {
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
SKILL_ALIASES: dict[str, str] = {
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

def _extract_location_from_text(text: str, exclude: list[str]) -> str:
    if NER_AVAILABLE:
        for ent_text, ent_label in _ner_entities(text):
            if ent_label in ("GPE", "LOC") and ent_text.strip() not in exclude:
                return ent_text.strip()
    m = LOCATION_RE.search(text)
    if m and m.group() not in exclude:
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

    if clean.upper() == clean and clean.lower() != clean and len(clean.split()) <= 4:
        title_clean = clean.title()
        for key, pat in SECTION_PATTERNS:
            if pat.match(title_clean):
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

def split_sections(text: str) -> dict:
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
        for ent_text, ent_label in _ner_entities(blob):
            if ent_label == "PERSON" and len(ent_text.split()) >= 2:
                name = ent_text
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
                    for et, el in _ner_entities(stripped):
                        if el == "ORG" and et.lower() != entry["title"].lower():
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
                        for et, el in _ner_entities(clean):
                            if el == "ORG":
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

def score_parsed_resume(result: dict) -> dict:
    """
    Compute per-field confidence scores (0.0–1.0) and add as '_confidence' key.
    Does not modify any existing fields.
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

    result["_confidence"] = conf
    return result


def parse_resume_file(file_bytes: bytes, filename: str) -> dict:
    """
    Two-stage parsing pipeline:

    Stage 1 — Gemini Vision (if API key is set):
      Sends the file directly to Gemini. Reads it visually — handles scanned
      PDFs, multi-column layouts, tables, and any complex format perfectly.
      Returns structured JSON in one shot.

    Stage 2 — Regex parser fallback (always available, no API needed):
      Runs when Gemini is unavailable, hits a rate limit, or returns no data.
      PyMuPDF extracts raw text → regex/block logic segments into fields.
      Works perfectly for standard single-column digital PDFs.

    DOCX files skip Stage 1 — python-docx handles them reliably and Gemini
    cannot read binary Office formats visually.
    """
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    if ext not in ("pdf", "docx", "doc"):
        raise ValueError(f"Unsupported file type .{ext} — upload PDF or DOCX.")

    # ── Stage 1: Gemini Vision ───────────────────────────────────────────────
    if GEMINI_AVAILABLE and ext == "pdf":
        gemini_result = _extract_with_gemini(file_bytes, filename)
        if gemini_result:
            return gemini_result

    # ── Stage 2: regex parser fallback ──────────────────────────────────────
    layout_blocks: list[dict] = []
    if ext == "pdf":
        text, layout_blocks = extract_pdf_with_layout(file_bytes)
    else:
        text = extract_text_from_docx(file_bytes)

    if not text.strip():
        raise ValueError("No text found. Make sure the file is not a scanned image.")

    # Multi-column reordering: read each column top-to-bottom before the next
    if layout_blocks:
        columns = detect_columns(layout_blocks)
        if len(columns) > 1:
            # Reconstruct text: left column fully, then right column fully
            text = "\n".join(
                "\n".join(b["text"] for b in col)
                for col in columns
            )

    sections = split_sections(text)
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
