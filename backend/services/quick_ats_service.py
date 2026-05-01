"""
Quick ATS Service — purpose-built for the home-page /api/quick-ats endpoint.

Design constraints (from enterprise spec):
  - latency_target_ms: 1500  (p95)
  - throughput_rps:    200
  - llm:               0     (no Gemini / GPT calls)
  - embeddings:        1     (local MiniLM-L6-v2, kept warm in memory)

Latency budget per stage:
  MIME check + file read   50ms
  PyMuPDF text extract    100ms
  Basic segmentation       30ms
  Entity extraction        80ms
  Rule-based scoring       40ms
  TF-IDF scoring           60ms
  Embedding inference     200ms  ← CPU-bound, runs in thread pool
  Score fusion + output    20ms
  ─────────────────────────────
  Total (median)          580ms  → 920ms headroom for p95 jitter
"""

from __future__ import annotations

import io
import math
import os
import re
import time
import zipfile
from dataclasses import dataclass
from pathlib import Path
from typing import Optional

import yaml

# ─── optional heavy deps — degrade gracefully if not installed ───────────────
try:
    import fitz  # PyMuPDF
    PYMUPDF_AVAILABLE = True
except ImportError:
    PYMUPDF_AVAILABLE = False

try:
    import docx as _docx
    DOCX_AVAILABLE = True
except ImportError:
    DOCX_AVAILABLE = False

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity as sk_cosine
    import numpy as np
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

try:
    from sentence_transformers import SentenceTransformer
    import numpy as np  # noqa: F811 — re-import is harmless
    SBERT_AVAILABLE = True
except ImportError:
    SBERT_AVAILABLE = False

# ─── Paths ───────────────────────────────────────────────────────────────────
_BACKEND_DIR = Path(__file__).parent.parent
_TAXONOMY_PATH = _BACKEND_DIR / "skills_taxonomy.yaml"
_ALIASES_PATH  = _BACKEND_DIR / "skill_aliases.yaml"

# ─── Role template corpus ─────────────────────────────────────────────────────
# Each value is a bag-of-keywords representative of that role.
# Sourced from the keywordDB in frontend/lib/ats/keywordDB.ts.
ROLE_CORPUS: dict[str, str] = {
    "software-engineer": (
        "python java javascript typescript react node.js spring boot docker kubernetes "
        "aws git ci/cd rest api microservices sql postgresql redis kafka agile scrum "
        "algorithms data structures object oriented design patterns testing unit test"
    ),
    "backend-developer": (
        "python java node.js go rust express fastapi django spring boot rest api "
        "graphql postgresql mysql mongodb redis kafka rabbitmq docker kubernetes aws "
        "authentication authorization jwt oauth microservices load balancing caching"
    ),
    "frontend-developer": (
        "javascript typescript react vue angular next.js html css tailwind sass "
        "webpack vite jest cypress redux zustand react query accessibility performance "
        "responsive design mobile first figma ui ux chrome devtools"
    ),
    "fullstack-developer": (
        "javascript typescript python react next.js node.js express fastapi "
        "postgresql mongodb redis docker aws git rest api graphql authentication "
        "ci/cd devops linux agile testing jest cypress"
    ),
    "data-scientist": (
        "python r pandas numpy scikit-learn tensorflow pytorch machine learning "
        "deep learning nlp computer vision statistics regression classification "
        "clustering neural networks jupyter sql data wrangling feature engineering "
        "model evaluation a/b testing matplotlib seaborn spark hadoop"
    ),
    "data-analyst": (
        "sql python r excel power bi tableau data visualization statistics "
        "regression analysis pivot tables dashboards reporting kpi metrics "
        "data cleaning etl business intelligence storytelling stakeholder"
    ),
    "devops-engineer": (
        "docker kubernetes helm terraform ansible jenkins gitlab ci github actions "
        "aws gcp azure linux bash shell scripting monitoring prometheus grafana "
        "elk stack logging alerting incident response sre reliability scalability"
    ),
    "mobile-developer": (
        "swift kotlin react native flutter ios android xcode android studio "
        "rest api firebase sqlite core data push notifications app store "
        "google play ci/cd fastlane unit testing ui testing performance"
    ),
    "qa-engineer": (
        "selenium playwright cypress jest pytest unit testing integration testing "
        "e2e testing manual testing test planning bug tracking jira agile "
        "regression smoke performance testing api testing postman sql"
    ),
    "product-manager": (
        "product roadmap stakeholder management user stories agile scrum backlog "
        "prioritization okr kpi metrics a/b testing user research wireframes "
        "figma jira confluence go to market strategy cross functional leadership"
    ),
    "data-engineer": (
        "python spark hadoop kafka airflow dbt sql postgresql redshift bigquery "
        "snowflake etl elt data pipeline data lake data warehouse aws glue "
        "docker kubernetes terraform ci/cd data modeling schema design"
    ),
    "cloud-architect": (
        "aws gcp azure terraform cloudformation kubernetes docker microservices "
        "serverless lambda api gateway vpc security iam networking load balancing "
        "high availability disaster recovery cost optimization sla sre"
    ),
    "ml-engineer": (
        "python pytorch tensorflow mlflow kubeflow sagemaker docker kubernetes "
        "machine learning model deployment model serving feature store data pipeline "
        "gpu cuda onnx triton monitoring drift detection ci/cd for ml"
    ),
    "ux-designer": (
        "figma sketch adobe xd prototyping wireframing user research usability "
        "testing information architecture design systems accessibility a11y "
        "user journeys personas design thinking heuristics stakeholder"
    ),
    "business-analyst": (
        "requirements gathering stakeholder management business process modeling "
        "uml sql excel power bi tableau jira confluence agile waterfall "
        "gap analysis risk assessment change management functional specification"
    ),
    "security-engineer": (
        "penetration testing vulnerability assessment owasp burp suite metasploit "
        "siem splunk aws security iam network security firewall encryption pki "
        "incident response threat modeling compliance soc2 iso 27001 zero trust"
    ),
    "fresher": (
        "python java javascript c++ data structures algorithms object oriented "
        "git github projects internship coursework gpa academic achievements "
        "competitive programming leetcode hackathon open source contribution"
    ),
}

# Keyword tiers per role — critical keywords the ATS expects
ROLE_KEYWORDS: dict[str, dict[str, list[str]]] = {
    "software-engineer": {
        "critical": ["python", "java", "javascript", "git", "sql", "rest api", "docker"],
        "important": ["kubernetes", "aws", "ci/cd", "microservices", "testing"],
    },
    "backend-developer": {
        "critical": ["python", "node.js", "rest api", "sql", "docker", "authentication"],
        "important": ["redis", "kafka", "microservices", "kubernetes", "aws"],
    },
    "frontend-developer": {
        "critical": ["javascript", "typescript", "react", "html", "css", "testing"],
        "important": ["next.js", "webpack", "accessibility", "responsive design"],
    },
    "fullstack-developer": {
        "critical": ["javascript", "react", "node.js", "sql", "rest api", "git"],
        "important": ["docker", "aws", "ci/cd", "testing", "typescript"],
    },
    "data-scientist": {
        "critical": ["python", "machine learning", "pandas", "scikit-learn", "sql"],
        "important": ["deep learning", "pytorch", "tensorflow", "statistics", "visualization"],
    },
    "data-analyst": {
        "critical": ["sql", "python", "excel", "data visualization", "statistics"],
        "important": ["power bi", "tableau", "dashboard", "reporting", "etl"],
    },
    "devops-engineer": {
        "critical": ["docker", "kubernetes", "terraform", "aws", "ci/cd", "linux"],
        "important": ["helm", "prometheus", "grafana", "ansible", "jenkins"],
    },
    "mobile-developer": {
        "critical": ["swift", "kotlin", "react native", "flutter", "rest api"],
        "important": ["firebase", "push notifications", "testing", "app store"],
    },
    "qa-engineer": {
        "critical": ["selenium", "testing", "bug tracking", "test planning", "sql"],
        "important": ["cypress", "jest", "api testing", "agile", "jira"],
    },
    "product-manager": {
        "critical": ["roadmap", "stakeholder", "agile", "metrics", "user research"],
        "important": ["okr", "a/b testing", "jira", "figma", "prioritization"],
    },
    "data-engineer": {
        "critical": ["python", "spark", "sql", "etl", "data pipeline", "aws"],
        "important": ["kafka", "airflow", "dbt", "redshift", "bigquery", "docker"],
    },
    "cloud-architect": {
        "critical": ["aws", "kubernetes", "terraform", "security", "microservices"],
        "important": ["serverless", "networking", "high availability", "sla"],
    },
    "ml-engineer": {
        "critical": ["python", "pytorch", "tensorflow", "docker", "model deployment"],
        "important": ["mlflow", "kubeflow", "kubernetes", "gpu", "feature store"],
    },
    "ux-designer": {
        "critical": ["figma", "prototyping", "user research", "wireframing"],
        "important": ["usability testing", "accessibility", "design systems"],
    },
    "business-analyst": {
        "critical": ["requirements", "stakeholder", "sql", "excel", "documentation"],
        "important": ["power bi", "jira", "agile", "uml", "risk assessment"],
    },
    "security-engineer": {
        "critical": ["penetration testing", "vulnerability", "owasp", "encryption"],
        "important": ["siem", "aws security", "incident response", "compliance"],
    },
    "fresher": {
        "critical": ["python", "java", "data structures", "algorithms", "git"],
        "important": ["projects", "internship", "competitive programming"],
    },
}

# ─── ATS Rule Definitions ────────────────────────────────────────────────────
@dataclass
class RuleViolation:
    rule_id:         str
    category:        str
    severity:        str   # "critical" | "warning" | "info"
    points_deducted: float
    message:         str


# ─── Startup: load models and taxonomy ───────────────────────────────────────
_SKILLS_FLAT:   set[str]  = set()
_ALIAS_MAP:     dict[str, str] = {}
_SBERT_MODEL:   Optional[object] = None
_ROLE_EMBEDDINGS: dict[str, object] = {}
_TFIDF_MATRIX:  Optional[object] = None
_TFIDF_VECTORIZER: Optional[object] = None
_ROLE_LIST:     list[str] = list(ROLE_CORPUS.keys())


def _load_taxonomy() -> None:
    global _SKILLS_FLAT, _ALIAS_MAP
    try:
        with open(_TAXONOMY_PATH, "r", encoding="utf-8") as f:
            data = yaml.safe_load(f)
        skills: set[str] = set()
        for category_skills in data.values():
            if isinstance(category_skills, list):
                for s in category_skills:
                    skills.add(str(s).lower())
        _SKILLS_FLAT = skills
    except Exception:
        _SKILLS_FLAT = set()

    try:
        with open(_ALIASES_PATH, "r", encoding="utf-8") as f:
            alias_data = yaml.safe_load(f)
        if isinstance(alias_data, dict):
            _ALIAS_MAP = {k.lower(): v.lower() for k, v in alias_data.items()}
    except Exception:
        _ALIAS_MAP = {}


def _load_sbert() -> None:
    global _SBERT_MODEL, _ROLE_EMBEDDINGS
    if not SBERT_AVAILABLE:
        return
    try:
        model = SentenceTransformer("all-MiniLM-L6-v2")
        embeddings = {}
        for role, corpus in ROLE_CORPUS.items():
            # Truncate to first 512 chars — captures most signal-rich text
            vec = model.encode(corpus[:512], normalize_embeddings=True)
            embeddings[role] = vec
        _SBERT_MODEL = model
        _ROLE_EMBEDDINGS = embeddings
    except Exception:
        _SBERT_MODEL = None
        _ROLE_EMBEDDINGS = {}


def _build_tfidf_corpus() -> None:
    global _TFIDF_VECTORIZER, _TFIDF_MATRIX
    if not SKLEARN_AVAILABLE:
        return
    try:
        vectorizer = TfidfVectorizer(
            ngram_range=(1, 2),
            max_features=500,
            sublinear_tf=True,
        )
        corpus_texts = list(ROLE_CORPUS.values())
        matrix = vectorizer.fit_transform(corpus_texts)
        _TFIDF_VECTORIZER = vectorizer
        _TFIDF_MATRIX = matrix
    except Exception:
        _TFIDF_VECTORIZER = None
        _TFIDF_MATRIX = None


def startup_warmup() -> None:
    """
    Call once at application startup — NOT per request.
    Loads taxonomy, SBERT model, and pre-computes TF-IDF corpus matrix.
    Total startup overhead: ~2–4s (dominated by SBERT model load).
    """
    _load_taxonomy()
    _build_tfidf_corpus()
    _load_sbert()  # heaviest — do last so taxonomy/tfidf are ready sooner


# ─── File Validation ─────────────────────────────────────────────────────────
MAGIC_BYTES: dict[bytes, str] = {
    b"%PDF":           "pdf",
    b"PK\x03\x04":    "zip",   # DOCX is a ZIP
    b"\xd0\xcf\x11\xe0": "cfb", # Legacy .doc (CFBF)
}

MAX_ZIP_RATIO = 50  # reject if uncompressed/compressed > 50× (ZIP bomb)


def _check_mime(data: bytes) -> str:
    """
    Return detected MIME type string or raise ValueError.
    Checks magic bytes, not Content-Type header (which is spoofable).
    """
    header = data[:8]
    for magic, kind in MAGIC_BYTES.items():
        if header.startswith(magic):
            if kind == "zip":
                # Verify it's actually a DOCX (not XLSX, PPTX, etc.)
                try:
                    with zipfile.ZipFile(io.BytesIO(data)) as zf:
                        names = zf.namelist()
                        if not any("[Content_Types].xml" == n for n in names):
                            raise ValueError("ZIP archive is not a valid DOCX file.")
                        # Content_Types check for wordprocessingml
                        ct = zf.read("[Content_Types].xml").decode("utf-8", errors="ignore")
                        if "wordprocessingml" not in ct:
                            raise ValueError("ZIP archive is not a valid DOCX file.")
                        # ZIP bomb check
                        total_uncomp = sum(i.file_size for i in zf.infolist())
                        if total_uncomp / max(len(data), 1) > MAX_ZIP_RATIO:
                            raise ValueError("File rejected: suspicious compression ratio (possible ZIP bomb).")
                    return "docx"
                except zipfile.BadZipFile:
                    raise ValueError("File appears to be a ZIP but could not be opened.")
            return kind  # "pdf" or "cfb"
    raise ValueError("Unsupported file type. Only PDF and DOCX are accepted.")


def validate_upload(data: bytes, filename: str) -> str:
    """
    Full validation pipeline. Returns detected type ("pdf" | "docx").
    Raises ValueError with a user-facing message on failure.
    """
    if len(data) == 0:
        raise ValueError("Uploaded file is empty.")
    if len(data) > 5 * 1024 * 1024:
        raise ValueError("File too large. Maximum allowed size is 5 MB.")

    detected = _check_mime(data)
    if detected == "cfb":
        raise ValueError("Legacy .doc format is not supported. Please convert to DOCX or PDF.")
    return detected


# ─── Text Extraction ─────────────────────────────────────────────────────────
def extract_text(data: bytes, file_type: str) -> tuple[str, int]:
    """
    Fast text extraction. Returns (text, page_count).
    PyMuPDF fast_mode = get_text("text") — no bounding boxes, no layout.
    """
    if file_type == "pdf":
        if not PYMUPDF_AVAILABLE:
            raise RuntimeError("PyMuPDF not installed.")
        doc = fitz.open(stream=data, filetype="pdf")
        pages = doc.page_count
        chunks = []
        for page in doc:
            chunks.append(page.get_text("text"))
        doc.close()
        return "\n".join(chunks), pages

    if file_type == "docx":
        if not DOCX_AVAILABLE:
            raise RuntimeError("python-docx not installed.")
        doc = _docx.Document(io.BytesIO(data))
        texts = [p.text for p in doc.paragraphs if p.text.strip()]
        # Also extract table cells
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    if cell.text.strip():
                        texts.append(cell.text)
        return "\n".join(texts), 1  # DOCX page count not reliable without rendering

    raise ValueError(f"Unknown file_type: {file_type}")


# ─── Basic Segmentation ──────────────────────────────────────────────────────
_SECTION_PATTERNS: dict[str, re.Pattern] = {
    "contact":        re.compile(r"(?i)(phone|email|linkedin|github|address|location|portfolio|mobile)"),
    "summary":        re.compile(r"(?im)^(summary|objective|profile|about\s*me|professional\s*summary)\s*$"),
    "experience":     re.compile(r"(?im)^(experience|work\s*history|employment|career\s*history|work\s*experience)\s*$"),
    "education":      re.compile(r"(?im)^(education|academic|qualification|degree|schooling)\s*$"),
    "skills":         re.compile(r"(?im)^(skills|technical\s*skills|competencies|technologies|core\s*competencies)\s*$"),
    "projects":       re.compile(r"(?im)^(projects|personal\s*projects|side\s*projects|key\s*projects)\s*$"),
    "certifications": re.compile(r"(?im)^(certif\w*|licens\w*|credential\w*|accreditation\w*)\s*$"),
    "achievements":   re.compile(r"(?im)^(achievements|awards|honors|accomplishments|recognition)\s*$"),
}


def detect_sections(text: str) -> tuple[list[str], list[str]]:
    found, missing = [], []
    for name, pattern in _SECTION_PATTERNS.items():
        if pattern.search(text):
            found.append(name)
        else:
            missing.append(name)
    return found, missing


# ─── Entity Extraction ───────────────────────────────────────────────────────
_EMAIL_RE    = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
_PHONE_RE    = re.compile(r"(\+?\d[\d\s\-().]{7,15}\d)")
_LINKEDIN_RE = re.compile(r"(?i)linkedin\.com/in/[\w\-]+")
_DATE_RE     = re.compile(
    r"(?i)(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|january|february|"
    r"march|april|june|july|august|september|october|november|december)"
    r"[\s,]+\d{4}"
)
_DEGREE_RE   = re.compile(
    r"(?i)\b(bachelor|master|phd|ph\.d\.?|b\.?s\.?|m\.?s\.?|b\.?e\.?|"
    r"b\.?tech\.?|m\.?tech\.?|associate|diploma|mba|mca|bca|"
    r"b\.?sc\.?|m\.?sc\.?|b\.?a\.?|m\.?a\.?)\b"
)
_WEAK_VERB_RE = re.compile(
    r"(?i)\b(worked on|helped with|assisted in|was responsible for|"
    r"participated in|involved in|contributed to)\b"
)
_PRONOUN_RE  = re.compile(r"(?i)\b(i |my |me )\b")
_METRIC_RE   = re.compile(r"\d+\s*(%|x|×|\+|k\b|m\b|b\b|million|billion|percent|users|customers)")
_STRONG_VERB_RE = re.compile(
    r"(?i)^(built|designed|developed|implemented|architected|led|launched|"
    r"optimized|reduced|increased|improved|automated|deployed|migrated|"
    r"created|delivered|scaled|engineered|refactored|integrated|established)"
)


def extract_entities(text: str) -> dict:
    has_email    = bool(_EMAIL_RE.search(text))
    has_phone    = bool(_PHONE_RE.search(text))
    has_linkedin = bool(_LINKEDIN_RE.search(text))
    has_degree   = bool(_DEGREE_RE.search(text))

    # Experience: count date ranges as proxy for job entries
    date_matches    = _DATE_RE.findall(text)
    experience_entries = max(0, len(date_matches) // 2)  # start + end date per job

    # Skills: match against taxonomy
    text_lower = text.lower()
    found_skills: list[str] = []
    for skill in _SKILLS_FLAT:
        canonical = _ALIAS_MAP.get(skill, skill)
        if re.search(r"\b" + re.escape(skill) + r"\b", text_lower):
            found_skills.append(canonical)
    found_skills = list(dict.fromkeys(found_skills))  # deduplicate, preserve order

    # Bullet quality metrics
    lines = [l.strip() for l in text.splitlines() if l.strip().startswith(("•", "-", "*", "–", "▸", "◦"))]
    bullets_with_metrics  = sum(1 for l in lines if _METRIC_RE.search(l))
    bullets_with_weak     = sum(1 for l in lines if _WEAK_VERB_RE.search(l))
    bullets_with_pronouns = sum(1 for l in lines if _PRONOUN_RE.search(l))
    bullets_strong_start  = sum(1 for l in lines if _STRONG_VERB_RE.search(l.lstrip("•-*–▸◦ ")))
    total_bullets         = len(lines)

    return {
        "has_email":          has_email,
        "has_phone":          has_phone,
        "has_linkedin":       has_linkedin,
        "has_degree":         has_degree,
        "experience_entries": experience_entries,
        "skills":             found_skills,
        "skill_count":        len(found_skills),
        "total_bullets":      total_bullets,
        "bullets_with_metrics":  bullets_with_metrics,
        "bullets_with_weak":     bullets_with_weak,
        "bullets_with_pronouns": bullets_with_pronouns,
        "bullets_strong_start":  bullets_strong_start,
    }


# ─── Rule-Based Scoring ───────────────────────────────────────────────────────
def run_ats_rules(
    entities:        dict,
    sections_found:  list[str],
    sections_missing: list[str],
    page_count:      int,
    text:            str,
) -> tuple[float, list[RuleViolation]]:
    """
    Returns (score_0_to_100, list_of_violations).
    Score starts at 100 and deductions are applied per rule violation.
    """
    score = 100.0
    violations: list[RuleViolation] = []

    def deduct(rule_id: str, category: str, severity: str, points: float, msg: str) -> None:
        nonlocal score
        score -= points
        violations.append(RuleViolation(rule_id, category, severity, points, msg))

    # ── Contact (15% weight → max 15 pts deductible) ─────────────────────────
    if not entities["has_email"]:
        deduct("C001", "contact", "critical", 10.0,
               "No email address found — ATS cannot contact you without it.")
    if not entities["has_phone"]:
        deduct("C002", "contact", "critical", 5.0,
               "No phone number found — most ATS platforms require a phone.")

    # ── Experience (30% weight → max 30 pts) ─────────────────────────────────
    exp = entities["experience_entries"]
    if exp == 0:
        deduct("E001", "experience", "critical", 20.0,
               "No work experience detected — ATS filters typically require at least one role.")
    elif exp == 1:
        deduct("E002", "experience", "warning", 5.0,
               "Only one experience entry detected — add more roles or internships to strengthen the profile.")

    if entities["total_bullets"] < 4:
        deduct("E003", "experience", "warning", 8.0,
               "Very few bullet points — ATS and recruiters expect 3–5 impact bullets per role.")

    if entities["total_bullets"] > 0:
        metric_ratio = entities["bullets_with_metrics"] / entities["total_bullets"]
        if metric_ratio < 0.20:
            deduct("E004", "experience", "warning", 6.0,
                   f"Only {int(metric_ratio*100)}% of bullets contain measurable impact — "
                   "add numbers, percentages, and scale indicators (e.g. 'reduced latency by 40%').")

        weak_ratio = entities["bullets_with_weak"] / entities["total_bullets"]
        if weak_ratio > 0.30:
            deduct("E005", "experience", "warning", 4.0,
                   "Many bullets use passive or weak verbs ('worked on', 'helped with') — "
                   "start each bullet with a strong action verb.")

    # ── Education (15% weight → max 15 pts) ──────────────────────────────────
    if not entities["has_degree"]:
        deduct("ED001", "education", "warning", 8.0,
               "No degree keyword found — some ATS systems hard-filter by education level.")
    if "education" in sections_missing:
        deduct("ED002", "education", "warning", 5.0,
               "No 'Education' section header detected — ATS may miss your qualifications.")

    # ── Skills (20% weight → max 20 pts) ─────────────────────────────────────
    skill_count = entities["skill_count"]
    if skill_count < 3:
        deduct("SK001", "skills", "critical", 15.0,
               f"Only {skill_count} recognized technical skills found — most ATS systems "
               "score keyword density; aim for 8–15 relevant skills.")
    elif skill_count < 8:
        deduct("SK002", "skills", "warning", 6.0,
               f"{skill_count} skills detected — expand your skills section to at least 8 "
               "to improve keyword match scores.")

    if "skills" in sections_missing:
        deduct("SK003", "skills", "warning", 5.0,
               "No labeled 'Skills' section found — ATS keyword parsers look for this header explicitly.")

    # ── Content Quality (15% weight → max 15 pts) ────────────────────────────
    if entities["bullets_with_pronouns"] > 0:
        deduct("CQ001", "content_quality", "warning", 3.0,
               f"{entities['bullets_with_pronouns']} bullet(s) use first-person pronouns ('I', 'my', 'me') — "
               "remove them for a professional, ATS-compatible tone.")

    if entities["total_bullets"] > 0:
        strong_ratio = entities["bullets_strong_start"] / entities["total_bullets"]
        if strong_ratio < 0.50:
            deduct("CQ002", "content_quality", "info", 4.0,
                   f"Only {int(strong_ratio*100)}% of bullets start with a strong action verb — "
                   "begin each bullet with a verb like 'Built', 'Designed', 'Reduced'.")

    # ── Format (5% weight → max 5 pts) ───────────────────────────────────────
    if page_count > 2:
        deduct("F001", "format", "warning", 4.0,
               f"Resume is {page_count} pages — most ATS and recruiters prefer 1–2 pages. "
               "Trim older or less relevant experience.")

    if "summary" in sections_missing:
        deduct("F002", "format", "info", 2.0,
               "No professional summary detected — a 2–3 sentence summary boosts keyword density "
               "at the top of the page where ATS parsers weight it highest.")

    return max(0.0, score), violations


# ─── TF-IDF Scoring ──────────────────────────────────────────────────────────
def tfidf_score_and_role(resume_text: str) -> tuple[float, str]:
    """
    Returns (tfidf_score_0_to_100, detected_role_id).
    Uses pre-built corpus matrix from startup_warmup().
    """
    if not SKLEARN_AVAILABLE or _TFIDF_VECTORIZER is None or _TFIDF_MATRIX is None:
        return 50.0, "software-engineer"  # graceful fallback

    try:
        resume_vec = _TFIDF_VECTORIZER.transform([resume_text])
        similarities = sk_cosine(resume_vec, _TFIDF_MATRIX)[0]
        best_idx = int(np.argmax(similarities))
        best_score = float(similarities[best_idx]) * 100
        detected_role = _ROLE_LIST[best_idx]
        return round(best_score, 2), detected_role
    except Exception:
        return 50.0, "software-engineer"


# ─── Embedding Scoring ────────────────────────────────────────────────────────
def embedding_score(resume_text: str, role: str) -> float:
    """
    Compute cosine similarity between resume and the pre-encoded role corpus.
    Returns 0–100. Runs in a thread (called via asyncio.run_in_executor).
    """
    if not SBERT_AVAILABLE or _SBERT_MODEL is None or role not in _ROLE_EMBEDDINGS:
        return 50.0  # graceful fallback

    try:
        resume_vec = _SBERT_MODEL.encode(
            resume_text[:512],          # truncate to first 512 chars
            normalize_embeddings=True,  # L2 norm → dot product = cosine
        )
        role_vec = _ROLE_EMBEDDINGS[role]
        cosine = float(np.dot(resume_vec, role_vec))
        # Cosine for resume-vs-corpus typically 0.2–0.6 range; scale to 0–100
        scaled = max(0.0, min(100.0, cosine * 100))
        return round(scaled, 2)
    except Exception:
        return 50.0


# ─── Score Fusion ─────────────────────────────────────────────────────────────
def fuse_scores(rule_score: float, tfidf: float, embed: float) -> float:
    """
    Weighted combination with sigmoid calibration.

    Weights: rule_based 40%, tfidf 35%, embeddings 25%
    (mirrors spec priority ordering: rule_based > tfidf > embeddings)

    Sigmoid calibration: raw scores cluster 40–70; sigmoid centered at 50
    expands the distribution to the full 0–100 range for better UX readability.
    """
    raw = (rule_score * 0.40) + (tfidf * 0.35) + (embed * 0.25)
    # Sigmoid: f(x) = 100 / (1 + e^(-k*(x-50)))  with k=0.08
    calibrated = 100.0 / (1.0 + math.exp(-0.08 * (raw - 50.0)))
    return round(calibrated, 1)


# ─── Missing Keywords ─────────────────────────────────────────────────────────
def get_missing_keywords(found_skills: list[str], detected_role: str) -> list[str]:
    """
    Return top missing keywords for the detected role.
    Critical keywords come first, then important ones.
    Excludes skills already present in the resume.
    """
    role_kws = ROLE_KEYWORDS.get(detected_role, ROLE_KEYWORDS["software-engineer"])
    found_lower = {s.lower() for s in found_skills}

    missing: list[str] = []
    for tier in ("critical", "important"):
        for kw in role_kws.get(tier, []):
            if kw.lower() not in found_lower and kw not in missing:
                missing.append(kw)

    return missing[:10]


# ─── Top Issues ───────────────────────────────────────────────────────────────
def get_top_issues(violations: list[RuleViolation], n: int = 3) -> list[dict]:
    """
    Rank violations by points_deducted (descending) and return top N
    formatted for the API response.
    """
    ranked = sorted(violations, key=lambda v: v.points_deducted, reverse=True)
    return [
        {
            "rule_id":  v.rule_id,
            "category": v.category,
            "severity": v.severity,
            "message":  v.message,
        }
        for v in ranked[:n]
    ]


# ─── Score Label ──────────────────────────────────────────────────────────────
def score_label(score: float) -> str:
    if score >= 85: return "Excellent"
    if score >= 70: return "Strong"
    if score >= 55: return "Moderate"
    if score >= 40: return "Low"
    return "Filtered"


def score_color(score: float) -> str:
    if score >= 85: return "#22c55e"
    if score >= 70: return "#84cc16"
    if score >= 55: return "#f59e0b"
    if score >= 40: return "#f97316"
    return "#ef4444"
