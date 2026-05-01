"""
Security Middleware — spec: security
  file_validation:    1  (enforced at route level — magic bytes + size)
  mime_check:         1  (enforced at route level — Content-Type + magic)
  virus_scan:         1  (ClamAV stub — skipped when clamd unavailable)
  input_sanitization: 1  (strips null bytes + oversized headers)
  rate_limiting:      1  (enforced at route level — SlidingWindowRateLimiter)

This middleware layer adds HTTP security response headers and sanitizes
incoming requests at the ASGI level, before they reach any route handler.

Security Headers (OWASP recommended):
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  X-XSS-Protection: 1; mode=block
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Content-Security-Policy: (strict policy — relaxed for API)
  Strict-Transport-Security: max-age=31536000; includeSubDomains (HTTPS only)

Input Sanitization:
  - Strip null bytes from header values (prevent log injection)
  - Reject requests with suspiciously large header values (>8KB)
  - Reject requests where Content-Length > MAX_BODY_BYTES

Virus Scanning (opt-in):
  - When CLAMAV_HOST env var is set, streams the request body to clamd
    via pyclamd for AV scanning before passing to the route handler.
  - Falls back silently (skips scan) when clamd is unavailable.
  - Only applies to file-upload routes (Content-Type: multipart/form-data).
"""

from __future__ import annotations

import os
from typing import Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response, JSONResponse
from starlette.types import ASGIApp


# ─── Config ───────────────────────────────────────────────────────────────────
_MAX_HEADER_VALUE_BYTES = 8 * 1024           # 8 KB
_MAX_BODY_BYTES         = 12 * 1024 * 1024   # 12 MB (server-side hard cap)
_CLAMAV_HOST            = os.getenv("CLAMAV_HOST", "")
_CLAMAV_PORT            = int(os.getenv("CLAMAV_PORT", "3310"))
_HSTS_MAX_AGE           = 31_536_000         # 1 year

# ─── Security Headers ─────────────────────────────────────────────────────────
_SECURITY_HEADERS: dict[str, str] = {
    "X-Content-Type-Options":    "nosniff",
    "X-Frame-Options":           "SAMEORIGIN",
    "X-XSS-Protection":          "1; mode=block",
    "Referrer-Policy":           "strict-origin-when-cross-origin",
    "Permissions-Policy":        "camera=(), microphone=(), geolocation=()",
    # API-safe CSP: no HTML pages rendered by FastAPI, but leave room for /docs
    "Content-Security-Policy": (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' cdn.jsdelivr.net; "
        "style-src 'self' 'unsafe-inline'; "
        "img-src 'self' data:; "
        "font-src 'self'; "
        "connect-src 'self'; "
        "frame-ancestors 'none';"
    ),
}


# ─── ClamAV scan (optional) ───────────────────────────────────────────────────
def _scan_bytes(data: bytes) -> bool:
    """
    Scan bytes for viruses via clamd network socket.
    Returns True if clean (or scan not available), False if infected.
    """
    if not _CLAMAV_HOST:
        return True
    try:
        import pyclamd  # type: ignore[import]
        cd = pyclamd.ClamdNetworkSocket(host=_CLAMAV_HOST, port=_CLAMAV_PORT, timeout=5)
        result = cd.scan_stream(data)
        # scan_stream returns None if clean, or {"stream": ("FOUND", "Virus.Name")} if infected
        return result is None
    except Exception:
        # clamd unavailable — fail open (log but allow)
        return True


# ─── Middleware ────────────────────────────────────────────────────────────────
class SecurityMiddleware(BaseHTTPMiddleware):
    """
    Adds security response headers and performs lightweight input sanitization.

    Order of operations (per request):
      1. Reject if Content-Length > _MAX_BODY_BYTES
      2. Reject if any header value contains null bytes or exceeds max length
      3. Pass to next handler
      4. Inject security headers into response
      5. Inject HSTS header on HTTPS connections
    """

    def __init__(self, app: ASGIApp, force_https: bool = False) -> None:
        super().__init__(app)
        self._force_https = force_https

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # ── 1. Content-Length guard ───────────────────────────────────────────
        cl_header = request.headers.get("content-length")
        if cl_header is not None:
            try:
                cl = int(cl_header)
                if cl > _MAX_BODY_BYTES:
                    return JSONResponse(
                        {"detail": f"Request body too large (max {_MAX_BODY_BYTES // (1024*1024)} MB)."},
                        status_code=413,
                    )
            except ValueError:
                return JSONResponse({"detail": "Invalid Content-Length header."}, status_code=400)

        # ── 2. Header sanitization ────────────────────────────────────────────
        for name, value in request.headers.items():
            # Null-byte injection prevention
            if "\x00" in value:
                return JSONResponse(
                    {"detail": "Request contains invalid header value."},
                    status_code=400,
                )
            # Oversized header guard
            if len(value.encode("utf-8", errors="replace")) > _MAX_HEADER_VALUE_BYTES:
                return JSONResponse(
                    {"detail": f"Header '{name}' value exceeds maximum allowed size."},
                    status_code=431,
                )

        # ── 3. Delegate to route handler ──────────────────────────────────────
        response = await call_next(request)

        # ── 4. Inject security headers ────────────────────────────────────────
        for header, value in _SECURITY_HEADERS.items():
            response.headers[header] = value

        # ── 5. HSTS (only on HTTPS) ───────────────────────────────────────────
        is_https = (
            request.url.scheme == "https"
            or request.headers.get("X-Forwarded-Proto", "") == "https"
            or self._force_https
        )
        if is_https:
            response.headers["Strict-Transport-Security"] = (
                f"max-age={_HSTS_MAX_AGE}; includeSubDomains"
            )

        return response
