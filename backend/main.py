from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from dotenv import load_dotenv
import os

load_dotenv()

from routes.generate   import router as generate_router
from routes.parse      import router as parse_router
from routes.export     import router as export_router
from routes.enhance    import router as enhance_router
from routes.match      import router as match_router
from routes.quick_ats    import router as quick_ats_router
from routes.latex_editor import router as latex_editor_router
from routes.pdf_to_latex import router as pdf_to_latex_router
from routes.cover_letter import router as cover_letter_router
from routes.feedback     import router as feedback_router

from middleware.security      import SecurityMiddleware
from middleware.observability import ObservabilityMiddleware, metrics_response

app = FastAPI(
    title="ResumeForge API",
    description="LaTeX resume builder — zero external API dependencies",
    version="3.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

_ALLOWED_ORIGINS = [
    # Production Netlify site
    "https://resumeforge-kj.netlify.app",
    # www variant (just in case a custom domain is added)
    "https://www.resumeforge-kj.netlify.app",
    # Local development
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]

# Allow all Netlify preview-deploy subdomains at runtime via regex
_ALLOW_ORIGIN_REGEX = r"https://[a-z0-9\-]+--resumeforge-kj\.netlify\.app"

# ─── Middleware stack (outermost first → innermost last) ──────────────────────
# 1. GZip: compress responses ≥ 1KB (spec: performance — reduces API payload size)
app.add_middleware(GZipMiddleware, minimum_size=1024)

# 2. Observability: log every request, emit metrics, inject request IDs
app.add_middleware(ObservabilityMiddleware, service_name="resumeforge-api")

# 3. Security: add security headers, sanitize inputs, enforce body size cap
app.add_middleware(SecurityMiddleware, force_https=bool(os.getenv("FORCE_HTTPS")))

# 3. CORS: allow configured origins (must be innermost after security)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_origin_regex=_ALLOW_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Length", "X-Request-Id", "X-Duration-Ms"],
)

# ─── Routers ──────────────────────────────────────────────────────────────────
app.include_router(generate_router,     prefix="/api", tags=["Resume"])
app.include_router(parse_router,        prefix="/api", tags=["Parse"])
app.include_router(export_router,       prefix="/api", tags=["Export"])
app.include_router(enhance_router,      prefix="/api", tags=["Enhance"])
app.include_router(match_router,        prefix="/api", tags=["Match"])
app.include_router(quick_ats_router,    prefix="/api", tags=["QuickATS"])
app.include_router(latex_editor_router, prefix="/api", tags=["LaTeXEditor"])
app.include_router(pdf_to_latex_router, prefix="/api", tags=["PdfToLatex"])
app.include_router(cover_letter_router, prefix="/api", tags=["CoverLetter"])
app.include_router(feedback_router,     prefix="/api", tags=["Feedback"])


# ─── Observability endpoints ──────────────────────────────────────────────────
@app.get("/metrics", include_in_schema=False)
async def prometheus_metrics():
    """Prometheus scrape endpoint. Scraped by k8s ServiceMonitor."""
    return metrics_response()


# ─── Startup ──────────────────────────────────────────────────────────────────
@app.on_event("startup")
async def _startup():
    """
    Pre-load the SBERT model and build the TF-IDF corpus matrix at startup.
    Wrapped in try/except so a failed warmup (OOM, network error on free tier)
    never prevents uvicorn from binding — the server still starts and serves
    requests; SBERT scoring gracefully degrades to TF-IDF-only on first call.
    """
    import asyncio
    import logging
    from concurrent.futures import ThreadPoolExecutor
    logger = logging.getLogger("resumeforge.startup")
    try:
        from services.quick_ats_service import startup_warmup
        loop = asyncio.get_running_loop()
        executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix="startup")
        await loop.run_in_executor(executor, startup_warmup)
        executor.shutdown(wait=False)
        logger.info("Startup warmup complete.")
    except Exception as exc:
        logger.warning("Startup warmup failed (degraded mode): %s", exc)


# ─── Core endpoints ───────────────────────────────────────────────────────────
@app.api_route("/", methods=["GET", "HEAD"])
async def root():
    return {"status": "ok", "service": "ResumeForge API v3.0"}


@app.api_route("/health", methods=["GET", "HEAD"])
async def health():
    """Health-check with Redis connectivity status."""
    redis_status = "unconfigured"
    try:
        from services.latex_queue import get_redis, REDIS_AVAILABLE
        if REDIS_AVAILABLE:
            r = await get_redis()
            await r.ping()
            redis_status = "connected"
        else:
            redis_status = "unavailable (redis package missing)"
    except Exception as exc:
        redis_status = f"error: {exc}"

    gemini_key_set = bool(os.getenv("GEMINI_API_KEY", ""))

    return {
        "status":     "ok",
        "service":    "ResumeForge API v3.0",
        "redis":      redis_status,
        "gemini":     "configured" if gemini_key_set else "missing — AI features degraded",
    }
