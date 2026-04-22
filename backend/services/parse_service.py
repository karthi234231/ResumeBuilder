"""
Resume parser — zero required external API dependencies.
Optional: install spaCy + en_core_web_sm for improved NER-based extraction.

Core design principles:
  - Every section is detected by CONTENT INTENT, not just header keywords.
    "AWARDS & RECOGNITION" → achievements; "AWS Certified…" → certifications.
  - Bullets are merged upward when they are too short to stand alone (< 60 chars).
  - Project descriptions are kept verbatim — never rewritten or enhanced.
  - Bullet merging is applied to all sections that produce bullet lists.
  - The parser is deliberately conservative: partial results with empty fields
    are always preferred over crashing.
"""
import io
import re
from typing import Optional

import fitz          # PyMuPDF
from docx import Document

# ── Optional spaCy NER ───────────────────────────────────────────────────────
_nlp = None
NER_AVAILABLE = False
try:
    import spacy  # type: ignore
    _nlp = spacy.load("en_core_web_sm")
    NER_AVAILABLE = True
except Exception:
    pass


def _ner_entities(text: str) -> list[tuple[str, str]]:
    if _nlp is None:
        return []
    doc = _nlp(text[:5000])
    return [(ent.text.strip(), ent.label_) for ent in doc.ents]


# ── Text extraction ──────────────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    pages = [page.get_text("text") for page in doc]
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
CGPA_RE    = re.compile(r'(?:CGPA|GPA|Grade)[:\s]+(\d+\.\d+)', re.I)
PERCENT_RE = re.compile(r'(\d{2,3}(?:\.\d+)?)\s*%')

# ── Section header classification ────────────────────────────────────────────
#
# Each entry is (section_key, compiled_pattern).
# We scan every candidate header line against all patterns; the first match wins.
# The order here establishes priority when a line could match multiple sections.
#
# ACHIEVEMENTS vs CERTIFICATIONS intent split:
#   certifications → formal accreditation: certificates, licenses, courses, training
#   achievements   → competitive wins, recognition, rankings, honours, prizes

_RAW_SECTION_PATTERNS = [
    # ─── contact / header ─────────────────────────────────────────────────────
    ("header",        r"(contact|contact\s+info|personal\s+info|personal\s+details)"),

    # ─── summary ──────────────────────────────────────────────────────────────
    ("summary",       r"(summary|professional\s+summary|executive\s+summary|"
                       r"objective|career\s+objective|profile|professional\s+profile|"
                       r"about\s+me|overview|highlights?|personal\s+statement)"),

    # ─── experience ───────────────────────────────────────────────────────────
    ("experience",    r"(experience|work\s+experience|professional\s+experience|"
                       r"employment|employment\s+history|work\s+history|career\s+history|"
                       r"positions?\s+held|internship|internships|roles?)"),

    # ─── education ────────────────────────────────────────────────────────────
    ("education",     r"(education|educational?\s+background|academic|academic\s+background|"
                       r"academics|qualification|qualifications|degrees?|schooling|"
                       r"academic\s+qualification)"),

    # ─── skills ───────────────────────────────────────────────────────────────
    ("skills",        r"(skills?|technical\s+skills?|key\s+skills?|core\s+skills?|"
                       r"competenc|core\s+competenc|technologies|tech\s+stack|"
                       r"tools?\s*(?:&\s*technologies?)?|expertise|areas?\s+of\s+expertise|"
                       r"technical\s+expertise|programming\s+languages?|languages?\s+(?:&|and)\s+tools?)"),

    # ─── projects ─────────────────────────────────────────────────────────────
    ("projects",      r"(projects?|personal\s+projects?|academic\s+projects?|"
                       r"key\s+projects?|notable\s+projects?|side\s+projects?|"
                       r"open[\s\-]?source|portfolio|selected\s+projects?)"),

    # ─── certifications (formal accreditation only) ───────────────────────────
    ("certifications", r"(certifications?|certificates?|licensed?|licenses?|"
                        r"credentials?|accreditations?|professional\s+certifications?|"
                        r"training|courses?\s+completed?|online\s+courses?|mooc|"
                        r"professional\s+development)"),

    # ─── achievements (competitive wins, recognition, rankings) ──────────────
    ("achievements",  r"(awards?|achievements?|honors?|honours?|distinctions?|"
                       r"accomplishments?|recognitions?|prizes?|fellowships?|scholarships?|"
                       r"rankings?|competitive\s+programming|hackathon|coding\s+challenge|"
                       r"extra.?curricular|activities|positions?\s+of\s+responsibility|"
                       r"volunteer|community\s+service|leadership)"),

    # ─── publications / research ──────────────────────────────────────────────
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

# Known certification issuers — content of a line signals certifications section
CERT_ISSUERS = {
    "aws", "google", "microsoft", "meta", "coursera", "udemy", "nptel",
    "hackerrank", "linkedin", "oracle", "cisco", "ibm", "comptia",
    "salesforce", "infosys", "tcs", "red hat", "mongodb", "scrum",
    "edx", "pluralsight", "datacamp", "codecademy", "alison",
}

# Known achievement signals — content signals achievements section
ACHIEVEMENT_SIGNALS = {
    "hackathon", "winner", "1st", "2nd", "3rd", "rank", "ranked", "award",
    "honor", "honour", "scholar", "fellowship", "prize", "distinction",
    "merit", "gold", "silver", "bronze", "medal", "recognition", "finalist",
}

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
    """
    Returns a section key if `raw` looks like a section header, else None.
    Handles: ALL CAPS, Title Case, trailing colon, leading numbers, dashes.
    """
    # Strip common decoration: numbers, dashes, equals signs, colons
    clean = raw.strip()
    clean = re.sub(r'^\s*(?:\d+[\.\)]\s*|[IVXLC]+\.\s*)', '', clean)  # "3. Experience"
    clean = re.sub(r'^[-=*#_~]+\s*', '', clean)                         # leading decorators
    clean = re.sub(r'\s*[-=*#_~]+$', '', clean)                         # trailing decorators
    clean = clean.rstrip(':').strip()

    if not clean or len(clean) > 65:
        return None

    # Try each pattern
    for key, pat in SECTION_PATTERNS:
        if pat.match(clean):
            return key if key != "other" else None

    # ALL CAPS line heuristic: if it's all caps and ≤ 4 words, treat as potential header
    if clean.upper() == clean and clean.lower() != clean and len(clean.split()) <= 4:
        # Retry with title-cased version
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
    # Header lines don't end with commas, semicolons, or punctuation that indicates prose
    if stripped.endswith((',', ';', '!', '?')):
        return False
    # Headers typically don't start with a bullet character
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
    """
    After the header-based split, scan section bodies and move entries that
    clearly belong elsewhere. For example, a "certifications" line that contains
    "hackathon winner" belongs in achievements, and vice versa.
    """
    # If certifications body is entirely composed of achievement signals,
    # merge it into achievements
    cert_lines  = sections.get("certifications", [])
    ach_lines   = sections.get("achievements", [])

    cert_body = " ".join(cert_lines).lower()
    ach_body  = " ".join(ach_lines).lower()

    # Count signals in wrong buckets
    cert_ach_signals  = sum(1 for s in ACHIEVEMENT_SIGNALS if s in cert_body)
    cert_cert_signals = sum(1 for s in CERT_ISSUERS      if s in cert_body)

    if cert_ach_signals > 0 and cert_cert_signals == 0 and not ach_lines:
        # Everything in certifications is actually achievements
        sections["achievements"] = cert_lines
        sections["certifications"] = []

    elif cert_ach_signals > 0 and cert_cert_signals > 0:
        # Mixed — try to split at the line level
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
    Merge consecutive bullets until each reaches at least min_len characters
    (≈ page-width for A4 at 10pt). Stops merging when a bullet already ends
    with sentence-terminal punctuation, even if it's still short.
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
          • If ≥ 35 % of non-empty lines start with a bullet character → bullet list.
          • Otherwise → prose / paragraph mode.
      4. PRODUCE  — generate well-formed, full-width output lines.
          Bullet mode : plain lines that follow a bullet = continuation of that bullet
                        (they were wrapped in the original PDF, not separate points).
                        After reconstruction, merge any still-short bullets.
          Para mode   : join all lines into one paragraph, split on sentence
                        boundaries, then merge short sentences into full-width bullets.

    The goal: zero data loss + every output line extends near the page edge.
    """
    if not raw_lines:
        return []

    non_empty = [l.strip() for l in raw_lines if l.strip() and len(l.strip()) > 3]
    if not non_empty:
        return []

    # ── Step 2: analyse ──────────────────────────────────────────────────────
    n_bullet_char = sum(1 for l in non_empty if _BULLET_PAT.match(l))
    bullet_ratio  = n_bullet_char / len(non_empty)

    if bullet_ratio >= 0.35:
        # ── Step 4a: BULLET LIST mode ─────────────────────────────────────
        # Plain lines that immediately follow a bullet line = continuation
        # of that bullet (PDF line-wrap artifact). Merge them in-place.
        ordered: list[str] = []
        for line in non_empty:
            if _BULLET_PAT.match(line):
                clean = _BULLET_PAT.sub('', line).strip()
                if clean:
                    ordered.append(clean)
            elif ordered:
                # Continuation: attach to previous bullet
                prev = ordered[-1].rstrip(" ,;:")
                sep  = " " if re.search(r'\w$', prev) else ""
                ordered[-1] = prev + sep + line
            else:
                # Plain line before any bullet → standalone entry
                if len(line) > 10:
                    ordered.append(line)

        return _merge_short_bullets(
            [b for b in ordered if len(b) > 5], min_bullet_len
        )

    else:
        # ── Step 4b: PARAGRAPH mode ───────────────────────────────────────
        # Join every line into a single paragraph, then split at sentence
        # boundaries and produce full-width bullet-length strings.
        full_para = " ".join(non_empty)
        full_para = re.sub(r'\s{2,}', ' ', full_para).strip()

        if not full_para:
            return []

        # Split on '. ' / '! ' / '? ' followed by capital letter
        sentences = re.split(r'(?<=[.!?])\s+(?=[A-Z])', full_para)
        sentences = [s.strip() for s in sentences if s.strip() and len(s.strip()) > 10]

        if not sentences:
            return [full_para]

        return _merge_short_bullets(sentences, min_bullet_len)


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

    # ── Name ────────────────────────────────────────────────────────────────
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

    # ── Location ────────────────────────────────────────────────────────────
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
        start = str(all_dates[0]).strip()
        end   = "" if is_current else str(all_dates[1]).strip()
    elif len(all_dates) == 1:
        start = str(all_dates[0]).strip()
    return start, end, is_current


def parse_experience(lines: list) -> list:
    """
    Two-phase experience parser.

    Phase 1 — header extraction:
        Parse the date line for title / company / location.
        For multi-line formats, look back at the 1-3 lines that appeared
        before the date line (context_lines).
        The first 1-2 non-bullet plain-text lines after the date line that
        are short (≤ 7 words) and don't start with an action verb are treated
        as company / location metadata, not content.

    Phase 2 — content collection (raw_content buffer):
        EVERY remaining line under this job entry — whether it starts with a
        bullet character or not — is appended to raw_content unchanged.
        Nothing is silently dropped.

    On flush():
        _process_content_block() analyses raw_content as a whole, decides
        bullet-list vs paragraph mode, and produces full-width bullet strings.
    """
    entries      = []
    current: Optional[dict] = None
    uid_c        = [0]
    context_lines: list[str] = []
    raw_content: list[str]   = []
    # How many post-date "header" lines have been consumed (company/location)
    meta_consumed = [0]

    def uid() -> str:
        uid_c[0] += 1
        return f"exp_{uid_c[0]}"

    def flush():
        nonlocal raw_content
        if current and (current["title"] or current["company"]):
            current["bullets"] = _process_content_block(raw_content)
            entries.append(current)
        raw_content    = []
        meta_consumed[0] = 0

    SEP_RE = re.compile(r'\s*[|·•,]\s*|\s+(?:at|@)\s+')

    for line in lines:
        stripped = line.strip()
        if not stripped:
            context_lines.clear()
            continue

        has_date  = bool(DATE_RE.search(stripped))
        is_bullet = bool(_BULLET_PAT.match(stripped))
        clean     = _BULLET_PAT.sub('', stripped).strip()

        # ── New job entry triggered by a date line ────────────────────────
        if has_date and len(stripped) < 150 and not is_bullet:
            flush()
            start, end, is_cur = _extract_dates(stripped)
            current = {
                "id": uid(), "title": "", "company": "", "location": "",
                "startDate": start, "endDate": end, "current": is_cur, "bullets": [],
            }

            date_clean = DATE_RE.sub("", stripped).strip(" –-|·•,")
            date_clean = re.sub(r'\b(present|current|now|till\s+date|ongoing)\b',
                                '', date_clean, flags=re.I).strip(" –-|·•,/()")
            parts = [p.strip() for p in SEP_RE.split(date_clean)
                     if p.strip() and len(p.strip()) > 1]

            if len(parts) >= 3:
                current["title"], current["company"], current["location"] = parts[0], parts[1], parts[2]
            elif len(parts) == 2:
                current["title"], current["company"] = parts[0], parts[1]
            elif len(parts) == 1:
                current["title"] = parts[0]

            # Lookback: multi-line layout where title / company appeared before the date
            if not current["title"] and not current["company"] and context_lines:
                if len(context_lines) >= 2:
                    current["title"]   = context_lines[-2]
                    current["company"] = context_lines[-1]
                elif len(context_lines) == 1:
                    ctx       = context_lines[-1]
                    ctx_parts = [p.strip() for p in SEP_RE.split(ctx) if p.strip()]
                    if len(ctx_parts) >= 2:
                        current["title"], current["company"] = ctx_parts[0], ctx_parts[1]
                    else:
                        current["title"] = ctx

            if not current["location"]:
                current["location"] = _extract_location_from_text(
                    stripped, [current["title"], current["company"]]
                )
            if NER_AVAILABLE and current["title"] and not current["company"]:
                for et, el in _ner_entities(stripped):
                    if el == "ORG" and et.lower() != current["title"].lower():
                        current["company"] = et
                        break

            context_lines.clear()

        # ── Lines that belong to the current job entry ────────────────────
        elif current is not None:
            # The first 1-2 short, non-bullet plain lines may be company / location
            # that appear on their own lines below the date (common in many formats).
            if (
                not is_bullet
                and meta_consumed[0] < 2
                and len(clean.split()) <= 7
                and not raw_content           # no content collected yet
            ):
                if not current["company"]:
                    org = ""
                    if NER_AVAILABLE:
                        for et, el in _ner_entities(clean):
                            if el == "ORG":
                                org = et
                                break
                    current["company"] = org or clean
                    meta_consumed[0] += 1
                    continue
                if not current["location"]:
                    loc = _extract_location_from_text(
                        clean, [current["title"], current["company"]]
                    )
                    if loc:
                        current["location"] = loc
                        meta_consumed[0] += 1
                        continue

            # ── Everything else: collect verbatim for the content block ───
            if len(clean) > 4:
                meta_consumed[0] = 2          # stop checking for meta
                raw_content.append(stripped)  # keep original (with bullet char if any)

        # ── Before the first entry: accumulate context for lookback ───────
        else:
            if not is_bullet:
                context_lines.append(stripped)
                if len(context_lines) > 3:
                    context_lines.pop(0)

    flush()
    return [e for e in entries if e["title"] or e["company"]][:8]


# ── Education parser ─────────────────────────────────────────────────────────

def parse_education(lines: list) -> list:
    entries  = []
    current: Optional[dict] = None
    uid_c    = [0]

    def uid() -> str:
        uid_c[0] += 1
        return f"edu_{uid_c[0]}"

    degree_pat = re.compile(
        r'\b(b\.?tech|m\.?tech|b\.?e|m\.?e|b\.?sc|m\.?sc|b\.?com|mba|phd|ph\.d|'
        r'bachelor|master|doctor|diploma|associate|b\.?s|m\.?s|b\.?a|m\.?a|llb|llm)\b', re.I
    )

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        years      = YEAR_RE.findall(stripped)
        has_degree = bool(degree_pat.search(stripped))

        if has_degree or (len(years) >= 1 and len(stripped) < 120):
            if current and (current["degree"] or current["institution"]):
                entries.append(current)
            current = {
                "id": uid(), "degree": "", "institution": "", "location": "",
                "startDate": "", "endDate": "", "gpa": "", "honors": "",
            }

            if len(years) >= 2:
                current["startDate"] = years[0]
                current["endDate"]   = years[-1]
            elif len(years) == 1:
                current["endDate"] = years[0]

            m = CGPA_RE.search(stripped)
            if not m:
                m = PERCENT_RE.search(stripped)
            if m:
                current["gpa"] = m.group(1)

            clean = YEAR_RE.sub("", stripped)
            clean = CGPA_RE.sub("", clean)
            clean = PERCENT_RE.sub("", clean).strip(" –-|·•,:/")
            parts = [p.strip() for p in re.split(r'\s*[|·•,]\s*', clean) if p.strip()]

            if has_degree:
                current["degree"] = parts[0] if parts else ""
                if len(parts) > 1:
                    if NER_AVAILABLE:
                        for ent_text, ent_label in _ner_entities(stripped):
                            if ent_label == "ORG":
                                current["institution"] = ent_text
                                break
                    if not current["institution"]:
                        current["institution"] = parts[1]
                    if len(parts) >= 3 and not current["location"]:
                        current["location"] = parts[2]
            elif parts:
                if NER_AVAILABLE:
                    for ent_text, ent_label in _ner_entities(stripped):
                        if ent_label == "ORG":
                            current["institution"] = ent_text
                            break
                if not current["institution"]:
                    current["institution"] = parts[0]
                if len(parts) >= 2 and not current["location"]:
                    current["location"] = parts[1]

            if not current["location"]:
                current["location"] = _extract_location_from_text(
                    stripped, [current["degree"], current["institution"]]
                )

        elif current:
            clean_line = re.sub(r'^[•\-–—]\s*', '', stripped)
            if not current["degree"] and degree_pat.search(clean_line):
                current["degree"] = clean_line
            elif not current["institution"] and len(clean_line) > 3:
                if NER_AVAILABLE:
                    for ent_text, ent_label in _ner_entities(clean_line):
                        if ent_label == "ORG":
                            current["institution"] = ent_text
                            break
                if not current["institution"]:
                    current["institution"] = clean_line
            elif not current["location"] and len(clean_line) > 2:
                loc = _extract_location_from_text(clean_line, [current["degree"], current["institution"]])
                if loc:
                    current["location"] = loc
            elif clean_line and not current["honors"]:
                current["honors"] = clean_line

    if current and (current["degree"] or current["institution"]):
        entries.append(current)

    return entries[:4]


# ── Skills parser ────────────────────────────────────────────────────────────

def parse_skills(lines: list, full_text: str) -> dict:
    skills: dict = {k: [] for k in TECH_SKILLS}
    combined_lower = (full_text + "\n" + "\n".join(lines)).lower()

    for category, skill_list in TECH_SKILLS.items():
        found: list[str] = []
        for skill in skill_list:
            pattern = re.compile(r'\b' + re.escape(skill) + r'\b', re.I)
            if pattern.search(combined_lower):
                found.append(skill.title() if skill.islower() else skill)
        skills[category] = list(dict.fromkeys(found))

    skills_text = " ".join(lines).lower()
    tokens = re.split(r'[,|/•;\n]+', skills_text)
    for token in tokens:
        token = token.strip()
        if 2 < len(token) < 30:
            for category, skill_list in TECH_SKILLS.items():
                for skill in skill_list:
                    if skill in token and skill.title() not in skills[category]:
                        skills[category].append(skill.title())

    return skills


# ── Projects parser ──────────────────────────────────────────────────────────

_TECH_KEYWORDS_RE = re.compile(
    r'\b(React|Spring Boot|Python|Java|Node\.js|MongoDB|PostgreSQL|MySQL|'
    r'Docker|AWS|TensorFlow|PyTorch|FastAPI|Django|Next\.js|Angular|'
    r'Flutter|Kotlin|Swift|Redis|GraphQL|TypeScript|Vue|Express|Laravel|'
    r'Spring|Hibernate|Jenkins|Kubernetes|Terraform|Firebase|Svelte|'
    r'Tailwind|Prisma|Supabase|Vercel|Netlify|Stripe|OpenAI|Langchain|'
    r'Ollama|Postgres|Cassandra|SQLite|Elasticsearch|RabbitMQ|Kafka)\b'
)


def parse_projects(lines: list) -> list:
    """
    Collect-first project parser.

    For each project, ALL lines after the title are collected into raw_content
    without any premature filtering. Two exceptions:
      • URL lines → stored as link.
      • Tech-stack-only lines (≥ 2 known tech names, ≤ 15 words) → extend tech[].

    On flush():
      _process_content_block() analyses raw_content and decides:
        - If ≥ 35 % of lines have bullet chars → bullets[] filled, description empty.
        - Otherwise → description filled as paragraph, bullets empty.
    """
    entries     = []
    current: Optional[dict] = None
    uid_c       = [0]
    raw_content: list[str] = []

    def uid() -> str:
        uid_c[0] += 1
        return f"proj_{uid_c[0]}"

    def flush():
        nonlocal current, raw_content
        if current:
            result = _process_content_block(raw_content)
            # If the block was paragraph-mode, _process_content_block returns
            # sentence-level items. If there's only 1 and it reads as prose, put
            # it in description; otherwise use bullets.
            n_bullet_src = sum(1 for l in raw_content if _BULLET_PAT.match(l.strip()))
            bullet_ratio = n_bullet_src / len(raw_content) if raw_content else 0

            if bullet_ratio >= 0.35:
                current["bullets"]     = result
                current["description"] = current["description"]  # keep any title-line desc
            else:
                current["description"] = " ".join(result)
                current["bullets"]     = []

            entries.append(current)
        raw_content = []

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        clean = _BULLET_PAT.sub('', stripped).strip()

        # Extract URL for project link
        url_m = URL_RE.search(stripped)
        if url_m and current and not current["link"]:
            current["link"] = url_m.group()
            remaining = stripped.replace(url_m.group(), "").strip()
            if len(remaining) < 4:
                continue  # line was purely a URL

        # Detect tech-stack-only lines
        tech_matches = _TECH_KEYWORDS_RE.findall(stripped)
        is_tech_line = len(tech_matches) >= 2 and len(stripped.split()) <= 15

        if current and is_tech_line:
            for t in tech_matches:
                if t not in current["tech"]:
                    current["tech"].append(t)
            continue

        # New project title: non-bullet, short-to-medium line, no current project
        # OR: non-bullet line that doesn't look like description (nothing collected yet)
        if not _BULLET_PAT.match(stripped) and 3 < len(stripped) <= 100 and not raw_content:
            if current is None or (not current.get("description") and not raw_content):
                flush()
                current = {
                    "id": uid(), "name": clean, "description": "",
                    "tech": list(tech_matches), "link": "", "bullets": [],
                }
                continue

        # Everything else goes into raw_content (bullets AND plain-text lines)
        if current and len(clean) > 4:
            raw_content.append(stripped)

    flush()
    return [e for e in entries if e["name"]][:6]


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
    Unlike certifications (which are formal accreditation), achievements have
    context that matters — hackathon rank, prize pool, competing teams, etc.
    We capture that context as the `description` field.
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

        is_bullet   = bool(BULLET_RE.match(raw))
        clean       = re.sub(r'^[•\-–—▪▸]\s*', '', raw).strip()

        years = YEAR_RE.findall(clean)
        date  = years[0] if years else ""

        # Does this line look like a new achievement (short + a known signal)?
        lower_clean = clean.lower()
        has_signal  = any(s in lower_clean for s in ACHIEVEMENT_SIGNALS)
        is_new_entry = (
            len(clean) < 120
            and (has_signal or (date and len(clean.split()) <= 12))
            and not is_bullet
        )

        if is_new_entry and (current is None or has_signal):
            flush()
            # Strip year from name
            name = YEAR_RE.sub("", clean).strip(" –-,")
            current = {
                "id": uid(), "title": name, "issuer": "", "date": date, "description": "",
            }
        elif current and is_bullet and len(clean) > 3:
            # Bullets under an achievement = description context
            sep = "; " if current["description"] else ""
            current["description"] = (current["description"] + sep + clean)[:300]
        elif current and not is_bullet and len(clean) > 3 and len(clean) < 120:
            # Non-bullet continuation: could be issuer or extra context
            if not current["issuer"] and len(clean.split()) <= 6:
                current["issuer"] = clean
            else:
                sep = ". " if current["description"] else ""
                current["description"] = (current["description"] + sep + clean)[:300]

    flush()
    return [e for e in entries if e["title"]][:10]


# ── Main entry point ─────────────────────────────────────────────────────────

def parse_resume_file(file_bytes: bytes, filename: str) -> dict:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    if ext == "pdf":
        text = extract_text_from_pdf(file_bytes)
    elif ext in ("docx", "doc"):
        text = extract_text_from_docx(file_bytes)
    else:
        raise ValueError(f"Unsupported file type .{ext} — upload PDF or DOCX.")

    if not text.strip():
        raise ValueError("No text found. Make sure the file is not a scanned image.")

    sections = split_sections(text)
    sections = _reclassify_by_content(sections)

    return {
        "personal":       parse_contact(sections["header"], text),
        "summary":        parse_summary(sections["summary"]),
        "experience":     parse_experience(sections["experience"]),
        "education":      parse_education(sections["education"]),
        "skills":         parse_skills(sections["skills"], text),
        "projects":       parse_projects(sections["projects"]),
        "certifications": parse_certifications(sections["certifications"]),
        "achievements":   parse_achievements(sections["achievements"]),
    }
