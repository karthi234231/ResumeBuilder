"""
PDF → LaTeX Conversion API.

Spec: pdf_to_latex
  api.endpoint:  /api/convert/pdf-to-latex
  api.async:     1   — returns job_id immediately; result via WS or poll
  max_file_size: 10MB
  accepted_types: application/pdf

The endpoint reuses the same job/result infrastructure as latex_editor
so the client can subscribe to /ws/latex/{job_id} for push notification
or poll /api/latex/result/{job_id} — zero new client-side code needed.

Flow:
  POST /api/convert/pdf-to-latex (multipart PDF)
    ├─ validate (type + size)
    ├─ return job_id immediately
    └─ asyncio.create_task → convert_pdf_to_latex()
         ├─ extract + order blocks       (PyMuPDF)
         ├─ detect sections              (font heuristics)
         ├─ build document tree
         ├─ select template              (TF-IDF)
         ├─ generate LaTeX              (Gemini LLM)
         └─ validate + auto-fix          (tectonic/pdflatex + LLM loop)
              └─ store_result() in Redis → WS push to client
"""

from __future__ import annotations

import asyncio
import uuid
from typing import Optional

from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel

router = APIRouter()

# ─── Constants ────────────────────────────────────────────────────────────────
_MAX_PDF_BYTES = 10 * 1024 * 1024   # 10 MB
_ACCEPTED_MIME  = {"application/pdf"}
# PDF magic bytes: %PDF
_PDF_MAGIC = b"%PDF"

# ─── Response model ───────────────────────────────────────────────────────────
class ConvertJobResponse(BaseModel):
    job_id:  str
    message: str = (
        "PDF conversion started. "
        "Connect to /api/ws/latex/{job_id} for result, "
        "or poll /api/latex/result/{job_id}."
    )


# ─── Lazy service imports ─────────────────────────────────────────────────────
def _svc():
    from services.pdf_to_latex_service import convert_pdf_to_latex
    return convert_pdf_to_latex


def _queue():
    from services.latex_queue import store_result, CompileResult
    return store_result, CompileResult


# ─── Background task ──────────────────────────────────────────────────────────
async def _run_conversion(job_id: str, pdf_bytes: bytes) -> None:
    """
    Executes the full 7-stage PDF→LaTeX pipeline in the background.
    On completion (success or error) stores a CompileResult in Redis
    so the WebSocket handler and polling endpoint can return it.

    Errors are caught and stored as status="error" results so the
    client always gets a structured response rather than a silent failure.
    """
    store_result, CompileResult = _queue()
    convert_pdf_to_latex = _svc()

    try:
        result_dict = await convert_pdf_to_latex(pdf_bytes, job_id)
        result = CompileResult(
            job_id       = result_dict["job_id"],
            status       = result_dict["status"],
            pdf_b64      = result_dict.get("pdf_b64"),
            error        = result_dict.get("error"),
            compiler     = result_dict.get("compiler"),
            duration_ms  = result_dict.get("duration_ms", 0),
            latex_log    = result_dict.get("latex_log", ""),
            tex_content  = result_dict.get("tex_content"),
            template_name= result_dict.get("template"),
        )
    except Exception as exc:  # noqa: BLE001
        # Unexpected error in the pipeline — store as error so client isn't left hanging
        result = CompileResult(
            job_id     = job_id,
            status     = "error",
            pdf_b64    = None,
            error      = f"Conversion pipeline error: {exc}",
            compiler   = None,
            duration_ms= 0,
            latex_log  = "",
        )

    try:
        await store_result(result)
    except Exception:
        # Redis unavailable — store in the latex_editor in-memory fallback dict
        # so the WebSocket handler and polling endpoint can still retrieve it.
        try:
            from routes.latex_editor import _SYNC_RESULTS
            _SYNC_RESULTS[job_id] = result
        except Exception:
            pass  # nothing more we can do


# ─── Route ────────────────────────────────────────────────────────────────────
@router.post(
    "/convert/pdf-to-latex",
    response_model=ConvertJobResponse,
    summary="Convert an uploaded PDF resume to LaTeX source",
    description=(
        "Accepts a PDF file (≤10 MB). Returns a `job_id` immediately. "
        "Subscribe to `/api/ws/latex/{job_id}` for a WebSocket push when done, "
        "or poll `/api/latex/result/{job_id}`. "
        "The result includes `tex_content` (the generated LaTeX) and `pdf_b64` "
        "(a compiled PDF of the re-generated resume, for preview)."
    ),
)
async def convert_pdf_to_latex_endpoint(
    file: UploadFile = File(..., description="PDF resume file (≤10 MB)"),
) -> ConvertJobResponse:
    """
    1. Validate file type (magic bytes + Content-Type).
    2. Enforce size limit.
    3. Generate a job_id and launch the conversion as an asyncio background task.
    4. Return job_id immediately — caller subscribes to WS or polls.
    """
    # ── Validate Content-Type header (not authoritative, but reject obvious wrong types) ──
    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type and content_type not in _ACCEPTED_MIME and content_type != "application/octet-stream":
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type '{content_type}'. Only PDF files are accepted.",
        )

    # ── Read body (enforce size) ──────────────────────────────────────────────
    pdf_bytes = await file.read()
    if len(pdf_bytes) > _MAX_PDF_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"File too large ({len(pdf_bytes) // 1024} KB). Maximum allowed is 10 MB.",
        )

    # ── Validate magic bytes — must start with %PDF ───────────────────────────
    if not pdf_bytes[:4] == _PDF_MAGIC:
        raise HTTPException(
            status_code=415,
            detail="File does not appear to be a valid PDF (missing %PDF header).",
        )

    if len(pdf_bytes) < 64:
        raise HTTPException(
            status_code=422,
            detail="PDF file is too small to contain valid resume content.",
        )

    # ── Submit background task ────────────────────────────────────────────────
    job_id = str(uuid.uuid4())
    asyncio.create_task(_run_conversion(job_id, pdf_bytes))

    return ConvertJobResponse(
        job_id=job_id,
        message=(
            f"PDF conversion started (job_id={job_id}). "
            "Connect to /api/ws/latex/{job_id} for real-time result, "
            "or poll /api/latex/result/{job_id}."
        ),
    )


# ─── Status endpoint (convenience — delegates to latex_editor infrastructure) ─
@router.get(
    "/convert/pdf-to-latex/status/{job_id}",
    summary="Check conversion status (alias for /api/latex/result/{job_id})",
    description=(
        "Convenience alias. Identical to GET /api/latex/result/{job_id}. "
        "Returns `{status: 'pending'}` while conversion is in progress."
    ),
)
async def get_conversion_status(job_id: str):
    """
    Thin delegate to the unified result store.
    Keeps the pdf_to_latex API surface self-contained without duplicating
    the result-retrieval logic.
    """
    try:
        from services.latex_queue import get_result
        result = await get_result(job_id)
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Result store unavailable: {exc}") from exc

    if result is None:
        return {"status": "pending", "job_id": job_id}

    return {
        "job_id":      result.job_id,
        "status":      result.status,
        "pdf_b64":     result.pdf_b64,
        "error":       result.error,
        "compiler":    result.compiler,
        "duration_ms": result.duration_ms,
        "latex_log":   result.latex_log,
        "tex_content": getattr(result, "tex_content", None),
        "template":    getattr(result, "template_name", None),
    }
