# Resume Parsing, Extraction & Auto-Fill — Research & Development Plan
> **Level**: Production-grade, research-informed  
> **Goal**: Best-in-class resume understanding pipeline — more accurate than any free competitor  
> **Benchmark targets**: Rchilli, Sovren (HireAbility), Affinda — the three commercial parsing leaders

---

## 1. Problem Statement

Resume parsing is a fundamentally hard NLP problem. Resumes have:
- **No universal schema** — every person invents their own layout
- **Multi-modal content** — text, columns, tables, graphics, icons
- **Domain vocabulary** — "Golang", "LLM fine-tuning", "K8s" require domain knowledge
- **Ambiguous boundaries** — "May 2023" is a date AND a month name
- **Language drift** — new tech stacks (e.g., "RAG pipelines") appear faster than any static dictionary

Current state of our parser: regex + optional spaCy NER + Gemini Vision fallback.  
Target state: a **4-stage intelligent pipeline** with structured validation and confidence scoring.

---

## 2. Pipeline Architecture

```
INPUT (PDF / DOCX / TXT / Image)
        │
        ▼
┌─────────────────────────────┐
│  STAGE 1: Extraction        │  Raw text + layout metadata
│  (format-aware readers)     │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  STAGE 2: Segmentation      │  Section boundary detection
│  (semantic chunking)        │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  STAGE 3: Entity Extraction │  NER + regex + LLM
│  (field-level parsing)      │
└────────────┬────────────────┘
             │
             ▼
┌─────────────────────────────┐
│  STAGE 4: Validation &      │  Schema enforcement,
│  Confidence Scoring         │  gap detection, normalization
└─────────────────────────────┘
        │
        ▼
  Structured ResumeData JSON
```

---

## 3. Stage 1 — Text Extraction (Format-Aware)

### 3.1 PDF Extraction

**Problem**: PDFs can be text-based, image-based (scanned), or hybrid.  
Two fundamentally different paths are required.

#### Text-based PDF
```python
# Primary: PyMuPDF (fitz) — fastest, preserves bounding boxes
import fitz

def extract_with_layout(pdf_bytes: bytes) -> list[dict]:
    """Returns list of {text, x0, y0, x1, y1, page, font_size, font_name, is_bold}"""
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    blocks = []
    for page_num, page in enumerate(doc):
        for block in page.get_text("rawdict")["blocks"]:
            if block["type"] == 0:  # text block
                for line in block["lines"]:
                    for span in line["spans"]:
                        blocks.append({
                            "text": span["text"].strip(),
                            "x0": span["bbox"][0],
                            "y0": span["bbox"][1],
                            "x1": span["bbox"][2],
                            "y1": span["bbox"][3],
                            "page": page_num,
                            "font_size": round(span["size"], 1),
                            "font_name": span["font"],
                            "is_bold": "Bold" in span["font"] or span["flags"] & 16,
                        })
    return blocks
```

**Why bounding boxes matter**: Section headings are visually distinct (larger font, bold, all-caps). Without layout metadata, you're doing blind regex matching. With it, you can detect "this text at 14px bold is a section header" with near-perfect accuracy.

#### Multi-column detection
```python
def detect_columns(blocks: list[dict]) -> list[list[dict]]:
    """Separate text blocks into columns based on x-coordinate clustering."""
    if not blocks:
        return [blocks]
    
    x_centers = [(b["x0"] + b["x1"]) / 2 for b in blocks]
    
    # Simple gap detection: if median x-center gap > page_width * 0.3,
    # it's a two-column layout
    page_width = max(b["x1"] for b in blocks)
    
    # KMeans with k=1 vs k=2 — pick k based on within-cluster variance reduction
    from sklearn.cluster import KMeans
    import numpy as np
    
    X = np.array(x_centers).reshape(-1, 1)
    
    k1_inertia = KMeans(n_clusters=1).fit(X).inertia_
    k2 = KMeans(n_clusters=2).fit(X)
    k2_inertia = k2.inertia_
    
    # If two-column explains > 40% more variance, split
    if k1_inertia > 0 and (k1_inertia - k2_inertia) / k1_inertia > 0.4:
        labels = k2.labels_
        col0 = [b for b, l in zip(blocks, labels) if l == 0]
        col1 = [b for b, l in zip(blocks, labels) if l == 1]
        # Sort each column top-to-bottom
        return [
            sorted(col0, key=lambda b: (b["page"], b["y0"])),
            sorted(col1, key=lambda b: (b["page"], b["y0"])),
        ]
    
    return [sorted(blocks, key=lambda b: (b["page"], b["y0"]))]
```

#### Image-based PDF (scanned)
```python
# Detection: if extracted text length < 100 chars for a multi-page PDF → scanned
def is_scanned_pdf(text: str, page_count: int) -> bool:
    return len(text.strip()) < 100 * page_count

# OCR path: Tesseract (free) → Google Vision API (paid, higher accuracy)
import pytesseract
from PIL import Image

def ocr_pdf_page(page) -> str:
    pix = page.get_pixmap(dpi=300)  # High DPI for accuracy
    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
    return pytesseract.image_to_string(img, config="--oem 3 --psm 6")
```

### 3.2 DOCX Extraction
```python
from docx import Document
from docx.shared import Pt

def extract_from_docx(docx_bytes: bytes) -> list[dict]:
    doc = Document(io.BytesIO(docx_bytes))
    blocks = []
    for para in doc.paragraphs:
        if not para.text.strip():
            continue
        # Detect heading style
        is_heading = para.style.name.startswith("Heading")
        font_size = max(
            (run.font.size.pt if run.font.size else 11)
            for run in para.runs
        ) if para.runs else 11
        is_bold = any(run.bold for run in para.runs)
        blocks.append({
            "text": para.text.strip(),
            "is_bold": is_bold or is_heading,
            "font_size": font_size,
            "is_heading": is_heading,
            "style": para.style.name,
        })
    return blocks
```

---

## 4. Stage 2 — Section Segmentation

This is the highest-impact stage. Getting section boundaries right determines everything downstream.

### 4.1 Section Heading Detection

A text block is a section heading if it meets ≥ 2 of these criteria:

| Signal | Weight | Example |
|--------|--------|---------|
| Font size > body avg + 2pt | High | 14px vs 11px body |
| Is bold | High | `**EXPERIENCE**` |
| ALL CAPS | Medium | `WORK EXPERIENCE` |
| Matches known section keywords | High | "Experience", "Education" |
| Line is short (< 5 words) | Medium | "Skills" alone on a line |
| Followed by blank line | Low | Standard resume layout |
| Has bottom border or underline | Medium | Common template pattern |

```python
SECTION_KEYWORDS = {
    "experience":     ["experience", "work experience", "employment", "work history", 
                       "professional experience", "career history", "positions held"],
    "education":      ["education", "academic background", "qualifications", 
                       "academic qualifications", "degrees", "schooling"],
    "skills":         ["skills", "technical skills", "core competencies", "expertise",
                       "technologies", "stack", "proficiencies", "tools"],
    "projects":       ["projects", "personal projects", "portfolio", "key projects",
                       "academic projects", "open source"],
    "summary":        ["summary", "profile", "objective", "about me", "overview",
                       "professional summary", "career objective", "executive summary"],
    "certifications": ["certifications", "certificates", "credentials", "licenses",
                       "accreditations", "courses"],
    "achievements":   ["achievements", "awards", "honors", "recognition", "accomplishments"],
    "publications":   ["publications", "papers", "research", "patents"],
    "languages":      ["languages", "language proficiency"],
    "interests":      ["interests", "hobbies", "activities"],
    "references":     ["references", "referees"],
}

def classify_heading(text: str, font_size: float, body_font_size: float, 
                     is_bold: bool) -> tuple[str | None, float]:
    """
    Returns (section_type, confidence) or (None, 0.0) if not a heading.
    """
    normalized = text.lower().strip().rstrip(":")
    
    # Check keyword match
    matched_section = None
    for section, keywords in SECTION_KEYWORDS.items():
        if any(normalized == kw or normalized.startswith(kw) for kw in keywords):
            matched_section = section
            break
    
    # Calculate confidence score
    score = 0.0
    if matched_section:
        score += 0.5
    if is_bold:
        score += 0.2
    if font_size > body_font_size + 1:
        score += 0.15
    if text.upper() == text and len(text) > 2:
        score += 0.1
    if len(text.split()) <= 4:
        score += 0.05
    
    return (matched_section, score) if score >= 0.5 else (None, 0.0)
```

### 4.2 Unknown Section Handling

When a section heading is detected but doesn't match any known keyword:
```python
# Use Gemini to classify unknown section headings
async def classify_unknown_section(heading: str, following_text: str) -> str:
    prompt = f"""
    This is a section heading from a resume: "{heading}"
    The content that follows starts with: "{following_text[:200]}"
    
    Classify this into one of: experience, education, skills, projects, 
    certifications, achievements, summary, custom.
    
    Return only the category name.
    """
    # Fast single-token response, very low cost
    return await call_gemini_flash(prompt)
```

---

## 5. Stage 3 — Field-Level Entity Extraction

### 5.1 Personal Information

Personal info is always at the top of the resume, typically within the first 10% of content.

```python
import re

# Patterns ranked by specificity (most specific first)
EMAIL_RE    = re.compile(r'\b[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Z|a-z]{2,}\b')
PHONE_RE    = re.compile(
    r'(?:\+?\d{1,3}[\s\-.]?)?\(?\d{3}\)?[\s\-.]?\d{3}[\s\-.]?\d{4}'
)
LINKEDIN_RE = re.compile(r'(?:linkedin\.com/in/|linkedin\.com/pub/)([A-Za-z0-9\-]+)')
GITHUB_RE   = re.compile(r'(?:github\.com/)([A-Za-z0-9\-]+)')
URL_RE      = re.compile(r'https?://[^\s]+')

def extract_personal(header_text: str) -> dict:
    lines = [l.strip() for l in header_text.split('\n') if l.strip()]
    
    result = {
        "name": "",
        "email": "",
        "phone": "",
        "location": "",
        "linkedin": "",
        "github": "",
        "portfolio": "",
    }
    
    # Name: first non-empty line that isn't a URL/email/phone
    for line in lines[:3]:
        if not EMAIL_RE.search(line) and not PHONE_RE.search(line) and not URL_RE.search(line):
            if len(line.split()) >= 2:  # At least two words (first + last name)
                result["name"] = line
                break
    
    full_text = '\n'.join(lines)
    
    email_match = EMAIL_RE.search(full_text)
    if email_match:
        result["email"] = email_match.group()
    
    phone_match = PHONE_RE.search(full_text)
    if phone_match:
        result["phone"] = phone_match.group()
    
    linkedin_match = LINKEDIN_RE.search(full_text)
    if linkedin_match:
        result["linkedin"] = f"linkedin.com/in/{linkedin_match.group(1)}"
    
    github_match = GITHUB_RE.search(full_text)
    if github_match:
        result["github"] = f"github.com/{github_match.group(1)}"
    
    return result
```

### 5.2 Date Normalization

Dates are the most inconsistent field in resumes. Handle every format:

```python
from datetime import datetime
import re

DATE_PATTERNS = [
    # "Jan 2023", "January 2023"
    (r'\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|'
     r'Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)'
     r'\s+(\d{4})\b', "%b %Y"),
    # "2023-01", "01/2023", "1/2023"  
    (r'\b(\d{1,2})[/\-](\d{4})\b', None),  # Custom handling
    # "2023" alone
    (r'\b(20\d{2}|19\d{2})\b', "%Y"),
]

CURRENT_INDICATORS = {"present", "current", "now", "ongoing", "till date", "to date"}

def normalize_date(raw: str) -> str:
    """Normalize any date string to 'Mon YYYY' format."""
    cleaned = raw.strip().lower()
    
    if cleaned in CURRENT_INDICATORS:
        return "Present"
    
    MONTHS = ["Jan","Feb","Mar","Apr","May","Jun",
              "Jul","Aug","Sep","Oct","Nov","Dec"]
    
    # Handle "MM/YYYY" or "M/YYYY"
    m = re.match(r'^(\d{1,2})[/\-](\d{4})$', cleaned)
    if m:
        month_idx = int(m.group(1)) - 1
        if 0 <= month_idx < 12:
            return f"{MONTHS[month_idx]} {m.group(2)}"
    
    # Handle "YYYY-MM"
    m = re.match(r'^(\d{4})-(\d{2})$', cleaned)
    if m:
        month_idx = int(m.group(2)) - 1
        if 0 <= month_idx < 12:
            return f"{MONTHS[month_idx]} {m.group(1)}"
    
    return raw.strip()  # Return as-is if unrecognized

def extract_date_range(text: str) -> tuple[str, str, bool]:
    """
    Returns (start_date, end_date, is_current).
    Example: "Jan 2020 – Present" → ("Jan 2020", "Present", True)
    """
    # Split on separators: –, -, to, —, until
    parts = re.split(r'\s*(?:–|—|-|to|until)\s*', text, maxsplit=1, flags=re.I)
    
    start = normalize_date(parts[0]) if parts else ""
    end   = normalize_date(parts[1]) if len(parts) > 1 else ""
    is_current = end.lower() in CURRENT_INDICATORS or end == "Present"
    
    return start, end if not is_current else "Present", is_current
```

### 5.3 Skills Extraction

Skills are the most valuable section for ATS matching. Use a 3-tier approach:

```python
# Tier 1: Exact match against curated tech dictionary (0ms, highest precision)
# Tier 2: Fuzzy match for near-misses ("Reacts" → "React", "Node JS" → "Node.js")  
# Tier 3: Gemini extraction for skills not in dictionary

TECH_SKILLS_DB = {
    # Languages
    "python", "javascript", "typescript", "java", "c++", "c#", "go", "golang",
    "rust", "ruby", "php", "swift", "kotlin", "scala", "r", "matlab",
    # Frameworks
    "react", "next.js", "vue.js", "angular", "express.js", "django", "fastapi",
    "flask", "spring boot", "nestjs", "laravel", "rails", "gin", "fiber",
    # Data/ML
    "tensorflow", "pytorch", "scikit-learn", "pandas", "numpy", "spark",
    "hadoop", "kafka", "airflow", "mlflow", "langchain", "hugging face",
    # Cloud/DevOps
    "aws", "gcp", "azure", "docker", "kubernetes", "terraform", "ansible",
    "jenkins", "github actions", "circleci", "prometheus", "grafana",
    # Databases
    "postgresql", "mysql", "mongodb", "redis", "elasticsearch", "cassandra",
    "dynamodb", "sqlite", "neo4j", "snowflake", "bigquery",
}

# Normalization map for common variants
SKILL_ALIASES = {
    "node js": "Node.js", "node.js": "Node.js", "nodejs": "Node.js",
    "react js": "React", "reactjs": "React",
    "vue": "Vue.js", "vuejs": "Vue.js",
    "postgres": "PostgreSQL", "psql": "PostgreSQL",
    "k8s": "Kubernetes",
    "tf": "TensorFlow",
    "js": "JavaScript", "ts": "TypeScript",
    "py": "Python",
    "mongo": "MongoDB",
    "ml": "Machine Learning", "dl": "Deep Learning",
    "llm": "LLM", "llms": "LLM",
    "genai": "Generative AI",
    "rag": "RAG",
    "ci/cd": "CI/CD", "cicd": "CI/CD",
}

def extract_skills(section_text: str) -> dict[str, list[str]]:
    """
    Returns skills categorized into {languages, frameworks, tools, databases, cloud}.
    """
    # Tokenize: split on commas, pipes, bullets, newlines, semicolons
    raw_tokens = re.split(r'[,|•·\n;/]', section_text)
    tokens = [t.strip().lower() for t in raw_tokens if 2 < len(t.strip()) < 40]
    
    # Normalize aliases
    normalized = []
    for token in tokens:
        if token in SKILL_ALIASES:
            normalized.append(SKILL_ALIASES[token])
        elif token in TECH_SKILLS_DB:
            normalized.append(token.title())
        else:
            # Fuzzy match
            from difflib import get_close_matches
            close = get_close_matches(token, TECH_SKILLS_DB, n=1, cutoff=0.85)
            if close:
                normalized.append(SKILL_ALIASES.get(close[0], close[0].title()))
    
    return categorize_skills(list(set(normalized)))
```

### 5.4 Experience Entry Extraction

```python
def extract_experience_entries(section_text: str, blocks: list[dict]) -> list[dict]:
    """
    Each entry pattern:
    JOB TITLE (bold/larger)
    COMPANY  |  LOCATION  |  DATE RANGE
    • bullet 1
    • bullet 2
    """
    entries = []
    
    # Split section into individual job entries using visual signals
    # A new entry starts when we see a bold line that doesn't look like a bullet
    current_entry = None
    
    for block in blocks:
        text = block["text"].strip()
        if not text:
            continue
        
        # Detect job title: bold, non-bullet, not a date
        is_potential_title = (
            block.get("is_bold")
            and not text.startswith(("•", "-", "–", "*", "◦"))
            and not re.match(r'^\d', text)
            and len(text.split()) <= 8  # Titles are short
        )
        
        if is_potential_title and current_entry:
            entries.append(current_entry)
            current_entry = None
        
        if is_potential_title and not current_entry:
            current_entry = {
                "title": text,
                "company": "",
                "location": "",
                "startDate": "",
                "endDate": "",
                "current": False,
                "bullets": [],
            }
            continue
        
        if current_entry is None:
            continue
        
        # Try to extract company/location/date from the next line after title
        if not current_entry["company"]:
            # Pattern: "Company Name  |  City, Country  |  Jan 2020 – Dec 2022"
            parts = re.split(r'\s*[|,·]\s*', text)
            date_parts = [p for p in parts if re.search(r'\d{4}', p)]
            non_date_parts = [p for p in parts if p not in date_parts]
            
            if date_parts:
                start, end, current = extract_date_range(date_parts[0])
                current_entry["startDate"] = start
                current_entry["endDate"] = end
                current_entry["current"] = current
            
            if non_date_parts:
                current_entry["company"] = non_date_parts[0].strip()
            if len(non_date_parts) > 1:
                current_entry["location"] = non_date_parts[1].strip()
            continue
        
        # Bullet points
        if text.startswith(("•", "-", "–", "*", "◦", "▪")):
            bullet = re.sub(r'^[•\-–*◦▪]\s*', '', text).strip()
            if bullet:
                current_entry["bullets"].append(bullet)
        elif current_entry["bullets"] and not block.get("is_bold"):
            # Continuation of previous bullet (wrapped line)
            current_entry["bullets"][-1] += " " + text
    
    if current_entry:
        entries.append(current_entry)
    
    return entries
```

---

## 6. Stage 4 — Validation, Scoring & Gap Detection

### 6.1 Confidence Scoring per Field

```python
from dataclasses import dataclass
from typing import Any

@dataclass
class ParsedField:
    value: Any
    confidence: float  # 0.0 – 1.0
    source: str        # "regex", "nlp", "llm", "gemini-vision"
    needs_review: bool = False

def score_parsed_resume(result: dict) -> dict[str, ParsedField]:
    scores = {}
    
    # Name: high confidence if 2-3 words, all capitalized
    name = result.get("personal", {}).get("name", "")
    name_conf = 0.9 if re.match(r'^[A-Z][a-z]+ [A-Z][a-z]+', name) else 0.5
    scores["name"] = ParsedField(name, name_conf, "regex", name_conf < 0.7)
    
    # Email: near-perfect if valid format
    email = result.get("personal", {}).get("email", "")
    email_conf = 0.98 if EMAIL_RE.match(email) else 0.0
    scores["email"] = ParsedField(email, email_conf, "regex", email_conf < 0.8)
    
    # Experience: confidence based on how many fields were extracted
    for i, exp in enumerate(result.get("experience", [])):
        has_title = bool(exp.get("title"))
        has_company = bool(exp.get("company"))
        has_dates = bool(exp.get("startDate"))
        has_bullets = len(exp.get("bullets", [])) > 0
        
        exp_conf = (has_title * 0.3 + has_company * 0.3 + 
                    has_dates * 0.2 + has_bullets * 0.2)
        scores[f"experience[{i}]"] = ParsedField(exp, exp_conf, "combined", exp_conf < 0.8)
    
    return scores
```

### 6.2 LLM Rescue Pass

When regex/NLP confidence is below threshold, use Gemini to re-extract:

```python
LLM_RESCUE_THRESHOLD = 0.65

async def llm_rescue_extraction(raw_text: str, low_confidence_fields: list[str]) -> dict:
    """
    Send low-confidence sections to Gemini for structured extraction.
    Returns only the fields that needed rescue.
    """
    if not low_confidence_fields:
        return {}
    
    field_spec = "\n".join(f"- {f}" for f in low_confidence_fields)
    
    prompt = f"""
    Extract the following fields from this resume text. 
    Return ONLY valid JSON matching the specified fields.
    
    Fields needed: 
    {field_spec}
    
    Resume text:
    ---
    {raw_text[:3000]}
    ---
    
    Return JSON only. No explanation. No markdown. No code blocks.
    """
    
    response = await call_gemini_flash(prompt, temperature=0.1)
    
    try:
        return json.loads(response)
    except json.JSONDecodeError:
        # Strip markdown code blocks if present
        cleaned = re.sub(r'```(?:json)?\s*(.*?)\s*```', r'\1', response, flags=re.S)
        return json.loads(cleaned)
```

---

## 7. Frontend Auto-Fill UX

### 7.1 Progressive Disclosure Pattern

Do NOT dump everything at once. Users should feel the resume "populating":

```
Step 1: Show name + contact → 300ms
Step 2: Animate summary in → 500ms  
Step 3: Flash experience entries one by one → 150ms each
Step 4: Skills populate as tags → stagger 50ms per tag
Step 5: Education, certifications → 300ms
```

```typescript
// frontend: auto-fill with staged animation
async function autoFillFromParsed(data: ResumeData) {
  // Stage 1: Personal (instant)
  setPersonal(data.personal);
  await delay(300);
  
  // Stage 2: Summary
  setSummary(data.summary);
  await delay(200);
  
  // Stage 3: Experience (staggered)
  for (const exp of data.experience) {
    addExperienceEntry(exp);
    await delay(120);
  }
  
  // Stage 4: Skills (all at once, they're small)
  setSkills(data.skills);
  await delay(150);
  
  // Stage 5: Everything else
  setEducation(data.education);
  setCertifications(data.certifications);
  setProjects(data.projects);
}
```

### 7.2 Confidence Indicators in UI

When auto-filled fields have low confidence, show a visual cue:

```tsx
// Yellow border + "Review suggested" tooltip on low-confidence fields
<input
  className={`input-base ${field.needsReview ? 'border-amber-400 ring-amber-400/20' : ''}`}
  value={field.value}
/>
{field.needsReview && (
  <span className="text-[10px] text-amber-600 flex items-center gap-0.5 mt-0.5">
    <AlertTriangle className="w-3 h-3" /> Auto-filled — please verify
  </span>
)}
```

---

## 8. Performance Targets

| Metric | Current | Target |
|--------|---------|--------|
| Text PDF parse time | ~800ms | < 300ms |
| Scanned PDF (OCR) | N/A | < 3s |
| Field accuracy (name/email/phone) | ~85% | > 98% |
| Section detection accuracy | ~75% | > 93% |
| Experience entry accuracy | ~65% | > 90% |
| Skills extraction recall | ~70% | > 95% |
| LLM rescue rate (% of fields needing it) | N/A | < 10% |
| End-to-end parse time | ~1.2s | < 600ms |

---

## 9. Implementation Roadmap

### Phase 1 — High-Impact Quick Wins (Week 1–2)
- [ ] Add bounding box extraction to existing fitz pipeline
- [ ] Implement font-size-based heading detection
- [ ] Build `normalize_date()` and integrate into experience extractor
- [ ] Add `SKILL_ALIASES` normalization to skills extractor
- [ ] Add confidence scoring + `needsReview` flag to API response
- [ ] Progressive auto-fill animation in frontend

### Phase 2 — NLP Upgrade (Week 3–4)
- [ ] Integrate spaCy `en_core_web_lg` model (larger than `sm`, better NER)
- [ ] Train custom NER model on 500 resume samples (use Prodigy or Doccano)
- [ ] Two-column layout detection using KMeans
- [ ] Multi-format date normalization
- [ ] Fuzzy skill matching with `difflib` + alias map

### Phase 3 — LLM Integration (Week 5–6)
- [ ] Gemini rescue pass for low-confidence fields
- [ ] Unknown section classification
- [ ] OCR path for scanned PDFs
- [ ] Confidence UI indicators in frontend

### Phase 4 — Production Hardening (Week 7–8)
- [ ] Benchmark against 200 diverse real resumes
- [ ] Edge case collection: decorative icons, tables, graphics
- [ ] A/B test regex vs LLM for field extraction accuracy
- [ ] Parse time optimization: async pipeline stages
- [ ] Caching: skip re-parse if file hash unchanged

---

## 10. Research References

1. **Celik et al. (2013)** — "Ontology-based Resume Parser" — TF-IDF section classification
2. **Lim et al. (2020)** — "Neural Resume Parsing" — BiLSTM-CRF for NER on resumes
3. **RChilli Whitepaper (2022)** — "Resume Parsing Accuracy Benchmark" — field-level F1 scores
4. **Mishra & Jain (2019)** — "Automated Parsing of Resumes" — regex + ML hybrid
5. **spaCy EntityRuler docs** — Rule-based + ML NER combination pattern
6. **Google Cloud Vision API** — Best-in-class OCR for scanned documents
7. **Tesseract 4.0 LSTM** — Open-source OCR baseline

---

*Last updated: April 2026 | Owner: Engineering*
