"""
LaTeX Editor API — async compile queue + versioning + WebSocket status.

Endpoints:
  POST /api/latex/compile              Submit compile job → returns job_id
  GET  /api/latex/result/{job_id}      Poll for compile result
  POST /api/latex/save                 Save version snapshot
  GET  /api/latex/history/{doc_id}     List version history
  GET  /api/latex/version/{doc_id}/{version_id}  Get specific version
  POST /api/latex/diff                 Diff two versions
  WS   /ws/latex/{job_id}             WebSocket: push result when ready

WebSocket Protocol (ADR-002-C):
────────────────────────────────
The compile flow with WebSocket avoids polling overhead:

  Client                           Server                  Worker
    │                                │                        │
    ├─POST /api/latex/compile────────►│                        │
    │◄── { job_id }──────────────────┤                        │
    │                                ├─XADD to Redis Stream──►│
    ├─WS  /ws/latex/{job_id}─────────►│                        │
    │                                │◄── compiles ───────────┤
    │                                │◄── stores result ──────┤
    │◄── { status, pdf_b64 } ────────┤ (polls Redis 250ms)    │
    │── close ───────────────────────►│                        │

The server polls Redis for the result and pushes via WebSocket as soon
as it appears. The client doesn't need to poll at all — one connection,
one push, done.

Debounce (spec: compile.debounce_ms: 1500):
  Debounce is implemented CLIENT-SIDE (in LaTeXEditor.tsx).
  The server receives a compile request only after the debounce fires.
  This keeps the server stateless (no per-client debounce state).
"""

import asyncio
import time
from typing import Annotated, Optional

from fastapi import (
    APIRouter,
    HTTPException,
    Path,
    WebSocket,
)
from pydantic import BaseModel

router = APIRouter()

# ─── Lazy imports — queue/version services may fail if Redis not available ────
def _queue():
    from services.latex_queue import submit_job, get_result, wait_for_result
    return submit_job, get_result, wait_for_result

def _versions():
    from services.version_service import (
        save_version, get_history, get_version, delete_version, get_diff
    )
    return save_version, get_history, get_version, delete_version, get_diff


# ─── Models ───────────────────────────────────────────────────────────────────
class CompileRequest(BaseModel):
    tex_content: str
    doc_id:      Optional[str] = None   # for autosave correlation


class CompileJobResponse(BaseModel):
    job_id: str
    message: str = "Compile job submitted. Connect to /ws/latex/{job_id} for result."


class SaveRequest(BaseModel):
    doc_id:      str
    tex_content: str
    compiler:    str = "manual"
    label:       str = ""
    is_autosave: bool = False


class DiffRequest(BaseModel):
    doc_id:       str
    version_id_a: str
    version_id_b: str


# In-memory result cache (fallback when Redis unavailable; cleared after retrieval)
_SYNC_RESULTS: dict = {}


# ─── Inline compile (no separate worker needed) ───────────────────────────────
async def _compile_and_store(job_id: str, tex_content: str) -> None:
    """
    Compiles LaTeX using the external ytotech API (latex_service) and stores
    the result in Redis (or _SYNC_RESULTS if Redis is down).

    This replaces the Redis Stream → worker pattern for single-instance
    deployments (e.g. Render free tier) where no separate worker process runs.
    """
    import base64
    import time

    from services.latex_queue import CompileResult, store_result

    t0 = time.perf_counter()
    try:
        from services.latex_service import compile_latex
        pdf_bytes = await compile_latex(tex_content)
        duration  = int((time.perf_counter() - t0) * 1000)
        result    = CompileResult(
            job_id      = job_id,
            status      = "success",
            pdf_b64     = base64.b64encode(pdf_bytes).decode(),
            error       = None,
            compiler    = "ytotech",
            duration_ms = duration,
            latex_log   = "",
        )
    except Exception as exc:
        duration = int((time.perf_counter() - t0) * 1000)
        result   = CompileResult(
            job_id      = job_id,
            status      = "error",
            pdf_b64     = None,
            error       = str(exc),
            compiler    = None,
            duration_ms = duration,
            latex_log   = str(exc),
        )

    # Try Redis first; fall back to in-memory
    try:
        await store_result(result)
    except Exception:
        _SYNC_RESULTS[job_id] = result


# ─── Compile Routes ───────────────────────────────────────────────────────────
@router.post(
    "/latex/compile",
    response_model=CompileJobResponse,
    summary="Submit LaTeX source for async compilation",
)
async def submit_compile(request: CompileRequest) -> CompileJobResponse:
    """
    Returns job_id immediately and compiles in the background using the
    external LaTeX API (ytotech). No separate worker process required.

    Result available via:
      - WS  /ws/latex/{job_id}         (push, ~250ms polling)
      - GET /api/latex/result/{job_id}  (poll)
    """
    import uuid

    if not request.tex_content.strip():
        raise HTTPException(status_code=400, detail="tex_content must not be empty.")

    job_id = str(uuid.uuid4())
    asyncio.create_task(_compile_and_store(job_id, request.tex_content))
    return CompileJobResponse(job_id=job_id)


@router.get(
    "/latex/result/{job_id}",
    summary="Poll for compile result (alternative to WebSocket)",
)
async def get_compile_result(job_id: str = Path(..., description="Job ID from /api/latex/compile")):
    """
    Returns the compile result if ready, or {"status": "pending"} if still compiling.
    Prefer the WebSocket endpoint for lower latency — use this for polling fallback.
    """
    # Check sync fallback cache first
    if job_id in _SYNC_RESULTS:
        result = _SYNC_RESULTS.pop(job_id)
        return _result_to_dict(result)

    try:
        _, get_result, _ = _queue()
        result = await get_result(job_id)
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Redis unavailable and no sync result found.")

    if result is None:
        return {"status": "pending", "job_id": job_id}

    return _result_to_dict(result)


def _result_to_dict(result) -> dict:
    return {
        "job_id":        result.job_id,
        "status":        result.status,
        "pdf_b64":       result.pdf_b64,
        "error":         result.error,
        "compiler":      result.compiler,
        "duration_ms":   result.duration_ms,
        "latex_log":     result.latex_log,
        # Extra fields — populated for PDF-to-LaTeX jobs (None for regular compile jobs)
        "tex_content":   getattr(result, "tex_content", None),
        "template":      getattr(result, "template_name", None),
    }


# ─── WebSocket ────────────────────────────────────────────────────────────────
@router.websocket("/ws/latex/{job_id}")
async def websocket_compile_result(websocket: WebSocket, job_id: str):
    """
    WebSocket endpoint for real-time compile result delivery.

    Protocol:
      Client connects → server sends {"status":"connected","job_id":"..."}
      Server polls Redis every 250ms for result
      When result is ready → server sends full result JSON → closes connection

      If result not ready within 15s → sends {"status":"timeout"} and closes.

    Inline error format for Monaco markers:
      When compiler fails, latex_log contains lines starting with "!"
      The client parses these to set editor.setModelMarkers() for inline squiggles.
    """
    await websocket.accept()
    await websocket.send_json({"status": "connected", "job_id": job_id})

    # Check sync fallback cache
    if job_id in _SYNC_RESULTS:
        result = _SYNC_RESULTS.pop(job_id)
        await websocket.send_json(_result_to_dict(result))
        await websocket.close()
        return

    result = None
    try:
        _, _, wait_for_result = _queue()
        result = await wait_for_result(job_id, timeout_sec=90.0, poll_interval=0.25)
    except RuntimeError:
        # Redis unavailable — poll _SYNC_RESULTS until compilation finishes (up to 90s)
        deadline = time.monotonic() + 90.0
        while time.monotonic() < deadline:
            if job_id in _SYNC_RESULTS:
                result = _SYNC_RESULTS.pop(job_id)
                break
            await asyncio.sleep(0.25)

    # Last-chance check: Redis may have been flaky (connection error, not missing package),
    # causing wait_for_result to timeout while _compile_and_store stored in _SYNC_RESULTS.
    if result is None and job_id in _SYNC_RESULTS:
        result = _SYNC_RESULTS.pop(job_id)

    if result is None:
        await websocket.send_json({"status": "timeout", "job_id": job_id})
    else:
        await websocket.send_json(_result_to_dict(result))

    try:
        await websocket.close()
    except Exception:
        pass


# ─── Save / Version Routes ────────────────────────────────────────────────────
@router.post("/latex/save", summary="Save LaTeX version snapshot")
async def save_latex_version(request: SaveRequest):
    """
    Save a version snapshot of the LaTeX source.
    Called automatically by the client on every successful compile (autosave)
    and manually when user clicks 'Save Version'.
    """
    save_version, _, _, _, _ = _versions()
    version_id = await save_version(
        doc_id=request.doc_id,
        tex_content=request.tex_content,
        compiler=request.compiler,
        label=request.label,
        is_autosave=request.is_autosave,
    )
    return {"version_id": version_id, "doc_id": request.doc_id}


@router.get("/latex/history/{doc_id}", summary="Get version history for a document")
async def get_version_history(doc_id: str = Path(...)):
    _, get_history, _, _, _ = _versions()
    history = await get_history(doc_id)
    return {"doc_id": doc_id, "versions": history, "count": len(history)}


@router.get(
    "/latex/version/{doc_id}/{version_id}",
    summary="Get a specific version (includes full tex_content)",
)
async def get_specific_version(doc_id: str = Path(...), version_id: str = Path(...)):
    _, _, get_version, _, _ = _versions()
    version = await get_version(doc_id, version_id)
    if version is None:
        raise HTTPException(status_code=404, detail="Version not found.")
    return version


@router.delete(
    "/latex/version/{doc_id}/{version_id}",
    summary="Delete a specific version",
)
async def delete_specific_version(doc_id: str = Path(...), version_id: str = Path(...)):
    _, _, _, delete_version, _ = _versions()
    deleted = await delete_version(doc_id, version_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Version not found.")
    return {"deleted": True, "version_id": version_id}


@router.post("/latex/diff", summary="Compute unified diff between two versions")
async def diff_versions(request: DiffRequest):
    """
    Returns a structured diff between two saved versions.
    The 'hunks' field is ready for the LaTeXDiffViewer component.
    """
    _, _, _, _, get_diff = _versions()
    diff = await get_diff(request.doc_id, request.version_id_a, request.version_id_b)
    if diff is None:
        raise HTTPException(
            status_code=404,
            detail="One or both versions not found.",
        )
    return {"doc_id": request.doc_id, "diff": diff}
