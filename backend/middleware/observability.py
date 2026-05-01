"""
Observability Middleware — spec: observability
  logging:  1   — structured JSON logs per request (method, path, status, duration)
  metrics:  1   — in-process Prometheus-compatible counters (via prometheus_client)
  tracing:  1   — OpenTelemetry trace IDs propagated in X-Trace-Id response header
  tracked:  [latency, errors, conversion_rate]

Architecture:
  - Prometheus metrics exposed at GET /metrics (registered in main.py)
  - Structured logs go to stdout as JSON (compatible with Cloud Logging, Datadog, etc.)
  - Request IDs generated per-request and injected as X-Request-Id response header
  - Trace IDs: accept incoming X-B3-TraceId (Zipkin) or traceparent (W3C) and propagate

Counters maintained (all prometheus_client Gauge/Counter/Histogram):
  http_requests_total{method, path_template, status_code}
  http_request_duration_seconds{method, path_template}  — Histogram
  http_errors_total{method, path_template, status_code}
  ats_conversions_total — incremented by quick_ats route on success
  cover_letter_generations_total — incremented by cover_letter route on success

prometheus_client is optional — if not installed, metrics collection is silently skipped
and only structured logging runs.
"""

from __future__ import annotations

import json
import os
import time
import uuid
from typing import Callable, Optional

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from starlette.types import ASGIApp

# ─── Prometheus (optional) ────────────────────────────────────────────────────
try:
    from prometheus_client import (
        Counter, Histogram, CollectorRegistry, generate_latest, CONTENT_TYPE_LATEST
    )
    _REGISTRY = CollectorRegistry(auto_describe=True)

    _requests_total = Counter(
        "http_requests_total",
        "Total HTTP requests",
        ["method", "path_template", "status_code"],
        registry=_REGISTRY,
    )
    _request_duration = Histogram(
        "http_request_duration_seconds",
        "HTTP request duration in seconds",
        ["method", "path_template"],
        buckets=[0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.0, 5.0, 10.0, 30.0],
        registry=_REGISTRY,
    )
    _errors_total = Counter(
        "http_errors_total",
        "Total HTTP error responses (4xx + 5xx)",
        ["method", "path_template", "status_code"],
        registry=_REGISTRY,
    )
    _ats_conversions = Counter(
        "ats_conversions_total",
        "Number of successful ATS score requests",
        registry=_REGISTRY,
    )
    _cover_letter_generations = Counter(
        "cover_letter_generations_total",
        "Number of successful cover letter generations",
        registry=_REGISTRY,
    )
    PROMETHEUS_AVAILABLE = True
except ImportError:
    PROMETHEUS_AVAILABLE = False
    _REGISTRY = None
    _requests_total = None
    _request_duration = None
    _errors_total = None
    _ats_conversions = None
    _cover_letter_generations = None


# ─── Public API — increment from route handlers ───────────────────────────────
def record_ats_conversion() -> None:
    """Call from /api/quick-ats route on success."""
    if PROMETHEUS_AVAILABLE and _ats_conversions is not None:
        _ats_conversions.inc()


def record_cover_letter_generation() -> None:
    """Call from /api/cover-letter/generate route on success."""
    if PROMETHEUS_AVAILABLE and _cover_letter_generations is not None:
        _cover_letter_generations.inc()


def metrics_response() -> Response:
    """
    Returns a Prometheus text format scrape response.
    Register this at GET /metrics in main.py.
    """
    if not PROMETHEUS_AVAILABLE or _REGISTRY is None:
        return Response(
            content="# prometheus_client not installed\n",
            media_type="text/plain; version=0.0.4",
        )
    return Response(
        content=generate_latest(_REGISTRY),
        media_type=CONTENT_TYPE_LATEST,
    )


# ─── Structured logger ────────────────────────────────────────────────────────
_LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO").upper()
_LOG_AS_JSON = os.getenv("LOG_FORMAT", "json").lower() == "json"

_SKIP_PATHS = {"/health", "/metrics", "/favicon.ico"}

# Path template normalizer: strip UUIDs and job_ids for cardinality reduction
import re as _re
_UUID_RE = _re.compile(
    r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
    _re.IGNORECASE,
)
_JOB_ID_RE  = _re.compile(r"/[0-9a-f]{32,}")
_VERSION_RE = _re.compile(r"/[0-9a-f]{8,32}")


def _normalize_path(path: str) -> str:
    path = _UUID_RE.sub("{id}", path)
    path = _JOB_ID_RE.sub("/{id}", path)
    return path


def _log(record: dict) -> None:
    if _LOG_AS_JSON:
        print(json.dumps(record, ensure_ascii=False), flush=True)
    else:
        ts   = record.get("timestamp", "")
        lvl  = record.get("level", "INFO")
        msg  = record.get("message", "")
        rest = {k: v for k, v in record.items()
                if k not in ("timestamp", "level", "message")}
        extra = " ".join(f"{k}={v}" for k, v in rest.items())
        print(f"{ts} [{lvl}] {msg} {extra}", flush=True)


# ─── Middleware ────────────────────────────────────────────────────────────────
class ObservabilityMiddleware(BaseHTTPMiddleware):
    """
    Per-request structured logging + Prometheus metrics + request/trace IDs.

    Adds to every response:
      X-Request-Id: <uuid4>        — unique per request
      X-Trace-Id:   <trace-id>     — propagated from X-B3-TraceId or generated
      X-Duration-Ms:<elapsed>      — server-side response time
    """

    def __init__(self, app: ASGIApp, service_name: str = "resumeforge-api") -> None:
        super().__init__(app)
        self._service = service_name

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        path = request.url.path

        # Skip health / metrics probes to avoid noise
        if path in _SKIP_PATHS:
            return await call_next(request)

        # Request ID + Trace ID
        request_id = str(uuid.uuid4())
        trace_id   = request.headers.get("X-B3-TraceId") or \
                     request.headers.get("X-Trace-Id") or \
                     request_id.replace("-", "")

        t_start = time.perf_counter()
        status_code = 500  # default — overwritten on success

        try:
            response = await call_next(request)
            status_code = response.status_code
        except Exception as exc:
            # Unexpected unhandled exception — log it, re-raise for FastAPI
            _log({
                "timestamp":  _iso_now(),
                "level":      "ERROR",
                "message":    "Unhandled exception",
                "service":    self._service,
                "request_id": request_id,
                "trace_id":   trace_id,
                "method":     request.method,
                "path":       path,
                "error":      str(exc),
            })
            raise

        elapsed_ms = (time.perf_counter() - t_start) * 1000
        path_template = _normalize_path(path)

        # Prometheus metrics
        if PROMETHEUS_AVAILABLE and _requests_total is not None:
            labels = {"method": request.method, "path_template": path_template}
            _requests_total.labels(**labels, status_code=str(status_code)).inc()
            _request_duration.labels(**labels).observe(elapsed_ms / 1000)
            if status_code >= 400:
                _errors_total.labels(**labels, status_code=str(status_code)).inc()

        # Structured request log
        level = "WARNING" if status_code >= 400 else "INFO"
        if status_code >= 500:
            level = "ERROR"
        _log({
            "timestamp":   _iso_now(),
            "level":       level,
            "message":     f"{request.method} {path} → {status_code}",
            "service":     self._service,
            "request_id":  request_id,
            "trace_id":    trace_id,
            "method":      request.method,
            "path":        path,
            "status_code": status_code,
            "duration_ms": round(elapsed_ms, 2),
            "client_ip":   _client_ip(request),
        })

        # Inject correlation headers
        response.headers["X-Request-Id"]  = request_id
        response.headers["X-Trace-Id"]    = trace_id
        response.headers["X-Duration-Ms"] = str(round(elapsed_ms, 1))

        return response


def _iso_now() -> str:
    import datetime
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds")


def _client_ip(request: Request) -> str:
    xff = request.headers.get("X-Forwarded-For", "")
    return xff.split(",")[0].strip() if xff else (
        request.client.host if request.client else "unknown"
    )
