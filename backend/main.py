from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

load_dotenv()

from routes.generate import router as generate_router
from routes.parse    import router as parse_router
from routes.export   import router as export_router
from routes.enhance  import router as enhance_router
from routes.match    import router as match_router

app = FastAPI(
    title="ResumeForge API",
    description="LaTeX resume builder — zero external API dependencies",
    version="3.0.0",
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

app.add_middleware(
    CORSMiddleware,
    allow_origins=_ALLOWED_ORIGINS,
    allow_origin_regex=_ALLOW_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition", "Content-Length"],
)

app.include_router(generate_router, prefix="/api", tags=["Resume"])
app.include_router(parse_router,    prefix="/api", tags=["Parse"])
app.include_router(export_router,   prefix="/api", tags=["Export"])
app.include_router(enhance_router,  prefix="/api", tags=["Enhance"])
app.include_router(match_router,    prefix="/api", tags=["Match"])


@app.get("/")
async def root():
    return {"status": "ok", "service": "ResumeForge API v3.0"}


@app.get("/health")
async def health():
    """Dedicated health-check endpoint for uptime monitors (e.g. UptimeRobot, Render)."""
    return {"status": "ok", "service": "ResumeForge API v3.0"}
