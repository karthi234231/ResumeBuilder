"""
POST /api/quick-ats — Public home-page ATS check.

Spec:
  - public:              true (no auth)
  - latency_target_ms:   1500 (p95)
  - throughput_rps:      200
  - rate_limit_per_min:  60  (per client IP, sliding window)
  - llm:                 0   (no Gemini / GPT)
  - embeddings:          1   (local MiniLM-L6-v2, warm in memory)

Pipeline stages (all in one request, no queuing):
  1. MIME validation + size check
  2. PyMuPDF / python-docx fast text extraction
  3. Basic section segmentation (regex-only)
  4. Entity extraction (skills, experience, education — regex-only)
  5. Rule-based ATS scoring
  6. TF-IDF role detection + scoring       ← CPU-bound, thread pool
  7. Sentence-embedding semantic scoring   ← CPU-bound, thread pool
  8. Score fusion + top-3 issues + missing keywords
"""

import asyncio
import time
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from services.rate_limiter import quick_ats_limiter
from services.quick_ats_service import (
    detect_sections,
    embedding_score,
    extract_entities,
    extract_text,
    fuse_scores,
    get_missing_keywords,
    get_top_issues,
    run_ats_rules,
    score_color,
    score_label,
    tfidf_score_and_role,
    validate_upload,
)

router = APIRouter()

# Thread pool for CPU-bound tasks (TF-IDF + embedding inference)
# Keeps them off the async event loop so other requests aren't blocked
_EXECUTOR = None  # lazy init — asyncio event loop must exist first


def _get_executor():
    global _EXECUTOR
    if _EXECUTOR is None:
        from concurrent.futures import ThreadPoolExecutor
        _EXECUTOR = ThreadPoolExecutor(max_workers=4, thread_name_prefix="ats_cpu")
    return _EXECUTOR


# ─── Response Model ───────────────────────────────────────────────────────────
class ATSIssue(BaseModel):
    rule_id:  str
    category: str
    severity: str
    message:  str


class QuickATSResponse(BaseModel):
    score:            float
    label:            str
    color:            str
    detected_role:    str
    issues_top3:      list[ATSIssue]
    missing_keywords: list[str]
    skills_found:     list[str]
    cta:              dict
    debug:            dict   # timing breakdown for observability


# ─── Route ────────────────────────────────────────────────────────────────────
@router.post(
    "/quick-ats",
    response_model=QuickATSResponse,
    summary="Quick ATS score for uploaded resume (public, no auth)",
    description=(
        "Accepts a PDF or DOCX resume (max 5 MB). "
        "Returns an ATS score (0–100), top 3 actionable issues, "
        "missing keywords for the auto-detected role, and a CTA "
        "to redirect to the full builder. "
        "No job description required. No LLM calls. "
        "Rate limited to 60 requests/minute per IP."
    ),
)
async def quick_ats(
    request: Request,
    file: Annotated[UploadFile, File(description="PDF or DOCX resume, max 5 MB")],
) -> QuickATSResponse:
    t_start = time.perf_counter()
    timings: dict[str, float] = {}

    # ── 1. Rate Limiting ─────────────────────────────────────────────────────
    client_ip = request.client.host if request.client else "unknown"
    allowed, retry_after = quick_ats_limiter.is_allowed(client_ip)
    if not allowed:
        remaining = quick_ats_limiter.remaining(client_ip)
        reset_at  = quick_ats_limiter.reset_at(client_ip)
        raise HTTPException(
            status_code=429,
            detail={
                "error": "Rate limit exceeded.",
                "message": f"You can make 60 requests per minute. Retry in {retry_after}s.",
            },
            headers={
                "X-RateLimit-Limit":     "60",
                "X-RateLimit-Remaining": str(remaining),
                "X-RateLimit-Reset":     str(reset_at),
                "Retry-After":           str(retry_after),
            },
        )

    # ── 2. Read + Validate ───────────────────────────────────────────────────
    t0 = time.perf_counter()
    file_bytes = await file.read()
    filename   = file.filename or "resume"

    try:
        file_type = validate_upload(file_bytes, filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    timings["validate_ms"] = round((time.perf_counter() - t0) * 1000, 1)

    # ── 3. Text Extraction ───────────────────────────────────────────────────
    t0 = time.perf_counter()
    try:
        resume_text, page_count = extract_text(file_bytes, file_type)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Could not read file: {exc}")

    if not resume_text.strip():
        raise HTTPException(
            status_code=422,
            detail=(
                "No readable text found in the uploaded file. "
                "If this is a scanned PDF, please use the full parser in the builder."
            ),
        )

    timings["extract_ms"] = round((time.perf_counter() - t0) * 1000, 1)

    # ── 4. Segmentation ──────────────────────────────────────────────────────
    t0 = time.perf_counter()
    sections_found, sections_missing = detect_sections(resume_text)
    timings["segment_ms"] = round((time.perf_counter() - t0) * 1000, 1)

    # ── 5. Entity Extraction ─────────────────────────────────────────────────
    t0 = time.perf_counter()
    entities = extract_entities(resume_text)
    timings["entities_ms"] = round((time.perf_counter() - t0) * 1000, 1)

    # ── 6. Rule-Based Scoring ─────────────────────────────────────────────────
    t0 = time.perf_counter()
    rule_score, violations = run_ats_rules(
        entities, sections_found, sections_missing, page_count, resume_text
    )
    timings["rules_ms"] = round((time.perf_counter() - t0) * 1000, 1)

    # ── 7. TF-IDF + Embedding Scoring (CPU-bound → thread pool) ──────────────
    t0 = time.perf_counter()
    loop = asyncio.get_running_loop()
    executor = _get_executor()

    # Run TF-IDF and embedding inference concurrently in the thread pool
    tfidf_future   = loop.run_in_executor(executor, tfidf_score_and_role, resume_text)
    # Embedding needs the role from TF-IDF — run TF-IDF first, then embed
    tfidf_score, detected_role = await tfidf_future
    embed_score = await loop.run_in_executor(
        executor, embedding_score, resume_text, detected_role
    )
    timings["ml_ms"] = round((time.perf_counter() - t0) * 1000, 1)

    # ── 8. Score Fusion ───────────────────────────────────────────────────────
    final_score = fuse_scores(rule_score, tfidf_score, embed_score)

    # ── 9. Output Formation ───────────────────────────────────────────────────
    top_issues       = get_top_issues(violations, n=3)
    missing_keywords = get_missing_keywords(entities["skills"], detected_role)
    label            = score_label(final_score)
    color            = score_color(final_score)

    cta = {
        "url":                "/builder",
        "message":            "Fix these issues and boost your score with ResumeForge",
        "suggested_template": "minimal",   # ATS-safe default
        "pre_fill_role":      detected_role,
    }

    timings["total_ms"] = round((time.perf_counter() - t_start) * 1000, 1)

    # X-Response-Time header for latency monitoring
    response_data = QuickATSResponse(
        score=final_score,
        label=label,
        color=color,
        detected_role=detected_role,
        issues_top3=[ATSIssue(**issue) for issue in top_issues],
        missing_keywords=missing_keywords,
        skills_found=entities["skills"][:20],
        cta=cta,
        debug={
            "timings_ms":  timings,
            "page_count":  page_count,
            "sections":    sections_found,
            "rule_score":  round(rule_score, 1),
            "tfidf_score": round(tfidf_score, 1),
            "embed_score": round(embed_score, 1),
        },
    )

    return JSONResponse(
        content=response_data.model_dump(),
        headers={
            "X-Response-Time":       f"{timings['total_ms']}ms",
            "X-RateLimit-Remaining": str(quick_ats_limiter.remaining(client_ip)),
        },
    )
