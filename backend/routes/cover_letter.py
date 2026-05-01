"""
Cover Letter API.

Spec: cover_letter
  endpoint: POST /api/cover-letter/generate
  inputs:   resume_json + job_description + company_name
  output:   3 variants (formal, startup, technical), each with pdf_b64 / docx_b64 / latex

Rate limiting: shared with quick_ats (60 req/min per IP).
Latency: dominated by Gemini calls (~2-4s for 3 parallel requests).
         Falls back to rule-based if GEMINI_API_KEY is absent.
"""

from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, field_validator

router = APIRouter()


# ─── Request / Response Models ────────────────────────────────────────────────
class CoverLetterRequest(BaseModel):
    resume_json:     dict  = Field(..., description="Structured resume data (any key convention)")
    job_description: str   = Field(..., min_length=50, description="Full job description text")
    company_name:    str   = Field(..., min_length=1,  description="Target company name")
    job_title:       str   = Field("", description="Role title (auto-detected from JD if empty)")

    @field_validator("company_name")
    @classmethod
    def _strip_company(cls, v: str) -> str:
        return v.strip()

    @field_validator("job_description")
    @classmethod
    def _strip_jd(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 50:
            raise ValueError("job_description must be at least 50 characters")
        return v


class CoverLetterVariantOut(BaseModel):
    mode:     str            # "formal" | "startup" | "technical"
    content:  str            # plain text, paragraphs separated by \n\n (editable)
    pdf_b64:  Optional[str]  # null when playwright unavailable
    docx_b64: str
    latex:    str


class CoverLetterResponse(BaseModel):
    variants:             list[CoverLetterVariantOut]
    highlights:           list[str]   # top-5 resume highlights used in generation
    matched_requirements: list[str]
    missing_requirements: list[str]
    candidate_name:       str
    company_name:         str
    job_title:            str


# ─── Rate limiter (reuse quick_ats limiter — same 60 req/min budget) ──────────
def _get_limiter():
    try:
        from services.rate_limiter import quick_ats_limiter
        return quick_ats_limiter
    except Exception:
        return None


def _client_ip(request: Request) -> str:
    xff = request.headers.get("X-Forwarded-For", "")
    return xff.split(",")[0].strip() if xff else (request.client.host if request.client else "unknown")


# ─── Route ────────────────────────────────────────────────────────────────────
@router.post(
    "/cover-letter/generate",
    response_model=CoverLetterResponse,
    summary="Generate 3 tailored cover letter variants",
    description=(
        "Accepts a structured resume JSON, job description, and company name. "
        "Returns 3 cover letter variants (formal, startup, technical), each with "
        "editable plain text and exports as PDF, DOCX, and LaTeX."
    ),
)
async def generate_cover_letter_endpoint(
    request: Request,
    body: CoverLetterRequest,
) -> JSONResponse:
    """
    Pipeline:
      1. Rate-limit check (60 req/min per IP, shared with /api/quick-ats)
      2. Validate resume_json has at least some content
      3. Run generate_cover_letter() pipeline
      4. Return structured response
    """
    # ── Rate limiting ─────────────────────────────────────────────────────────
    limiter = _get_limiter()
    if limiter is not None:
        client_key = f"cover_letter:{_client_ip(request)}"
        if not limiter.is_allowed(client_key):
            remaining = limiter.remaining(client_key)
            reset_at  = limiter.reset_at(client_key)
            raise HTTPException(
                status_code=429,
                detail={
                    "error": "Rate limit exceeded. Maximum 60 requests per minute.",
                    "remaining": remaining,
                    "reset_at": reset_at,
                },
            )

    # ── Validate resume_json is non-trivial ───────────────────────────────────
    if not isinstance(body.resume_json, dict) or not body.resume_json:
        raise HTTPException(status_code=422, detail="resume_json must be a non-empty object.")

    # Quick sanity: must have at least one recognizable field
    _known_keys = {
        "name", "full_name", "fullName", "email", "experience", "work_experience",
        "workExperience", "skills", "education", "summary", "objective",
    }
    if not any(k in body.resume_json for k in _known_keys):
        raise HTTPException(
            status_code=422,
            detail=(
                "resume_json does not appear to contain resume data. "
                "Expected keys like 'name', 'experience', 'skills', 'education', etc."
            ),
        )

    # ── Generate ──────────────────────────────────────────────────────────────
    try:
        from services.cover_letter_service import generate_cover_letter, CoverLetterResult
        result: CoverLetterResult = await generate_cover_letter(
            resume_json     = body.resume_json,
            job_description = body.job_description,
            company_name    = body.company_name,
            job_title_hint  = body.job_title,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Cover letter generation failed: {exc}",
        ) from exc

    # ── Build response ────────────────────────────────────────────────────────
    variants_out = [
        CoverLetterVariantOut(
            mode     = v.mode,
            content  = v.content,
            pdf_b64  = v.pdf_b64,
            docx_b64 = v.docx_b64,
            latex    = v.latex,
        )
        for v in result.variants
    ]

    response_data = CoverLetterResponse(
        variants             = variants_out,
        highlights           = result.highlights,
        matched_requirements = result.matched_requirements,
        missing_requirements = result.missing_requirements,
        candidate_name       = result.candidate_name,
        company_name         = result.company_name,
        job_title            = result.job_title,
    )

    return JSONResponse(
        content=response_data.model_dump(),
        headers={
            "X-Variants-Generated": str(len(variants_out)),
            "X-Highlights-Used":    str(len(result.highlights)),
        },
    )
