"""
Resume parser — zero external API dependencies.
Extracts text from PDF/DOCX then uses regex + heuristics to build structured JSON.
"""
import io
import re
import json
from typing import Optional
import fitz          # PyMuPDF
from docx import Document


# ── Text extraction ──────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    pages = [page.get_text("text") for page in doc]
    doc.close()
    return "\n".join(pages).strip()


def extract_text_from_docx(file_bytes: bytes) -> str:
    doc = Document(io.BytesIO(file_bytes))
    return "\n".join(p.text for p in doc.paragraphs if p.text.strip()).strip()


# ── Regex helpers ────────────────────────────────────────────────

EMAIL_RE   = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+')
PHONE_RE   = re.compile(r'(\+?\d[\d\s\-().]{7,}\d)')
LINKEDIN_RE= re.compile(r'linkedin\.com/in/[\w\-]+', re.I)
GITHUB_RE  = re.compile(r'github\.com/[\w\-]+', re.I)
URL_RE     = re.compile(r'https?://[\w./\-]+', re.I)
DATE_RE    = re.compile(
    r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s*\d{4}'
    r'|\d{4}\s*[-–]\s*\d{4}'
    r'|\d{1,2}/\d{4}'
    r'|\d{4}',
    re.I
)
YEAR_RE    = re.compile(r'\b(19|20)\d{2}\b')
CGPA_RE    = re.compile(r'(?:CGPA|GPA|Grade)[:\s]+(\d+\.\d+)', re.I)
PERCENT_RE = re.compile(r'(\d{2,3}(?:\.\d+)?)\s*%')

SECTION_HEADERS = {
    "summary":        re.compile(r'^(summary|objective|profile|about|overview)', re.I),
    "experience":     re.compile(r'^(experience|employment|work|career|professional experience|work experience)', re.I),
    "education":      re.compile(r'^(education|academic|qualification|degree)', re.I),
    "skills":         re.compile(r'^(skill|technical skill|technology|technologies|competenc)', re.I),
    "projects":       re.compile(r'^(project|portfolio)', re.I),
    "certifications": re.compile(r'^(certif|award|achievement|honor|accomplishment)', re.I),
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


# ── Section splitter ─────────────────────────────────────────────

def split_sections(text: str) -> dict:
    lines = text.split("\n")
    sections = {"header": [], "summary": [], "experience": [], "education": [],
                "skills": [], "projects": [], "certifications": [], "other": []}
    current = "header"
    header_done = False

    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue

        # Detect section heading (short line that matches a header pattern)
        matched = None
        if len(stripped) < 60:
            for sec, pat in SECTION_HEADERS.items():
                if pat.match(stripped):
                    matched = sec
                    break

        if matched:
            current = matched
            header_done = True
        else:
            if not header_done and i < 15:
                sections["header"].append(stripped)
            else:
                sections[current].append(stripped)

    return sections


# ── Contact parser ───────────────────────────────────────────────

def parse_contact(header_lines: list, full_text: str) -> dict:
    blob = "\n".join(header_lines) or full_text[:500]

    email = ""
    m = EMAIL_RE.search(blob)
    if m: email = m.group()

    phone = ""
    m = PHONE_RE.search(blob)
    if m:
        raw = m.group().strip()
        phone = re.sub(r'\s+', ' ', raw)

    linkedin = ""
    m = LINKEDIN_RE.search(full_text)
    if m: linkedin = m.group()

    github = ""
    m = GITHUB_RE.search(full_text)
    if m: github = m.group()

    portfolio = ""
    for url in URL_RE.findall(full_text):
        if "linkedin" not in url and "github" not in url:
            portfolio = url
            break

    # Name: first non-email, non-phone line in header
    name = ""
    for line in header_lines[:5]:
        if not EMAIL_RE.search(line) and not PHONE_RE.search(line) and len(line.split()) <= 5:
            candidate = line.strip()
            if candidate and candidate[0].isupper():
                name = candidate
                break

    # Location: look for city/country pattern
    location = ""
    loc_pat = re.compile(r'[A-Z][a-z]+(?:\s[A-Z][a-z]+)*,\s*[A-Z][a-z]+(?:\s[A-Z][a-z]+)*')
    for line in header_lines:
        m = loc_pat.search(line)
        if m:
            location = m.group()
            break

    return dict(name=name, email=email, phone=phone,
                location=location, linkedin=linkedin,
                github=github, portfolio=portfolio)


# ── Summary parser ───────────────────────────────────────────────

def parse_summary(lines: list) -> str:
    return " ".join(lines).strip()[:600]


# ── Experience parser ────────────────────────────────────────────

def parse_experience(lines: list) -> list:
    entries = []
    current: Optional[dict] = None
    uid_counter = [0]

    def uid():
        uid_counter[0] += 1
        return f"exp_{uid_counter[0]}"

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        dates = DATE_RE.findall(stripped)
        has_date = bool(dates)

        # Detect new entry: line with date + potential title/company
        if has_date and len(stripped) < 120:
            if current:
                entries.append(current)
            current = {
                "id": uid(), "title": "", "company": "", "location": "",
                "startDate": "", "endDate": "", "current": False, "bullets": [],
            }
            # Try to extract dates
            all_dates = DATE_RE.findall(stripped)
            if len(all_dates) >= 2:
                current["startDate"] = str(all_dates[0]).strip()
                end = str(all_dates[1]).strip()
                if "present" in stripped.lower() or "current" in stripped.lower():
                    current["current"] = True
                else:
                    current["endDate"] = end
            elif len(all_dates) == 1:
                current["startDate"] = str(all_dates[0]).strip()
                if "present" in stripped.lower() or "current" in stripped.lower():
                    current["current"] = True

            # Remove dates from line to get title/company
            clean = DATE_RE.sub("", stripped).strip(" –-|·•,")
            parts = re.split(r'\s*[|·•,]\s*', clean)
            if len(parts) >= 2:
                current["title"]   = parts[0].strip()
                current["company"] = parts[1].strip()
            elif len(parts) == 1 and parts[0]:
                current["title"] = parts[0].strip()

        elif current is not None:
            # Bullet or continuation
            clean = re.sub(r'^[•\-–—▪▸➤●○◦]\s*', '', stripped)
            if clean and len(clean) > 5:
                if not current["company"] and not any(c in clean for c in ["•","-","–"]):
                    if not current["title"]:
                        current["title"] = clean
                    elif not current["company"]:
                        current["company"] = clean
                else:
                    current["bullets"].append(clean)

    if current:
        entries.append(current)

    return [e for e in entries if e["title"] or e["company"]][:8]


# ── Education parser ─────────────────────────────────────────────

def parse_education(lines: list) -> list:
    entries = []
    current: Optional[dict] = None
    uid_c = [0]

    def uid():
        uid_c[0] += 1
        return f"edu_{uid_c[0]}"

    degree_pat = re.compile(
        r'\b(b\.?tech|m\.?tech|b\.?e|m\.?e|b\.?sc|m\.?sc|b\.?com|mba|phd|ph\.d|'
        r'bachelor|master|doctor|diploma|associate|b\.?s|m\.?s)\b', re.I
    )

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        years = YEAR_RE.findall(stripped)
        has_degree = bool(degree_pat.search(stripped))

        if has_degree or (len(years) >= 1 and len(stripped) < 120):
            if current:
                entries.append(current)
            current = {
                "id": uid(), "degree": "", "institution": "", "location": "",
                "startDate": "", "endDate": "", "gpa": "", "honors": "",
            }

            # Extract years
            if len(years) >= 2:
                current["startDate"] = years[0]
                current["endDate"]   = years[-1]
            elif len(years) == 1:
                current["endDate"] = years[0]

            # Extract GPA
            m = CGPA_RE.search(stripped)
            if not m: m = PERCENT_RE.search(stripped)
            if m: current["gpa"] = m.group(1)

            clean = YEAR_RE.sub("", stripped)
            clean = CGPA_RE.sub("", clean).strip(" –-|·•,:/")
            parts = re.split(r'\s*[|·•,]\s*', clean)
            if has_degree:
                current["degree"] = parts[0].strip()
                if len(parts) > 1:
                    current["institution"] = parts[1].strip()
            elif parts:
                current["institution"] = parts[0].strip()

        elif current:
            stripped_clean = re.sub(r'^[•\-–—]\s*', '', stripped)
            if not current["degree"] and degree_pat.search(stripped_clean):
                current["degree"] = stripped_clean
            elif not current["institution"] and len(stripped_clean) > 5:
                current["institution"] = stripped_clean
            elif stripped_clean and not current["honors"]:
                current["honors"] = stripped_clean

    if current:
        entries.append(current)

    return [e for e in entries if e["degree"] or e["institution"]][:4]


# ── Skills parser ────────────────────────────────────────────────

def parse_skills(lines: list, full_text: str) -> dict:
    skills: dict = {"languages": [], "frameworks": [], "databases": [], "cloud": [], "tools": []}
    text_lower = (full_text + "\n".join(lines)).lower()

    for category, skill_list in TECH_SKILLS.items():
        found = []
        for skill in skill_list:
            # Use word boundary matching
            pattern = re.compile(r'\b' + re.escape(skill) + r'\b', re.I)
            if pattern.search(text_lower):
                # Capitalize properly
                found.append(skill.title() if skill.islower() else skill)
        skills[category] = list(dict.fromkeys(found))  # deduplicate preserving order

    # Also scan skills section lines for comma/bullet separated skills
    skills_text = " ".join(lines).lower()
    tokens = re.split(r'[,|/•\n]+', skills_text)
    for token in tokens:
        token = token.strip()
        if 2 < len(token) < 30:
            for category, skill_list in TECH_SKILLS.items():
                for skill in skill_list:
                    if skill in token and skill.title() not in skills[category]:
                        skills[category].append(skill.title())

    return skills


# ── Projects parser ──────────────────────────────────────────────

def parse_projects(lines: list) -> list:
    entries = []
    current: Optional[dict] = None
    uid_c = [0]

    def uid():
        uid_c[0] += 1
        return f"proj_{uid_c[0]}"

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        # New project: short line without bullet prefix, likely a title
        is_bullet = bool(re.match(r'^[•\-–—▪]', stripped))
        clean = re.sub(r'^[•\-–—▪]\s*', '', stripped)

        if not is_bullet and len(stripped) < 80 and len(stripped) > 3:
            if current:
                entries.append(current)
            current = {
                "id": uid(), "name": clean, "description": "",
                "tech": [], "link": "", "bullets": [],
            }
            # Extract tech from name line
            tech_in_line = re.findall(
                r'\b(React|Spring Boot|Python|Java|Node\.js|MongoDB|PostgreSQL|MySQL|'
                r'Docker|AWS|TensorFlow|PyTorch|FastAPI|Django|Next\.js|Angular)\b', stripped
            )
            current["tech"] = list(dict.fromkeys(tech_in_line))

        elif current:
            if clean:
                # Tech stack line
                if re.search(r'tech|stack|tools?|built with|using|framework', clean, re.I):
                    techs = re.split(r'[,|/]+', clean)
                    for t in techs:
                        t = t.strip()
                        if 1 < len(t) < 25 and t not in current["tech"]:
                            current["tech"].append(t)
                elif not current["description"]:
                    current["description"] = clean
                else:
                    current["bullets"].append(clean)

    if current:
        entries.append(current)

    return entries[:6]


# ── Certifications parser ────────────────────────────────────────

def parse_certifications(lines: list) -> list:
    entries = []
    uid_c = [0]

    def uid():
        uid_c[0] += 1
        return f"cert_{uid_c[0]}"

    for line in lines:
        stripped = re.sub(r'^[•\-–—▪]\s*', '', line.strip())
        if not stripped:
            continue

        years = YEAR_RE.findall(stripped)
        date = years[0] if years else ""

        # Common issuers
        issuer = ""
        for iss in ["AWS","Google","Microsoft","Meta","Coursera","Udemy","NPTEL","HackerRank",
                    "LinkedIn","Oracle","Cisco","IBM","CompTIA","Salesforce"]:
            if iss.lower() in stripped.lower():
                issuer = iss
                break

        name = YEAR_RE.sub("", stripped).strip(" –-,")
        if len(name) > 3:
            entries.append({"id": uid(), "name": name, "issuer": issuer, "date": date, "link": ""})

    return entries[:10]


# ── Main entry point ─────────────────────────────────────────────

def parse_resume_file(file_bytes: bytes, filename: str) -> dict:
    ext = filename.lower().rsplit(".", 1)[-1]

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
