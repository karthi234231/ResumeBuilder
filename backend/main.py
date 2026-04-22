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

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://resumeforge-kj.netlify.app",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(generate_router, prefix="/api", tags=["Resume"])
app.include_router(parse_router,    prefix="/api", tags=["Parse"])
app.include_router(export_router,   prefix="/api", tags=["Export"])
app.include_router(enhance_router,  prefix="/api", tags=["Enhance"])
app.include_router(match_router,    prefix="/api", tags=["Match"])


@app.get("/")
async def health():
    return {"status": "ok", "service": "ResumeForge API v3.0"}
