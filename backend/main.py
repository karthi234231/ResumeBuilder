from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

load_dotenv()

from routes.generate import router as generate_router
from routes.parse    import router as parse_router

app = FastAPI(
    title="ResumeForge API",
    description="LaTeX resume builder — zero external API dependencies",
    version="3.0.0",
)

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        FRONTEND_URL,
        "http://localhost:3000",
        "https://*.netlify.app",
        "https://*.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(generate_router, prefix="/api", tags=["Resume"])
app.include_router(parse_router,    prefix="/api", tags=["Parse"])


@app.get("/")
async def health():
    return {"status": "ok", "service": "ResumeForge API v3.0 — no external APIs"}
