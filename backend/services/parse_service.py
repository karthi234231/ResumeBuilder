"""
Resume parser — zero required external API dependencies.
Optional: install spaCy + en_core_web_sm for improved NER-based extraction.

Extraction rules:
  - Project descriptions are kept verbatim (no enhancement or rewriting).
  - Company names, person names, dates are extracted with best-effort heuristics
    + optional spaCy NER fallback.
  - All text is categorised automatically into the structured JSON schema.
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
    """Return [(entity_text, label)] if spaCy available, else []."""
    if _nlp is None:
        return []
    doc = _nlp(text[:5000])  # cap to avoid slow processing
    return [(ent.text.strip(), ent.label_) for ent in doc.ents]


# ── Text extraction ──────────────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    pages = [page.get_text("text") for page in doc]
    doc.close()
    return "\n".join(pages).strip()


def _pdf_blocks(file_bytes: bytes) -> list[dict]:
    """
    Return blocks sorted top-to-bottom with font-size hints.
    Each block: {text, size, bold, y0}
    """
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    blocks: list[dict] = []
    for page in doc:
        for block in page.get_text("dict")["blocks"]:
            if block.get("type") != 0:
                continue
            for line in block.get("lines", []):
                line_text = ""
                max_size  = 0.0
                is_bold   = False
                for span in line.get("spans", []):
                    line_text += span.get("text", "")
                    s = span.get("size", 0)
                    if s > max_size:
                        max_size = s
                    if "bold" in span.get("font", "").lower():
                        is_bold = True
                line_text = line_text.strip()
                if line_text:
                    blocks.append({
                        "text": line_text,
                        "size": max_size,
                        "bold": is_bold,
                        "y0":   block["bbox"][1],
                    })
    doc.close()
    return blocks


def extract_text_from_docx(file_bytes: bytes) -> str:
    doc = Document(io.BytesIO(file_bytes))
    parts = []
    for p in doc.paragraphs:
        if p.text.strip():
            parts.append(p.text)
    # Also extract table cells (common in two-column resumes)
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

# Broad date pattern: handles "Jan 2023", "2023-01", "01/2023", "2021–2025", "2023 - Present"
DATE_RE = re.compile(
    r'(?:'
    r'(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}'   # Jan 2023
    r'|\d{4}\s*[-–—]\s*(?:\d{4}|present|current|now)'                         # 2021 - 2025
    r'|\d{1,2}[/\-]\d{4}'                                                      # 01/2023
    r'|\d{4}'                                                                   # bare year
    r')',
    re.I,
)
YEAR_RE   = re.compile(r'\b(19|20)\d{2}\b')
CGPA_RE   = re.compile(r'(?:CGPA|GPA|Grade)[:\s]+(\d+\.\d+)', re.I)
PERCENT_RE= re.compile(r'(\d{2,3}(?:\.\d+)?)\s*%')

SECTION_HEADERS = {
    "summary":        re.compile(r'^(summary|objective|profile|about me|overview|career objective)', re.I),
    "experience":     re.compile(r'^(experience|employment|work history|career|professional experience|work experience)', re.I),
    "education":      re.compile(r'^(education|academic|qualification|degree|academics)', re.I),
    "skills":         re.compile(r'^(skill|technical skill|technology|technologies|competenc|core competenc)', re.I),
    "projects":       re.compile(r'^(project|portfolio|personal project|academic project)', re.I),
    "certifications": re.compile(r'^(certif|award|achievement|honor|accomplishment|course)', re.I),
}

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

# ── Location helper ──────────────────────────────────────────────────────────

def _extract_location_from_text(text: str, exclude: list[str]) -> str:
    """Try spaCy GPE/LOC first, then 'City, Country/State' regex."""
    if NER_AVAILABLE:
        for ent_text, ent_label in _ner_entities(text):
            if ent_label in ("GPE", "LOC") and ent_text.strip() not in exclude:
                return ent_text.strip()
    m = LOCATION_RE.search(text)
    if m:
        candidate = m.group()
        if candidate not in exclude:
            return candidate
    return ""


# ── Section splitter ─────────────────────────────────────────────────────────

def split_sections(text: str) -> dict:
    lines = text.split("\n")
    sections: dict = {
        "header": [], "summary": [], "experience": [], "education": [],
        "skills": [], "projects": [], "certifications": [], "other": [],
    }
    current     = "header"
    header_done = False

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        matched = None
        if len(stripped) < 70:
            for sec, pat in SECTION_HEADERS.items():
                if pat.match(stripped):
                    matched = sec
                    break

        if matched:
            current     = matched
            header_done = True
        else:
            if not header_done and i < 20:
                sections["header"].append(stripped)
            else:
                sections[current].append(stripped)

    return sections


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
        raw = m.group()
        # Normalise to just the path
        linkedin = re.sub(r'^(?:https?://)?(?:www\.)?', '', raw, flags=re.I)

    github = ""
    m = GITHUB_RE.search(full_text)
    if m:
        raw = m.group()
        github = re.sub(r'^(?:https?://)?(?:www\.)?', '', raw, flags=re.I)

    portfolio = ""
    for url in URL_RE.findall(full_text):
        if "linkedin" not in url.lower() and "github" not in url.lower():
            portfolio = url
            break

    # ── Name extraction ──────────────────────────────────────────────────────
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

    # ── Location extraction ──────────────────────────────────────────────────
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
    """Return (startDate, endDate, isCurrent) from a line."""
    is_current = bool(re.search(r'\b(present|current|now|till\s+date)\b', stripped, re.I))
    all_dates  = DATE_RE.findall(stripped)

    start = ""
    end   = ""
    if len(all_dates) >= 2:
        start = str(all_dates[0]).strip()
        end   = "" if is_current else str(all_dates[1]).strip()
    elif len(all_dates) == 1:
        start = str(all_dates[0]).strip()

    return start, end, is_current


def parse_experience(lines: list) -> list:
    entries   = []
    current: Optional[dict] = None
    uid_c     = [0]
    # Buffer of recent non-bullet, non-date lines — used when date is on its own line
    context_lines: list[str] = []

    def uid() -> str:
        uid_c[0] += 1
        return f"exp_{uid_c[0]}"

    def flush():
        if current and (current["title"] or current["company"]):
            entries.append(current)

    SEP_RE = re.compile(r'\s*[|·•,]\s*|\s+(?:at|@)\s+')

    for line in lines:
        stripped = line.strip()
        if not stripped:
            # Blank line = block boundary; reset context but keep current entry open
            context_lines.clear()
            continue

        has_date  = bool(DATE_RE.search(stripped))
        is_bullet = bool(re.match(r'^[•\-–—▪▸➤●○◦✓✔]\s', stripped))
        clean_bullet = re.sub(r'^[•\-–—▪▸➤●○◦✓✔]\s*', '', stripped).strip()

        if has_date and len(stripped) < 150 and not is_bullet:
            flush()
            start, end, is_cur = _extract_dates(stripped)
            current = {
                "id": uid(), "title": "", "company": "", "location": "",
                "startDate": start, "endDate": end, "current": is_cur, "bullets": [],
            }

            # Remove dates/present from line to isolate title/company/location
            clean = DATE_RE.sub("", stripped).strip(" –-|·•,")
            clean = re.sub(r'\b(present|current|now|till\s+date)\b', '', clean, flags=re.I)
            clean = clean.strip(" –-|·•,/()")

            parts = [p.strip() for p in SEP_RE.split(clean) if p.strip() and len(p.strip()) > 1]

            if len(parts) >= 3:
                current["title"]    = parts[0]
                current["company"]  = parts[1]
                current["location"] = parts[2]
            elif len(parts) == 2:
                current["title"]   = parts[0]
                current["company"] = parts[1]
            elif len(parts) == 1:
                current["title"] = parts[0]

            # If date line had no useful text, use context_lines lookback
            if not current["title"] and not current["company"] and context_lines:
                if len(context_lines) >= 2:
                    # Check if last context line looks like company (short + org-ish)
                    current["title"]   = context_lines[-2]
                    current["company"] = context_lines[-1]
                elif len(context_lines) == 1:
                    ctx = context_lines[-1]
                    ctx_parts = [p.strip() for p in SEP_RE.split(ctx) if p.strip()]
                    if len(ctx_parts) >= 2:
                        current["title"]   = ctx_parts[0]
                        current["company"] = ctx_parts[1]
                    else:
                        current["title"] = ctx

            # Location fallback: try the full original stripped line
            if not current["location"]:
                current["location"] = _extract_location_from_text(
                    stripped, [current["title"], current["company"]]
                )

            # spaCy ORG for company if still missing
            if NER_AVAILABLE and current["title"] and not current["company"]:
                for ent_text, ent_label in _ner_entities(stripped):
                    if ent_label == "ORG" and ent_text.lower() != current["title"].lower():
                        current["company"] = ent_text
                        break

            context_lines.clear()

        elif current is not None:
            if is_bullet and clean_bullet and len(clean_bullet) > 5:
                current["bullets"].append(clean_bullet)
            elif not is_bullet and clean_bullet and len(clean_bullet) > 3:
                if not current["company"] and not current["bullets"]:
                    # Likely the company name on the next line
                    if NER_AVAILABLE:
                        for ent_text, ent_label in _ner_entities(clean_bullet):
                            if ent_label == "ORG":
                                current["company"] = ent_text
                                break
                    if not current["company"]:
                        current["company"] = clean_bullet
                elif not current["location"] and not current["bullets"]:
                    # Could be a standalone location line
                    loc = _extract_location_from_text(
                        clean_bullet, [current["title"], current["company"]]
                    )
                    if loc:
                        current["location"] = loc
                    else:
                        current["bullets"].append(clean_bullet)
                else:
                    current["bullets"].append(clean_bullet)
        else:
            # Before any entry: collect potential title/company lines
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
                    # parts[2] could be location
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

            # Location fallback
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
                loc = _extract_location_from_text(
                    clean_line, [current["degree"], current["institution"]]
                )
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

    # Extra pass: tokenise skills section directly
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

def parse_projects(lines: list) -> list:
    """
    Key rule: project descriptions are stored verbatim — no rewriting.
    The first non-bullet line after the title becomes the description exactly
    as written. Multi-sentence descriptions are joined as a single string.
    """
    entries   = []
    current: Optional[dict] = None
    uid_c     = [0]
    desc_lines: list[str] = []

    def uid() -> str:
        uid_c[0] += 1
        return f"proj_{uid_c[0]}"

    def flush():
        nonlocal current
        if current:
            if desc_lines:
                current["description"] = " ".join(desc_lines).strip()
            entries.append(current)
            desc_lines.clear()

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        is_bullet = bool(re.match(r'^[•\-–—▪▸➤●○◦✓✔]\s', stripped))
        clean     = re.sub(r'^[•\-–—▪▸➤●○◦✓✔]\s*', '', stripped).strip()

        # Check for URL — extract link before other processing
        url_m = URL_RE.search(stripped)
        if url_m and current and not current["link"]:
            current["link"] = url_m.group()
            # If the whole line is just a URL, skip further processing
            if len(stripped.replace(url_m.group(), "").strip()) < 4:
                continue

        if not is_bullet and len(stripped) <= 90 and len(stripped) > 3:
            # Detect tech-stack-only lines (2+ known tech names, short line)
            tech_only = re.findall(
                r'\b(React|Spring Boot|Python|Java|Node\.js|MongoDB|PostgreSQL|MySQL|'
                r'Docker|AWS|TensorFlow|PyTorch|FastAPI|Django|Next\.js|Angular|'
                r'Flutter|Kotlin|Swift|Redis|GraphQL|TypeScript|Vue|Express|Laravel|'
                r'Spring|Hibernate|Jenkins|Kubernetes|Terraform|Firebase)\b',
                stripped,
            )
            is_tech_line = len(tech_only) >= 2 and len(stripped.split()) <= 15

            if current and is_tech_line:
                for t in tech_only:
                    if t not in current["tech"]:
                        current["tech"].append(t)
            elif (
                current and current["name"]  # FIX: was current["title"] — projects use "name"
                and not is_tech_line
                and not current["bullets"]   # no bullets yet → could be description
            ):
                # Verbatim description line(s)
                desc_lines.append(clean)
            else:
                # New project title
                flush()
                current = {
                    "id": uid(), "name": clean, "description": "",
                    "tech": list(tech_only), "link": "", "bullets": [],
                }
                desc_lines.clear()

        elif current and is_bullet and clean and len(clean) > 5:
            # First bullet closes description accumulation
            if desc_lines:
                current["description"] = " ".join(desc_lines).strip()
                desc_lines.clear()
            current["bullets"].append(clean)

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

        # Extract URL before cleaning the line
        link = ""
        url_m = URL_RE.search(raw)
        if url_m:
            link = url_m.group()
            raw = URL_RE.sub("", raw).strip()

        stripped = re.sub(r'^[•\-–—▪]\s*', '', raw)
        if not stripped:
            continue

        years = YEAR_RE.findall(stripped)
        date  = years[0] if years else ""

        issuer = ""
        for iss in [
            "AWS", "Google", "Microsoft", "Meta", "Coursera", "Udemy", "NPTEL",
            "HackerRank", "LinkedIn", "Oracle", "Cisco", "IBM", "CompTIA",
            "Salesforce", "Infosys", "TCS", "Red Hat", "MongoDB", "Scrum",
        ]:
            if iss.lower() in stripped.lower():
                issuer = iss
                break

        name = YEAR_RE.sub("", stripped).strip(" –-,")
        if len(name) > 3:
            entries.append({
                "id": uid(), "name": name, "issuer": issuer, "date": date, "link": link,
            })

    return entries[:10]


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

    return {
        "personal":       parse_contact(sections["header"], text),
        "summary":        parse_summary(sections["summary"]),
        "experience":     parse_experience(sections["experience"]),
        "education":      parse_education(sections["education"]),
        "skills":         parse_skills(sections["skills"], text),
        "projects":       parse_projects(sections["projects"]),
        "certifications": parse_certifications(sections["certifications"]),
    }
