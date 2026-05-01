"""
LaTeX Compile Worker — runs as a separate process, reads from Redis Stream.

Invocation:
    python -m services.latex_worker

Or via Docker (see Dockerfile.worker in project root).

Architecture Decision (ADR-002-B): Isolation Strategy
─────────────────────────────────────────────────────
The spec says worker.isolation: 1. Full Docker-in-Docker (DinD) is the
enterprise-grade solution (each job gets its own container with no network,
CPU quota, memory limit). For the current Render free-tier deployment the
realistic isolation is:

  Level 1 (current):  Dedicated tempdir per job, cleaned up after.
                      Resource limits via Python resource module (POSIX).
                      Subprocess timeout (asyncio.wait_for).

  Level 2 (K8s):     Each worker Pod spawns a child container via the
                      Docker daemon socket. Network disabled. CPU/memory
                      cgroup limits. Volume mounted for .tex input and
                      .pdf output only.

This file implements Level 1 with the interface designed for Level 2 upgrade.

Compile chain (spec: engine_priority: ["tectonic", "pdflatex"]):
  1. tectonic   — self-contained, no auxfiles, fast (~2s for resume)
  2. pdflatex   — standard, requires two passes for \tableofcontents etc.
  3. playwright  — HTML-to-PDF fallback (spec: fallback.tool: "puppeteer")
                   Using playwright-python as the Python-native equivalent.

Retry logic (spec: worker.retry: 1):
  On first failure, requeue the job with retry_count=1.
  On second failure (retry_count=1), store error result and ACK.
  Dead-letter: jobs that exhaust retries get status="dead_letter".
"""

from __future__ import annotations

import asyncio
import base64
import os
import sys
import tempfile
import time
from pathlib import Path
from typing import Optional

# Add backend root to sys.path when run as __main__
_BACKEND_DIR = Path(__file__).parent.parent
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from services.latex_queue import (
    CONSUMER_GROUP,
    CONSUMER_NAME,
    RETRY_LIMIT,
    STREAM_KEY,
    CompileResult,
    ensure_stream_and_group,
    get_redis,
    reclaim_abandoned_jobs,
    store_result,
)

# Resource limits (POSIX only — skipped on Windows)
_POSIX = sys.platform != "win32"
if _POSIX:
    import resource

MAX_CPU_SEC   = 12   # hard CPU time limit per compile
MAX_MEM_BYTES = 512 * 1024 * 1024  # 512MB — pdflatex can be hungry

# Playwright (Python puppeteer equivalent) — optional
try:
    from playwright.async_api import async_playwright
    PLAYWRIGHT_AVAILABLE = True
except ImportError:
    PLAYWRIGHT_AVAILABLE = False


# ─── Resource Limits ──────────────────────────────────────────────────────────
def _apply_resource_limits() -> None:
    """
    Apply POSIX resource limits to the current process before exec.
    Called in subprocess preexec_fn (Linux/macOS only).
    """
    if not _POSIX:
        return
    # CPU time limit: SIGKILL after MAX_CPU_SEC
    resource.setrlimit(resource.RLIMIT_CPU, (MAX_CPU_SEC, MAX_CPU_SEC))
    # Virtual memory limit
    resource.setrlimit(resource.RLIMIT_AS, (MAX_MEM_BYTES, MAX_MEM_BYTES))
    # No new files beyond what's already open (prevents network writes etc.)
    resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))


# ─── Tectonic Compiler ────────────────────────────────────────────────────────
async def _compile_tectonic(tex_path: str, outdir: str, timeout: int) -> tuple[bool, str]:
    """
    Run tectonic. Returns (success, log_excerpt).
    Tectonic auto-downloads packages but in the worker container,
    network should be disabled (packages pre-cached in image).
    """
    cmd = [
        "tectonic",
        "--outdir", outdir,
        "--print",          # emit log to stdout
        "--keep-logs",
        tex_path,
    ]
    try:
        proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
            cwd=outdir,
            preexec_fn=_apply_resource_limits if _POSIX else None,
        )
        try:
            stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=timeout)
        except asyncio.TimeoutError:
            try:
                proc.kill()
                await proc.wait()
            except Exception:
                pass
            return False, f"tectonic timed out after {timeout}s"

        log = (stdout + stderr).decode("utf-8", errors="replace")
        pdf_path = os.path.join(outdir, Path(tex_path).stem + ".pdf")
        success = proc.returncode == 0 and os.path.exists(pdf_path)
        return success, log[:2048]

    except FileNotFoundError:
        return False, "tectonic binary not found"


# ─── pdflatex Compiler ────────────────────────────────────────────────────────
async def _compile_pdflatex(tex_path: str, outdir: str, timeout: int) -> tuple[bool, str]:
    """
    Run pdflatex (two passes for correct cross-references).
    Returns (success, log_excerpt).
    """
    base_cmd = [
        "pdflatex",
        "-interaction=nonstopmode",
        "-halt-on-error",
        f"-output-directory={outdir}",
        tex_path,
    ]
    log_parts: list[str] = []
    last_returncode = -1
    for _pass in range(2):
        try:
            proc = await asyncio.create_subprocess_exec(
                *base_cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                cwd=outdir,
                preexec_fn=_apply_resource_limits if _POSIX else None,
            )
            try:
                stdout, stderr = await asyncio.wait_for(
                    proc.communicate(), timeout=timeout
                )
            except asyncio.TimeoutError:
                try:
                    proc.kill()
                    await proc.wait()
                except Exception:
                    pass
                return False, f"pdflatex timed out after {timeout}s"

            log_parts.append((stdout + stderr).decode("utf-8", errors="replace"))
            last_returncode = proc.returncode
            if proc.returncode != 0:
                break
        except FileNotFoundError:
            return False, "pdflatex binary not found"

    pdf_path = os.path.join(outdir, Path(tex_path).stem + ".pdf")
    full_log  = "\n".join(log_parts)
    # Both returncode==0 AND pdf file must exist for success
    success   = (last_returncode == 0) and os.path.exists(pdf_path)
    return success, full_log[:2048]


# ─── Playwright (HTML → PDF) Fallback ─────────────────────────────────────────
async def _compile_playwright(tex_content: str, outdir: str, timeout: int) -> tuple[bool, str]:
    """
    Last-resort fallback: convert a minimal HTML representation of the
    LaTeX content to PDF via headless Chromium.

    This is intentionally simple — it cannot render full LaTeX math or
    complex formatting, but it produces a readable PDF from text content.
    A proper implementation would call a LaTeX-to-HTML converter (Pandoc,
    tex4ht) first, then render the HTML.

    Spec: fallback.html_to_pdf: 1, fallback.tool: "puppeteer"
    """
    if not PLAYWRIGHT_AVAILABLE:
        return False, "playwright not installed"

    # Minimal: extract plain text from tex_content for a basic PDF
    # In production: pipe through `pandoc --from=latex --to=html` first
    import html as _html_mod
    import re
    text = re.sub(r"\\[a-zA-Z]+\{([^}]*)\}", r"\1", tex_content)
    text = re.sub(r"\\[a-zA-Z]+",  "",  text)
    text = re.sub(r"[{}]",         "",  text)
    # HTML-escape to prevent injection of < > & into the <pre> block
    text_escaped = _html_mod.escape(text)
    html_content = (
        "<!DOCTYPE html><html><head>"
        '<meta charset="UTF-8">'
        "<style>"
        "body { font-family: Georgia, serif; max-width: 800px; margin: 40px auto; }"
        "pre  { white-space: pre-wrap; font-size: 12px; }"
        "</style></head>"
        f"<body><pre>{text_escaped}</pre></body></html>"
    )

    html_path = os.path.join(outdir, "fallback.html")
    pdf_path  = os.path.join(outdir, "resume.pdf")
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(html_content)

    # Build cross-platform file:// URL (Windows needs forward slashes + leading slash)
    html_uri = Path(html_path).as_uri()  # handles both POSIX and Windows correctly

    try:
        async with async_playwright() as p:
            browser = await asyncio.wait_for(
                p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"]),
                timeout=timeout,
            )
            page = await browser.new_page()
            await page.goto(html_uri)
            await page.pdf(path=pdf_path, format="A4", margin={"top": "1in", "bottom": "1in"})
            await browser.close()
        return os.path.exists(pdf_path), "playwright fallback"
    except Exception as e:
        return False, f"playwright failed: {e}"


# ─── Main Compile Orchestrator ────────────────────────────────────────────────
async def compile_job(
    job_id: str,
    tex_content: str,
    timeout_sec: int = 10,
) -> CompileResult:
    """
    Full compile pipeline: tectonic → pdflatex → playwright.
    Returns a CompileResult with PDF bytes (base64) or error details.
    Runs in an isolated tempdir that is always cleaned up.
    """
    t_start = time.perf_counter()

    with tempfile.TemporaryDirectory(prefix=f"latex_{job_id[:8]}_") as tmpdir:
        tex_name = "resume.tex"
        tex_path = os.path.join(tmpdir, tex_name)
        with open(tex_path, "w", encoding="utf-8") as f:
            f.write(tex_content)

        pdf_path = os.path.join(tmpdir, "resume.pdf")
        last_log = ""

        # ── Try tectonic ──────────────────────────────────────────────────────
        ok, log = await _compile_tectonic(tex_path, tmpdir, timeout_sec)
        last_log = log
        if ok:
            with open(pdf_path, "rb") as f:
                pdf_bytes = f.read()
            return CompileResult(
                job_id=job_id,
                status="success",
                pdf_b64=base64.b64encode(pdf_bytes).decode("ascii"),
                error=None,
                compiler="tectonic",
                duration_ms=int((time.perf_counter() - t_start) * 1000),
                latex_log=_extract_errors(log),
            )

        # ── Try pdflatex ──────────────────────────────────────────────────────
        if os.path.exists(pdf_path):
            os.remove(pdf_path)
        ok, log = await _compile_pdflatex(tex_path, tmpdir, timeout_sec)
        last_log = log
        if ok:
            with open(pdf_path, "rb") as f:
                pdf_bytes = f.read()
            return CompileResult(
                job_id=job_id,
                status="success",
                pdf_b64=base64.b64encode(pdf_bytes).decode("ascii"),
                error=None,
                compiler="pdflatex",
                duration_ms=int((time.perf_counter() - t_start) * 1000),
                latex_log=_extract_errors(log),
            )

        # ── Playwright fallback ───────────────────────────────────────────────
        ok, plog = await _compile_playwright(tex_content, tmpdir, timeout_sec)
        if ok:
            with open(pdf_path, "rb") as f:
                pdf_bytes = f.read()
            return CompileResult(
                job_id=job_id,
                status="fallback",
                pdf_b64=base64.b64encode(pdf_bytes).decode("ascii"),
                error="LaTeX compilation failed; this is a plain-text fallback PDF.",
                compiler="puppeteer",
                duration_ms=int((time.perf_counter() - t_start) * 1000),
                latex_log=_extract_errors(last_log),
            )

        # ── All compilers failed ──────────────────────────────────────────────
        errors = _extract_errors(last_log)
        return CompileResult(
            job_id=job_id,
            status="error",
            pdf_b64=None,
            error=errors or "All LaTeX compilers failed. Check the LaTeX source for errors.",
            compiler=None,
            duration_ms=int((time.perf_counter() - t_start) * 1000),
            latex_log=last_log[:2048],
        )


def _extract_errors(log: str) -> str:
    """Extract ! error lines from LaTeX log for inline editor display."""
    lines = log.splitlines()
    errors = [l.strip() for l in lines if l.strip().startswith("!")]
    return "\n".join(errors[:10]) if errors else log[:500]


# ─── Worker Event Loop ────────────────────────────────────────────────────────
async def worker_loop() -> None:
    """
    Main worker loop. Reads jobs from the Redis Stream, compiles them,
    stores results, and ACKs. Runs indefinitely until killed.

    Retry logic: on first failure → requeue with retry_count+1.
                 on second failure → store dead_letter result.
    """
    print(f"[LaTeX Worker] Starting — consumer={CONSUMER_NAME}", flush=True)
    await ensure_stream_and_group()
    r = await get_redis()

    cleanup_counter = 0

    while True:
        try:
            # XREADGROUP: block up to 5s waiting for a new message
            messages = await r.xreadgroup(
                CONSUMER_GROUP,
                CONSUMER_NAME,
                {STREAM_KEY: ">"},   # ">" = only new messages not yet delivered
                count=1,
                block=5000,
            )

            if not messages:
                # No new messages — attempt to reclaim abandoned jobs every 6 polls
                cleanup_counter += 1
                if cleanup_counter >= 6:
                    reclaimed = await reclaim_abandoned_jobs()
                    if reclaimed:
                        print(f"[Worker] Reclaimed {reclaimed} abandoned jobs", flush=True)
                    cleanup_counter = 0
                continue

            for stream_key, entries in messages:
                for entry_id, fields in entries:
                    job_id      = fields.get("job_id", "unknown")
                    tex_b64     = fields.get("tex_b64", "")
                    timeout_sec = int(fields.get("timeout_sec", 10))
                    retry_count = int(fields.get("retry_count", 0))

                    try:
                        tex_content = base64.b64decode(tex_b64).decode("utf-8")
                    except Exception:
                        # Corrupt message — ACK and skip
                        await r.xack(STREAM_KEY, CONSUMER_GROUP, entry_id)
                        continue

                    print(f"[Worker] Compiling job={job_id} retry={retry_count}", flush=True)

                    result = await compile_job(job_id, tex_content, timeout_sec)

                    if result.status == "error" and retry_count < RETRY_LIMIT:
                        # Requeue with incremented retry_count
                        tex_b64_requeue = base64.b64encode(
                            tex_content.encode("utf-8")
                        ).decode("ascii")
                        await r.xadd(
                            STREAM_KEY,
                            {
                                "job_id":      job_id,
                                "tex_b64":     tex_b64_requeue,
                                "submitted":   fields.get("submitted", ""),
                                "timeout_sec": str(timeout_sec),
                                "retry_count": str(retry_count + 1),
                            },
                        )
                        print(f"[Worker] Requeued job={job_id} (retry {retry_count + 1})", flush=True)
                    else:
                        if result.status == "error" and retry_count >= RETRY_LIMIT:
                            result.status = "dead_letter"
                        await store_result(result)
                        print(
                            f"[Worker] Done job={job_id} status={result.status} "
                            f"compiler={result.compiler} duration={result.duration_ms}ms",
                            flush=True,
                        )

                    # ACK: remove from PEL — job is done (success or dead_letter)
                    await r.xack(STREAM_KEY, CONSUMER_GROUP, entry_id)

        except KeyboardInterrupt:
            print("[Worker] Shutting down.", flush=True)
            break
        except Exception as e:
            print(f"[Worker] Unexpected error: {e}", flush=True)
            await asyncio.sleep(1)


if __name__ == "__main__":
    asyncio.run(worker_loop())
