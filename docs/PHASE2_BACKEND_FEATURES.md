# Phase 2 — Backend Development Plan
> **Goal:** Extend the FastAPI backend with cloud save, auth, AI parsing, JD matching, DOCX export, and caching — all on free-tier infrastructure (Supabase + Render + Upstash). Build on top of Phase 1 frontend.

---

## Table of Contents
1. [Free Infrastructure Setup](#1-free-infrastructure-setup)
2. [Fix & Harden Existing Backend](#2-fix--harden-existing-backend)
3. [User Auth (Supabase — Free)](#3-user-auth-supabase--free)
4. [Resume Cloud Storage & Sync](#4-resume-cloud-storage--sync)
5. [Resume Versioning](#5-resume-versioning)
6. [AI-Powered Resume Parser](#6-ai-powered-resume-parser)
7. [JD Matching API](#7-jd-matching-api)
8. [DOCX Export](#8-docx-export)
9. [Bullet Point Enhancement API](#9-bullet-point-enhancement-api)
10. [Rate Limiting (Upstash Redis)](#10-rate-limiting-upstash-redis)
11. [PDF Caching (Supabase Storage)](#11-pdf-caching-supabase-storage)
12. [Email Delivery (Resend — Free)](#12-email-delivery-resend--free)
13. [CI/CD (GitHub Actions — Free)](#13-cicd-github-actions--free)
14. [Security Hardening](#14-security-hardening)
15. [Implementation File-by-File Checklist](#15-implementation-file-by-file-checklist)

---

## 1. Free Infrastructure Setup

### Services to Register (All Free)

| Service | Purpose | Sign Up At | Free Limit |
|---|---|---|---|
| **Render.com** | Host FastAPI backend | render.com | 750 hrs/mo, auto-sleep |
| **Supabase** | PostgreSQL DB + Auth + Storage | supabase.com | 500 MB DB, 1 GB storage |
| **Upstash** | Redis rate limiting + caching | upstash.com | 10,000 commands/day |
| **Resend** | Email sending | resend.com | 100 emails/day |
| **UptimeRobot** | Prevent Render cold starts | uptimerobot.com | Ping every 5 min, free |

### Environment Variables

```bash
# backend/.env (never commit — add to Render dashboard)

# Supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJ...   # service role key (server-only, never expose to frontend)
SUPABASE_ANON_KEY=eyJ...      # used only for auth token verification

# Upstash Redis
UPSTASH_REDIS_URL=https://xxx.upstash.io
UPSTASH_REDIS_TOKEN=AXxx...

# Resend email
RESEND_API_KEY=re_xxxx

# Existing
LATEX_API_URL=https://latex.ytotech.com/builds/simple
FRONTEND_URL=https://your-site.netlify.app
```

### Render.com Deployment

`backend/render.yaml`:
```yaml
services:
  - type: web
    name: resumebuilder-api
    runtime: python
    buildCommand: pip install -r requirements.txt
    startCommand: uvicorn main:app --host 0.0.0.0 --port $PORT
    envVars:
      - key: PYTHON_VERSION
        value: 3.11.0
    healthCheckPath: /health
    autoDeploy: true
```

---

## 2. Fix & Harden Existing Backend

These fixes must happen **before** adding new features — they're foundational.

### 2.1 Add `/health` Endpoint
```python
# backend/main.py
@app.get("/health")
async def health_check():
    return {"status": "ok", "version": "2.0.0"}
```
Used by Render health checks and UptimeRobot pings.

### 2.2 Fix LaTeX Service — Async + Retry
```python
# backend/services/latex_service.py — current version is sync, blocks the event loop

import asyncio
import httpx

MAX_RETRIES = 3
BACKOFF_BASE = 2  # seconds

async def compile_latex_to_pdf(latex_source: str) -> bytes:
    last_error = None
    for attempt in range(MAX_RETRIES):
        try:
            async with httpx.AsyncClient(timeout=45.0) as client:
                response = await client.post(
                    settings.LATEX_API_URL,
                    json={"resources": [{"main": True, "content": latex_source}]},
                    headers={"Content-Type": "application/json"},
                )
                if response.status_code == 200:
                    return response.content
                raise ValueError(f"LaTeX API returned {response.status_code}: {response.text}")
        except Exception as e:
            last_error = e
            if attempt < MAX_RETRIES - 1:
                await asyncio.sleep(BACKOFF_BASE ** attempt)

    # Final fallback: try local pdflatex
    return await compile_with_local_pdflatex(latex_source)
```

### 2.3 Better LaTeX Error Messages
```python
# Parse the LaTeX compile log and return human-readable errors
def parse_latex_errors(log: str) -> str:
    patterns = [
        (r"! Missing \$ inserted", "Math symbol without $ — check for special characters like & or _"),
        (r"! Undefined control sequence", "Unknown LaTeX command — likely a special character in your text"),
        (r"! File .* not found", "Missing font or package — contact support"),
    ]
    for pattern, message in patterns:
        if re.search(pattern, log):
            return message
    return "Compilation failed — check for special characters in your resume"
```

### 2.4 GZip Middleware
```python
# backend/main.py
from fastapi.middleware.gzip import GZipMiddleware
app.add_middleware(GZipMiddleware, minimum_size=1000)
# Reduces JSON response size by 60-70%
```

### 2.5 CORS Hardening
```python
# backend/main.py
from fastapi.middleware.cors import CORSMiddleware

ALLOWED_ORIGINS = [
    settings.FRONTEND_URL,       # "https://your-site.netlify.app"
    "http://localhost:3000",     # dev
    "http://localhost:3001",     # dev alternate
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,  # NOT "*" in production
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
```

### 2.6 Improved Resume Parser — Multi-Column Support
```python
# backend/services/parse_service.py
# Current: extracts raw text — fails on 2-column PDF layouts
# Fix: use PyMuPDF block-level extraction to handle columns

import fitz  # PyMuPDF

def extract_text_from_pdf_smart(file_bytes: bytes) -> str:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    full_text = []

    for page in doc:
        # Get text blocks with position info
        blocks = page.get_text("blocks")  # [(x0, y0, x1, y1, text, block_no, block_type)]

        # Sort blocks: first left column (x < page_width/2), then right column
        page_width = page.rect.width
        left_blocks  = [b for b in blocks if b[0] < page_width * 0.55]
        right_blocks = [b for b in blocks if b[0] >= page_width * 0.45]

        # Sort each column top-to-bottom
        left_text  = "\n".join(b[4] for b in sorted(left_blocks,  key=lambda b: b[1]))
        right_text = "\n".join(b[4] for b in sorted(right_blocks, key=lambda b: b[1]))

        full_text.append(left_text + "\n" + right_text)

    return "\n".join(full_text)
```

---

## 3. User Auth (Supabase — Free)

### Setup
```bash
pip install supabase
```

### `backend/services/auth_service.py`
```python
from supabase import create_client, Client
from fastapi import HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

supabase: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_KEY)
bearer_scheme = HTTPBearer(auto_error=False)

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme)
) -> dict | None:
    """Returns user dict if valid token, None if no token (guest mode)."""
    if not credentials:
        return None  # Guest mode — still allowed
    try:
        response = supabase.auth.get_user(credentials.credentials)
        return {"id": response.user.id, "email": response.user.email}
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

async def require_user(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme)
) -> dict:
    """Raises 401 if no valid token — for protected routes."""
    user = await get_current_user(credentials)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required")
    return user
```

### Usage Pattern
```python
# Optional auth (guests can still use the API, but can't save)
@router.post("/generate-pdf")
async def generate_pdf(request: GenerateRequest, user: dict | None = Depends(get_current_user)):
    # Works for guests too
    ...

# Required auth (must be logged in)
@router.post("/resumes")
async def save_resume(data: ResumeData, user: dict = Depends(require_user)):
    # Only logged-in users
    ...
```

---

## 4. Resume Cloud Storage & Sync

### Database Schema
```sql
-- Run in Supabase SQL Editor

CREATE TABLE resumes (
  id           UUID    PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID    NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title        TEXT    NOT NULL DEFAULT 'My Resume',
  data         JSONB   NOT NULL DEFAULT '{}',
  template     TEXT    NOT NULL DEFAULT 'modern',
  ats_score    INT,
  target_role  TEXT,
  is_public    BOOLEAN NOT NULL DEFAULT FALSE,
  public_slug  TEXT    UNIQUE,  -- for share links: /r/{slug}
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-update updated_at on every UPDATE
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER resumes_updated_at BEFORE UPDATE ON resumes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Row Level Security: users can only see/edit their own resumes
ALTER TABLE resumes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_own_resumes_select" ON resumes FOR SELECT
  USING (auth.uid() = user_id OR is_public = TRUE);
CREATE POLICY "users_own_resumes_insert" ON resumes FOR INSERT
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users_own_resumes_update" ON resumes FOR UPDATE
  USING (auth.uid() = user_id);
CREATE POLICY "users_own_resumes_delete" ON resumes FOR DELETE
  USING (auth.uid() = user_id);
```

### `backend/routes/resumes.py`

```python
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from services.auth_service import require_user
from services.db_service import supabase_client
import uuid, re

router = APIRouter(prefix="/api/resumes", tags=["resumes"])

class SaveResumeRequest(BaseModel):
    title: str = "My Resume"
    data: dict
    template: str = "modern"
    ats_score: int | None = None
    target_role: str | None = None

@router.get("/")
async def list_resumes(user: dict = Depends(require_user)):
    result = supabase_client.table("resumes") \
        .select("id, title, template, ats_score, target_role, created_at, updated_at") \
        .eq("user_id", user["id"]) \
        .order("updated_at", desc=True) \
        .execute()
    return result.data

@router.post("/")
async def create_resume(req: SaveResumeRequest, user: dict = Depends(require_user)):
    result = supabase_client.table("resumes").insert({
        "user_id": user["id"],
        "title": req.title,
        "data": req.data,
        "template": req.template,
        "ats_score": req.ats_score,
        "target_role": req.target_role,
    }).execute()
    return result.data[0]

@router.get("/{resume_id}")
async def get_resume(resume_id: str, user: dict = Depends(require_user)):
    result = supabase_client.table("resumes") \
        .select("*").eq("id", resume_id).eq("user_id", user["id"]) \
        .maybe_single().execute()
    if not result.data:
        raise HTTPException(404, "Resume not found")
    return result.data

@router.put("/{resume_id}")
async def update_resume(resume_id: str, req: SaveResumeRequest, user: dict = Depends(require_user)):
    result = supabase_client.table("resumes") \
        .update({"data": req.data, "template": req.template,
                 "ats_score": req.ats_score, "title": req.title}) \
        .eq("id", resume_id).eq("user_id", user["id"]) \
        .execute()
    if not result.data:
        raise HTTPException(404, "Resume not found")
    # Save a version snapshot (see section 5)
    await save_version_snapshot(resume_id, req.data, req.ats_score)
    return result.data[0]

@router.delete("/{resume_id}")
async def delete_resume(resume_id: str, user: dict = Depends(require_user)):
    supabase_client.table("resumes") \
        .delete().eq("id", resume_id).eq("user_id", user["id"]) \
        .execute()
    return {"deleted": True}

@router.post("/{resume_id}/make-public")
async def make_public(resume_id: str, user: dict = Depends(require_user)):
    slug = re.sub(r"[^a-z0-9]", "", uuid.uuid4().hex[:10])
    result = supabase_client.table("resumes") \
        .update({"is_public": True, "public_slug": slug}) \
        .eq("id", resume_id).eq("user_id", user["id"]) \
        .execute()
    return {"public_url": f"/r/{slug}"}

@router.get("/public/{slug}")
async def get_public_resume(slug: str):
    # No auth required — anyone with the link can view
    result = supabase_client.table("resumes") \
        .select("data, template, title") \
        .eq("public_slug", slug).eq("is_public", True) \
        .maybe_single().execute()
    if not result.data:
        raise HTTPException(404, "Resume not found or not public")
    return result.data
```

---

## 5. Resume Versioning

### Database Schema
```sql
CREATE TABLE resume_versions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resume_id    UUID NOT NULL REFERENCES resumes(id) ON DELETE CASCADE,
  data         JSONB NOT NULL,
  ats_score    INT,
  label        TEXT,  -- "Auto-save", "Before update", user-provided
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keep only last 20 versions per resume (older pruned by cron)
CREATE INDEX idx_resume_versions_resume_id ON resume_versions(resume_id, created_at DESC);
```

### `backend/services/version_service.py`
```python
async def save_version_snapshot(resume_id: str, data: dict, ats_score: int | None):
    # Insert new version
    supabase_client.table("resume_versions").insert({
        "resume_id": resume_id,
        "data": data,
        "ats_score": ats_score,
        "label": "Auto-save",
    }).execute()

    # Prune: keep only 20 most recent versions
    old_versions = supabase_client.table("resume_versions") \
        .select("id").eq("resume_id", resume_id) \
        .order("created_at", desc=True).range(20, 1000) \
        .execute()

    if old_versions.data:
        ids_to_delete = [v["id"] for v in old_versions.data]
        supabase_client.table("resume_versions") \
            .delete().in_("id", ids_to_delete) \
            .execute()

@router.get("/{resume_id}/versions")
async def list_versions(resume_id: str, user: dict = Depends(require_user)):
    result = supabase_client.table("resume_versions") \
        .select("id, label, ats_score, created_at") \
        .eq("resume_id", resume_id) \
        .order("created_at", desc=True).limit(20) \
        .execute()
    return result.data

@router.post("/{resume_id}/restore/{version_id}")
async def restore_version(resume_id: str, version_id: str, user: dict = Depends(require_user)):
    version = supabase_client.table("resume_versions") \
        .select("data").eq("id", version_id).eq("resume_id", resume_id) \
        .maybe_single().execute()
    if not version.data:
        raise HTTPException(404, "Version not found")
    supabase_client.table("resumes") \
        .update({"data": version.data["data"]}) \
        .eq("id", resume_id).eq("user_id", user["id"]) \
        .execute()
    return {"restored": True}
```

---

## 6. AI-Powered Resume Parser

### Current Parser Limitations
- Regex-based section detection fails on unconventional formats
- Cannot handle 2-column layouts
- Misses skills embedded in experience bullets
- No confidence scoring

### Enhancement Plan

**Step 1 — Smarter Section Detection (No AI needed)**
```python
# backend/services/parse_service.py
# Use font size + position as section headers, not just regex on text

def detect_sections_by_font(page) -> dict[str, str]:
    """Use PyMuPDF's text dict to detect headers by font size."""
    blocks = page.get_text("dict")["blocks"]
    sections = {}
    current_section = "unknown"

    for block in blocks:
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                text = span["text"].strip()
                font_size = span["size"]
                is_bold = "Bold" in span.get("font", "")

                # Large or bold text → likely a section header
                if font_size >= 12 or is_bold:
                    normalized = text.upper()
                    if any(h in normalized for h in SECTION_HEADERS):
                        current_section = normalize_section_name(normalized)
                else:
                    sections.setdefault(current_section, []).append(text)

    return sections

SECTION_HEADERS = [
    "EXPERIENCE", "WORK EXPERIENCE", "EMPLOYMENT",
    "EDUCATION", "ACADEMIC",
    "SKILLS", "TECHNICAL SKILLS", "CORE COMPETENCIES",
    "PROJECTS", "PERSONAL PROJECTS",
    "CERTIFICATIONS", "CERTIFICATES", "AWARDS",
    "SUMMARY", "OBJECTIVE", "PROFILE",
]
```

**Step 2 — HuggingFace NER for Entity Extraction (Free)**
```python
# backend/services/ai_parse_service.py
# Model: dslim/bert-base-NER — 400MB download, cached after first run
# Runs on Render 512MB RAM — use only for names/orgs/locations, not full text

from transformers import pipeline
import functools

@functools.lru_cache(maxsize=1)
def get_ner_pipeline():
    """Load model once, cache for the lifetime of the process."""
    return pipeline("ner", model="dslim/bert-base-NER",
                    aggregation_strategy="simple", device=-1)  # CPU only

def extract_entities(text: str) -> dict:
    """Extract persons, organizations, locations from text."""
    ner = get_ner_pipeline()
    # Limit to 400 chars — NER doesn't need full text for name/company
    entities = ner(text[:400])
    return {
        "persons":       [e["word"] for e in entities if e["entity_group"] == "PER"],
        "organizations": [e["word"] for e in entities if e["entity_group"] == "ORG"],
        "locations":     [e["word"] for e in entities if e["entity_group"] == "LOC"],
    }
```

**Note:** Add `transformers` and `torch` (CPU version) to `requirements.txt`. First parse will be slow (model download), subsequent parses are fast (cached).

```txt
# requirements.txt additions
transformers==4.40.0
torch==2.2.0+cpu  # CPU-only, smaller download
```

**Step 3 — Skill Extraction from Bullets**
```python
# Extract skills mentioned in experience bullets and add to skills section
# Uses a simple keyword matching against the SKILLS_DB (same 2000+ skills list as frontend)

SKILLS_SET = load_skills_db()  # loaded from data/skills.json

def extract_skills_from_text(text: str) -> list[str]:
    found = []
    text_lower = text.lower()
    for skill in SKILLS_SET:
        # Match whole words only
        if re.search(r'\b' + re.escape(skill.lower()) + r'\b', text_lower):
            found.append(skill)
    return list(set(found))
```

---

## 7. JD Matching API

### `backend/routes/match.py`

```python
from fastapi import APIRouter
from pydantic import BaseModel
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import re

router = APIRouter(prefix="/api", tags=["match"])

class JDMatchRequest(BaseModel):
    resume_text: str
    jd_text: str

@router.post("/match-jd")
async def match_job_description(req: JDMatchRequest):
    # TF-IDF cosine similarity — no API cost, no external calls
    vectorizer = TfidfVectorizer(
        stop_words="english",
        ngram_range=(1, 2),     # bigrams like "machine learning", "team lead"
        max_features=500,
    )
    matrix = vectorizer.fit_transform([req.resume_text, req.jd_text])
    similarity = cosine_similarity(matrix[0:1], matrix[1:2])[0][0]
    match_score = round(similarity * 100, 1)

    # Find keywords in JD that are missing from resume
    jd_tokens = set(re.findall(r'\b[a-zA-Z]{3,}\b', req.jd_text.lower()))
    resume_tokens = set(re.findall(r'\b[a-zA-Z]{3,}\b', req.resume_text.lower()))
    STOPWORDS = {"and", "the", "for", "are", "with", "you", "our", "this", "that", "will", "have"}
    missing = [t for t in jd_tokens - resume_tokens if t not in STOPWORDS]

    # Sort missing by TF-IDF importance (appear more in JD = more important)
    vectorizer2 = TfidfVectorizer(stop_words="english")
    jd_matrix = vectorizer2.fit_transform([req.jd_text])
    feature_names = vectorizer2.get_feature_names_out()
    scores = dict(zip(feature_names, jd_matrix.toarray()[0]))
    important_missing = sorted(
        [t for t in missing if t in scores],
        key=lambda t: scores.get(t, 0),
        reverse=True
    )[:20]

    return {
        "match_score": match_score,
        "missing_keywords": important_missing,
        "matched_count": len(jd_tokens & resume_tokens),
        "total_jd_keywords": len(jd_tokens),
        "suggestion": (
            "Strong match! Minor adjustments needed." if match_score >= 75 else
            "Moderate match. Add missing keywords to improve." if match_score >= 50 else
            "Low match. Tailor your resume significantly for this role."
        )
    }
```

Add to `requirements.txt`:
```
scikit-learn==1.4.2
```

---

## 8. DOCX Export

### `backend/routes/export.py`

```python
from fastapi import APIRouter
from fastapi.responses import StreamingResponse
from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH
import io

router = APIRouter(prefix="/api/export", tags=["export"])

@router.post("/docx")
async def export_docx(request: GenerateRequest):
    doc = Document()

    # Set margins
    section = doc.sections[0]
    section.top_margin = Inches(0.75)
    section.bottom_margin = Inches(0.75)
    section.left_margin = Inches(0.75)
    section.right_margin = Inches(0.75)

    r = request.resume

    # ── Name ──
    name_para = doc.add_paragraph()
    name_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    name_run = name_para.add_run(r.personal.name)
    name_run.bold = True
    name_run.font.size = Pt(18)
    name_run.font.color.rgb = RGBColor(0x1e, 0x29, 0x3b)

    # ── Contact line ──
    contact_parts = filter(None, [r.personal.email, r.personal.phone,
                                   r.personal.location, r.personal.linkedin])
    contact_para = doc.add_paragraph(" · ".join(contact_parts))
    contact_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    contact_para.runs[0].font.size = Pt(9)

    # ── Summary ──
    if r.summary:
        _add_section_header(doc, "SUMMARY")
        doc.add_paragraph(r.summary)

    # ── Experience ──
    if r.experience:
        _add_section_header(doc, "EXPERIENCE")
        for exp in r.experience:
            p = doc.add_paragraph()
            p.add_run(exp.title).bold = True
            p.add_run(f" — {exp.company}")
            dates = f"{exp.startDate} – {'Present' if exp.current else exp.endDate}"
            p.add_run(f"  {dates}").font.color.rgb = RGBColor(0x64, 0x74, 0x8b)
            for bullet in exp.bullets:
                if bullet.strip():
                    doc.add_paragraph(bullet, style="List Bullet")

    # ── Education ──
    if r.education:
        _add_section_header(doc, "EDUCATION")
        for edu in r.education:
            p = doc.add_paragraph()
            p.add_run(edu.degree).bold = True
            p.add_run(f" — {edu.institution}")
            if edu.gpa:
                p.add_run(f"  GPA: {edu.gpa}")

    # ── Skills ──
    all_skills = {
        "Languages": r.skills.languages,
        "Frameworks": r.skills.frameworks,
        "Tools": r.skills.tools,
        "Databases": r.skills.databases,
        "Cloud": r.skills.cloud,
    }
    if any(v for v in all_skills.values()):
        _add_section_header(doc, "SKILLS")
        for category, skills in all_skills.items():
            if skills:
                p = doc.add_paragraph()
                p.add_run(f"{category}: ").bold = True
                p.add_run(", ".join(skills))

    # ── Projects ──
    if r.projects:
        _add_section_header(doc, "PROJECTS")
        for proj in r.projects:
            p = doc.add_paragraph()
            p.add_run(proj.name).bold = True
            if proj.tech:
                p.add_run(f"  [{', '.join(proj.tech)}]").font.color.rgb = RGBColor(0x64, 0x74, 0x8b)
            if proj.description:
                doc.add_paragraph(proj.description)
            for bullet in proj.bullets:
                if bullet.strip():
                    doc.add_paragraph(bullet, style="List Bullet")

    # ── Certifications ──
    if r.certifications:
        _add_section_header(doc, "CERTIFICATIONS")
        for cert in r.certifications:
            doc.add_paragraph(f"{cert.name} — {cert.issuer} ({cert.date})")

    # Stream response
    buffer = io.BytesIO()
    doc.save(buffer)
    buffer.seek(0)

    filename = f"resume_{r.personal.name.replace(' ', '_') or 'resume'}.docx"
    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'}
    )

def _add_section_header(doc: Document, title: str):
    p = doc.add_paragraph()
    run = p.add_run(title)
    run.bold = True
    run.font.size = Pt(11)
    run.font.color.rgb = RGBColor(0x4f, 0x46, 0xe5)  # indigo
    p.paragraph_format.space_before = Pt(12)
    # Add bottom border
    from docx.oxml.ns import qn
    from docx.oxml import OxmlElement
    pPr = p._p.get_or_add_pPr()
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), "4")
    bottom.set(qn("w:color"), "4f46e5")
    pBdr.append(bottom)
    pPr.append(pBdr)
```

---

## 9. Bullet Point Enhancement API

### `backend/routes/enhance.py`

```python
# Uses Google Gemini free API (15 RPM limit) for AI enhancement
# Falls back to local rule-based enhancement if Gemini is unavailable

import httpx
from fastapi import APIRouter

router = APIRouter(prefix="/api", tags=["enhance"])

GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent"

@router.post("/enhance-bullet")
async def enhance_bullet(request: BulletEnhanceRequest):
    prompt = f"""You are a resume expert. Improve this resume bullet point for a {request.job_title} role.
Make it more impactful: start with a strong action verb, add specific metrics if possible, remove pronouns.
Return ONLY the improved bullet, nothing else.

Original: {request.bullet}"""

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                f"{GEMINI_URL}?key={settings.GEMINI_API_KEY}",
                json={"contents": [{"parts": [{"text": prompt}]}]}
            )
            if response.status_code == 200:
                text = response.json()["candidates"][0]["content"]["parts"][0]["text"]
                return {"enhanced": text.strip(), "source": "ai"}
    except Exception:
        pass  # Fall through to local enhancement

    # Local fallback — rule-based
    enhanced = enhance_bullet_locally(request.bullet)
    return {"enhanced": enhanced, "source": "local"}


def enhance_bullet_locally(bullet: str) -> str:
    """Simple rule-based enhancement without AI."""
    bullet = bullet.strip()
    # Remove leading pronouns
    bullet = re.sub(r'^(I|We|My|Our)\s+', '', bullet, flags=re.IGNORECASE)
    # Capitalize first letter
    bullet = bullet[0].upper() + bullet[1:] if bullet else bullet
    # If no action verb, prepend "Developed"
    first_word = bullet.split()[0].lower() if bullet else ""
    if not any(first_word.startswith(v) for v in ACTION_VERBS):
        bullet = f"Developed {bullet[0].lower()}{bullet[1:]}"
    return bullet
```

---

## 10. Rate Limiting (Upstash Redis)

### `backend/middleware/rate_limit.py`

```python
from upstash_ratelimit import Ratelimit, SlidingWindow
from upstash_redis import Redis
from fastapi import Request, HTTPException
import functools

redis = Redis(url=settings.UPSTASH_REDIS_URL, token=settings.UPSTASH_REDIS_TOKEN)

# Different limits per endpoint
LIMITERS = {
    "pdf":     Ratelimit(redis=redis, limiter=SlidingWindow(10, "1 h"),  prefix="pdf"),
    "parse":   Ratelimit(redis=redis, limiter=SlidingWindow(20, "1 h"),  prefix="parse"),
    "enhance": Ratelimit(redis=redis, limiter=SlidingWindow(30, "1 h"),  prefix="enhance"),
    "match":   Ratelimit(redis=redis, limiter=SlidingWindow(50, "1 h"),  prefix="match"),
    "default": Ratelimit(redis=redis, limiter=SlidingWindow(100, "1 h"), prefix="default"),
}

async def check_rate_limit(request: Request, limit_type: str = "default"):
    # Use user_id if authenticated, else IP address
    identifier = getattr(request.state, "user_id", None) or \
                 request.headers.get("x-forwarded-for", request.client.host)

    limiter = LIMITERS.get(limit_type, LIMITERS["default"])
    result = limiter.limit(identifier)

    if not result.allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. Try again in {result.reset_after_seconds}s.",
            headers={"Retry-After": str(result.reset_after_seconds)}
        )
```

Add to `requirements.txt`:
```
upstash-ratelimit==1.0.0
upstash-redis==1.0.3
```

---

## 11. PDF Caching (Supabase Storage)

### `backend/services/cache_service.py`

```python
import hashlib, json
from supabase import Client

CACHE_BUCKET = "pdf-cache"

def get_cache_key(resume_data: dict, template: str) -> str:
    payload = json.dumps(resume_data, sort_keys=True) + template
    return hashlib.sha256(payload.encode()).hexdigest()

async def get_cached_pdf(cache_key: str, supabase: Client) -> bytes | None:
    try:
        response = supabase.storage.from_(CACHE_BUCKET).download(f"{cache_key}.pdf")
        return response
    except Exception:
        return None

async def cache_pdf(cache_key: str, pdf_bytes: bytes, supabase: Client):
    try:
        supabase.storage.from_(CACHE_BUCKET).upload(
            path=f"{cache_key}.pdf",
            file=pdf_bytes,
            file_options={"content-type": "application/pdf", "upsert": "true"}
        )
    except Exception:
        pass  # Cache failure is non-fatal

# In generate.py route:
async def generate_pdf(request: GenerateRequest):
    cache_key = get_cache_key(request.resume.dict(), request.template)

    # Try cache first
    cached = await get_cached_pdf(cache_key, supabase)
    if cached:
        return StreamingResponse(io.BytesIO(cached), media_type="application/pdf",
                                  headers={"X-Cache": "HIT"})

    # Generate and cache
    pdf_bytes = await compile_latex_to_pdf(latex_source)
    await cache_pdf(cache_key, pdf_bytes, supabase)  # fire-and-forget cache write

    return StreamingResponse(io.BytesIO(pdf_bytes), media_type="application/pdf",
                              headers={"X-Cache": "MISS"})
```

---

## 12. Email Delivery (Resend — Free)

### `backend/services/email_service.py`

```python
import resend
from pathlib import Path

resend.api_key = settings.RESEND_API_KEY

async def send_resume_email(recipient: str, recipient_name: str, pdf_bytes: bytes, resume_title: str):
    import base64
    pdf_b64 = base64.b64encode(pdf_bytes).decode()

    resend.Emails.send({
        "from":    "ResumeForge <noreply@yourdomain.com>",
        "to":      [recipient],
        "subject": f"Your Resume is Ready — {resume_title}",
        "html":    f"""
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 32px;">
              <h2 style="color: #4f46e5;">Your Resume is Ready!</h2>
              <p>Hi {recipient_name},</p>
              <p>Your resume <strong>{resume_title}</strong> is attached as a PDF.</p>
              <p>Visit <a href="{settings.FRONTEND_URL}">ResumeForge</a> to make edits anytime.</p>
              <hr />
              <p style="font-size: 12px; color: #94a3b8;">ResumeForge — Free ATS-Optimized Resume Builder</p>
            </div>
        """,
        "attachments": [{
            "filename": f"{resume_title.replace(' ', '_')}.pdf",
            "content":  pdf_b64,
        }],
    })
```

New endpoint:
```python
@router.post("/email/send")
async def email_resume(
    request: EmailRequest,
    user: dict = Depends(require_user)
):
    # Generate PDF first, then send
    pdf_bytes = await generate_pdf_bytes(request.resume, request.template)
    await send_resume_email(request.to_email, user["email"], pdf_bytes, request.title)
    return {"sent": True}
```

---

## 13. CI/CD (GitHub Actions — Free)

### `.github/workflows/backend-ci.yml`
```yaml
name: Backend CI/CD
on:
  push:
    branches: [main]
    paths: ["backend/**"]
  pull_request:
    paths: ["backend/**"]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with: { python-version: "3.11" }
      - name: Install dependencies
        run: cd backend && pip install -r requirements.txt pytest pytest-asyncio httpx
      - name: Run tests
        run: cd backend && pytest tests/ -v --tb=short
        env:
          SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
          SUPABASE_SERVICE_KEY: ${{ secrets.SUPABASE_SERVICE_KEY }}
          LATEX_API_URL: https://latex.ytotech.com/builds/simple

  deploy:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - name: Trigger Render deploy
        run: curl -X POST "${{ secrets.RENDER_DEPLOY_HOOK_URL }}"
```

### `.github/workflows/frontend-ci.yml`
```yaml
name: Frontend CI/CD
on:
  push:
    branches: [main]
    paths: ["frontend/**"]
  pull_request:
    paths: ["frontend/**"]

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: "npm", cache-dependency-path: "frontend/package-lock.json" }
      - run: cd frontend && npm ci
      - run: cd frontend && npx tsc --noEmit    # TypeScript check
      - run: cd frontend && npm run build
      - name: Deploy to Netlify
        if: github.ref == 'refs/heads/main'
        uses: netlify/actions/cli@master
        with:
          args: deploy --prod --dir=frontend/out
        env:
          NETLIFY_AUTH_TOKEN: ${{ secrets.NETLIFY_AUTH_TOKEN }}
          NETLIFY_SITE_ID: ${{ secrets.NETLIFY_SITE_ID }}
```

### `.github/workflows/security.yml`
```yaml
name: Security Scan
on:
  schedule:
    - cron: "0 8 * * 1"  # Every Monday 8am
  workflow_dispatch:

jobs:
  audit:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: cd frontend && npm audit --audit-level=moderate
      - uses: actions/setup-python@v5
        with: { python-version: "3.11" }
      - run: pip install safety && cd backend && safety check -r requirements.txt
```

---

## 14. Security Hardening

### Input Sanitization
```python
# backend/services/sanitize.py
import re, html

def sanitize_text(text: str, max_length: int = 1000) -> str:
    """Strip HTML tags, escape dangerous chars, enforce length limit."""
    if not text:
        return ""
    # Remove HTML
    text = re.sub(r'<[^>]+>', '', text)
    # Unescape HTML entities
    text = html.unescape(text)
    # Remove null bytes
    text = text.replace('\x00', '')
    # Enforce length
    return text[:max_length].strip()

def sanitize_resume_data(data: dict) -> dict:
    """Recursively sanitize all string values in resume JSON."""
    if isinstance(data, str):
        return sanitize_text(data)
    if isinstance(data, list):
        return [sanitize_resume_data(item) for item in data]
    if isinstance(data, dict):
        return {k: sanitize_resume_data(v) for k, v in data.items()}
    return data
```

### File Upload Security
```python
# backend/routes/parse.py
ALLOWED_MIME_TYPES = {"application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"}
MAGIC_BYTES = {
    b"%PDF":             "pdf",
    b"PK\x03\x04":      "docx",  # ZIP header (DOCX is a ZIP)
}

def validate_file(file_bytes: bytes, filename: str, content_type: str):
    # 1. Check MIME type
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(400, "Only PDF and DOCX files are allowed")

    # 2. Check magic bytes (don't trust extension or content-type header)
    detected = None
    for magic, ftype in MAGIC_BYTES.items():
        if file_bytes[:len(magic)] == magic:
            detected = ftype
            break

    if not detected:
        raise HTTPException(400, "File content doesn't match a valid PDF or DOCX format")

    # 3. Check size
    if len(file_bytes) > 5 * 1024 * 1024:  # 5 MB
        raise HTTPException(413, "File too large. Maximum size is 5 MB")
```

### Security Headers
```python
# backend/main.py
from starlette.middleware.base import BaseHTTPMiddleware

class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        return response

app.add_middleware(SecurityHeadersMiddleware)
```

---

## 15. Implementation File-by-File Checklist

### New Files to Create
- [ ] `backend/render.yaml`
- [ ] `backend/middleware/auth.py`
- [ ] `backend/middleware/rate_limit.py`
- [ ] `backend/routes/resumes.py`
- [ ] `backend/routes/match.py`
- [ ] `backend/routes/export.py`
- [ ] `backend/routes/enhance.py`
- [ ] `backend/services/auth_service.py`
- [ ] `backend/services/db_service.py`
- [ ] `backend/services/version_service.py`
- [ ] `backend/services/ai_parse_service.py`
- [ ] `backend/services/cache_service.py`
- [ ] `backend/services/email_service.py`
- [ ] `backend/services/sanitize.py`
- [ ] `backend/data/skills.json` (2000+ skills, shared with frontend)
- [ ] `backend/tests/test_generate.py`
- [ ] `backend/tests/test_parse.py`
- [ ] `backend/tests/test_match.py`
- [ ] `.github/workflows/backend-ci.yml`
- [ ] `.github/workflows/frontend-ci.yml`
- [ ] `.github/workflows/security.yml`

### Files to Modify
- [ ] `backend/main.py` — register new routers, add middleware (GZip, security headers, CORS hardening)
- [ ] `backend/services/latex_service.py` — async + retry + better error messages
- [ ] `backend/services/parse_service.py` — multi-column PDF, section-by-font detection
- [ ] `backend/routes/generate.py` — add caching layer
- [ ] `backend/requirements.txt` — add: supabase, upstash-ratelimit, upstash-redis, resend, scikit-learn, transformers, torch (CPU)

### Build Order (Sequential)
1. Fix existing: async `latex_service.py`, CORS hardening, `/health` endpoint, GZip middleware
2. Set up Supabase project + create DB tables + RLS policies
3. Build `auth_service.py` + `db_service.py`
4. Build `resumes.py` CRUD routes + test end-to-end with Postman
5. Build `version_service.py` + wire into `resumes.py` update route
6. Build `rate_limit.py` using Upstash (set up Upstash first)
7. Build `match.py` JD matching with scikit-learn
8. Build `export.py` DOCX endpoint
9. Build `enhance.py` bullet enhancer (Gemini + local fallback)
10. Build `cache_service.py` + wire into generate route
11. Set up GitHub Actions workflows
12. Deploy to Render, configure UptimeRobot ping
