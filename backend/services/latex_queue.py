"""
LaTeX Compile Queue — Redis Streams-based async job management.

Architecture Decision (ADR-002-A): Redis Streams over Redis Lists
─────────────────────────────────────────────────────────────────
Redis Lists (LPUSH/BRPOP) are simple but have no consumer group support,
no ACK mechanism, and no dead-letter queue. If a worker crashes mid-job,
the message is lost. Redis Streams (XADD/XREADGROUP) solve all three:

  - Consumer groups: multiple workers, each job delivered to exactly one
  - ACK (XACK): job only considered done after explicit acknowledgement
  - PEL (Pending Entry List): unACKed jobs become retryable after timeout
  - Persistence: stream survives process restart (unlike in-memory queues)

Stream schema:
  STREAM KEY:    latex:compile:jobs
  RESULT PREFIX: latex:compile:result:{job_id}
  RESULT TTL:    300 seconds (5 min — enough for client to fetch)

Job message fields:
  job_id      UUID4
  tex_content Base64-encoded LaTeX source (to survive stream serialization)
  submitted   ISO timestamp
  timeout_sec 10 (from spec)
  retry_count Current retry attempt (0 = first attempt)
"""

from __future__ import annotations

import asyncio
import base64
import json
import os
import time
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional

# ─── Redis client — optional dependency, degrade gracefully ──────────────────
try:
    import redis.asyncio as aioredis
    REDIS_AVAILABLE = True
except ImportError:
    REDIS_AVAILABLE = False

REDIS_URL        = os.getenv("REDIS_URL", "redis://localhost:6379/0")
STREAM_KEY       = "latex:compile:jobs"
CONSUMER_GROUP   = "latex_workers"
CONSUMER_NAME    = f"worker_{os.getpid()}"
RESULT_PREFIX    = "latex:compile:result:"
RESULT_TTL_SEC   = 300    # 5 minutes
JOB_TIMEOUT_SEC  = 10     # from spec: worker.timeout_sec
RETRY_LIMIT      = 1      # from spec: worker.retry = 1 (one retry)
CLAIM_AFTER_MS   = 15_000 # reclaim PEL entries idle >15s (dead worker recovery)
MAX_STREAM_LEN   = 1_000  # MAXLEN — prevent unbounded stream growth


@dataclass
class CompileJob:
    job_id:      str
    tex_content: str          # raw LaTeX source (NOT base64 here — encoded on write)
    submitted:   str
    timeout_sec: int = JOB_TIMEOUT_SEC
    retry_count: int = 0


@dataclass
class CompileResult:
    job_id:     str
    status:     str           # "success" | "error" | "timeout" | "fallback"
    pdf_b64:    Optional[str] # base64-encoded PDF bytes (on success)
    error:      Optional[str] # error message (on failure)
    compiler:   Optional[str] # "tectonic" | "pdflatex" | "puppeteer"
    duration_ms: int
    latex_log:  Optional[str] # first 2KB of compiler log (errors/warnings)
    # Optional extra fields — populated by pdf_to_latex pipeline only
    tex_content:   Optional[str] = None  # raw LaTeX source (PDF-to-LaTeX jobs)
    template_name: Optional[str] = None  # matched template (PDF-to-LaTeX jobs)


# ─── Module-level Redis client (shared, lazy-init) ───────────────────────────
_redis_client: Optional[object] = None


async def get_redis() -> object:
    global _redis_client
    if _redis_client is None:
        if not REDIS_AVAILABLE:
            raise RuntimeError(
                "redis package not installed. "
                "Run: pip install 'redis[asyncio]>=5.0'"
            )
        _redis_client = aioredis.from_url(
            REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=5,
            socket_timeout=5,
            retry_on_timeout=True,
        )
    return _redis_client


# ─── Stream / Consumer Group Setup ────────────────────────────────────────────
async def ensure_stream_and_group() -> None:
    """
    Idempotently create the stream and consumer group.
    Call once at application startup.
    MKSTREAM: creates the stream key if it doesn't exist.
    """
    r = await get_redis()
    try:
        await r.xgroup_create(STREAM_KEY, CONSUMER_GROUP, id="0", mkstream=True)
    except Exception as e:
        # BUSYGROUP = already exists — that's fine
        if "BUSYGROUP" not in str(e):
            raise


# ─── Job Submission ───────────────────────────────────────────────────────────
async def submit_job(tex_content: str) -> str:
    """
    Submit a LaTeX compile job to the Redis Stream.
    Returns the job_id (UUID4 string).

    The tex_content is base64-encoded before writing to Redis because
    stream values must be strings and raw LaTeX may contain binary escapes.
    """
    r = await get_redis()
    job_id = str(uuid.uuid4())
    tex_b64 = base64.b64encode(tex_content.encode("utf-8")).decode("ascii")

    await r.xadd(
        STREAM_KEY,
        {
            "job_id":      job_id,
            "tex_b64":     tex_b64,
            "submitted":   datetime.now(timezone.utc).isoformat(),
            "timeout_sec": str(JOB_TIMEOUT_SEC),
            "retry_count": "0",
        },
        maxlen=MAX_STREAM_LEN,
        approximate=True,  # ~ operator: faster, allows slight overrun
    )
    return job_id


# ─── Result Storage ───────────────────────────────────────────────────────────
async def store_result(result: CompileResult) -> None:
    """Store compile result in Redis with TTL. Workers call this on completion."""
    r = await get_redis()
    key = RESULT_PREFIX + result.job_id
    data = {
        "status":        result.status,
        "pdf_b64":       result.pdf_b64 or "",
        "error":         result.error or "",
        "compiler":      result.compiler or "",
        "duration_ms":   str(result.duration_ms),
        "latex_log":     result.latex_log or "",
        "tex_content":   result.tex_content or "",
        "template_name": result.template_name or "",
    }
    await r.hset(key, mapping=data)
    await r.expire(key, RESULT_TTL_SEC)


async def get_result(job_id: str) -> Optional[CompileResult]:
    """
    Poll for a job result. Returns None if not ready yet.
    Callers should poll with exponential backoff, or use the WebSocket.
    """
    r = await get_redis()
    key = RESULT_PREFIX + job_id
    data = await r.hgetall(key)
    if not data:
        return None
    return CompileResult(
        job_id=job_id,
        status=data.get("status", "error"),
        pdf_b64=data.get("pdf_b64") or None,
        error=data.get("error") or None,
        compiler=data.get("compiler") or None,
        duration_ms=int(data.get("duration_ms", 0)),
        latex_log=data.get("latex_log") or None,
        tex_content=data.get("tex_content") or None,
        template_name=data.get("template_name") or None,
    )


async def wait_for_result(
    job_id: str,
    timeout_sec: float = 12.0,
    poll_interval: float = 0.25,
) -> Optional[CompileResult]:
    """
    Poll get_result until available or timeout.
    Used by the WebSocket handler to push result to client.
    """
    deadline = time.monotonic() + timeout_sec
    while time.monotonic() < deadline:
        try:
            result = await get_result(job_id)
        except Exception:
            # Redis temporarily unavailable — keep polling until timeout
            await asyncio.sleep(poll_interval)
            continue
        if result is not None:
            return result
        await asyncio.sleep(poll_interval)
    return None


# ─── Dead-Letter / Recovery ───────────────────────────────────────────────────
async def reclaim_abandoned_jobs() -> int:
    """
    Reclaim jobs in the Pending Entry List (PEL) that have been idle
    for more than CLAIM_AFTER_MS. This handles worker crash recovery.

    Call from a periodic background task (every 30s).
    Returns number of reclaimed jobs.
    """
    r = await get_redis()
    # XAUTOCLAIM: atomically transfers idle PEL entries to this consumer
    try:
        result = await r.xautoclaim(
            STREAM_KEY,
            CONSUMER_GROUP,
            CONSUMER_NAME,
            min_idle_time=CLAIM_AFTER_MS,
            start_id="0-0",
            count=10,
        )
        reclaimed = result[1] if isinstance(result, (list, tuple)) else []
        return len(reclaimed)
    except Exception:
        return 0
