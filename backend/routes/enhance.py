"""
AI-powered bullet point enhancement route.

Endpoints
---------
POST /enhance-bullet   — enhance a single bullet
POST /enhance-bullets  — batch-enhance a list of bullets

AI path  : Google Gemini (same client / model list used by parse_service).
Fallback : local rule-based enhancement (always available, used when Gemini
           is unavailable or returns an error).
"""

import os
import re
from typing import List

from dotenv import load_dotenv
from fastapi import APIRouter
from pydantic import BaseModel

load_dotenv()

router = APIRouter()

# ── Gemini initialisation (mirrors parse_service.py exactly) ─────────────────
_gemini_client = None
GEMINI_AVAILABLE = False
try:
    from google import genai as _genai          # type: ignore
    _gemini_key = os.getenv("GEMINI_API_KEY", "")
    if _gemini_key:
        _gemini_client = _genai.Client(api_key=_gemini_key)
        GEMINI_AVAILABLE = True
except Exception:
    pass

# Model fallback order — try each until one responds successfully
_GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
]

_GEMINI_TIMEOUT = 10  # seconds

# ── Local rule-based fallback ─────────────────────────────────────────────────
ACTION_VERBS = [
    "Developed", "Built", "Implemented", "Designed", "Optimized",
    "Delivered", "Led", "Created", "Automated", "Improved",
    "Reduced", "Increased", "Launched", "Architected", "Streamlined",
]

_LEADING_PRONOUN_RE = re.compile(
    r"^(I|We|My|Our)\s+",
    re.IGNORECASE,
)

_ACTION_VERB_SET = {v.lower() for v in ACTION_VERBS}


def _starts_with_action_verb(text: str) -> bool:
    """Return True if the bullet's first word is a known action verb."""
    first_word = text.split()[0] if text.split() else ""
    return first_word.lower() in _ACTION_VERB_SET


def enhance_locally(bullet: str) -> str:
    """
    Rule-based bullet enhancement:
      1. Strip leading pronouns (I / We / My / Our).
      2. Capitalise the first letter.
      3. If the result does not start with a known action verb,
         prepend "Developed " and lowercase the first char of the rest.
    """
    cleaned = bullet.strip()

    # 1. Remove leading pronouns iteratively (handles "My We …" edge cases)
    while _LEADING_PRONOUN_RE.match(cleaned):
        cleaned = _LEADING_PRONOUN_RE.sub("", cleaned).strip()

    if not cleaned:
        return bullet.strip()

    # 2. Capitalise first letter
    cleaned = cleaned[0].upper() + cleaned[1:]

    # 3. Prepend action verb if missing
    if not _starts_with_action_verb(cleaned):
        rest = cleaned[0].lower() + cleaned[1:]
        cleaned = f"Developed {rest}"

    return cleaned


# ── Gemini helper ─────────────────────────────────────────────────────────────

def _build_prompt(bullet: str, job_title: str, context: str) -> str:
    role_part = f"for a {job_title} role" if job_title.strip() else "for a professional resume"
    ctx_part = f" Context: {context.strip()}." if context.strip() else ""
    return (
        f"You are a resume expert.{ctx_part} "
        f"Improve this bullet point {role_part}. "
        "Rules: start with a strong action verb, quantify impact if possible, "
        "remove pronouns (I/we/my), make it concise (10-25 words), "
        "no trailing period needed. "
        "Return ONLY the improved bullet, nothing else. "
        f"Original: {bullet}"
    )


def _enhance_with_gemini(bullet: str, job_title: str, context: str) -> str | None:
    """
    Try each model in _GEMINI_MODELS in order.
    Returns the enhanced text on success, None on failure / timeout.
    """
    if not GEMINI_AVAILABLE or _gemini_client is None:
        return None

    prompt = _build_prompt(bullet, job_title, context)

    for model in _GEMINI_MODELS:
        try:
            response = _gemini_client.models.generate_content(
                model=model,
                contents=prompt,
            )
            text = (response.text or "").strip()
            if text:
                return text
        except Exception:
            continue  # try next model

    return None


# ── Request / Response models ─────────────────────────────────────────────────

class BulletEnhanceRequest(BaseModel):
    bullet: str
    job_title: str = ""
    context: str = ""  # optional: company / role context


class BulletEnhanceResponse(BaseModel):
    enhanced: str
    source: str  # "ai" | "local"


class BulletsBatchRequest(BaseModel):
    bullets: List[str]
    job_title: str = ""


class BulletsBatchResult(BaseModel):
    original: str
    enhanced: str
    source: str


class BulletsBatchResponse(BaseModel):
    results: List[BulletsBatchResult]


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/enhance-bullet", response_model=BulletEnhanceResponse)
async def enhance_bullet(request: BulletEnhanceRequest) -> BulletEnhanceResponse:
    """
    Enhance a single resume bullet point using Gemini AI when available,
    with a local rule-based fallback if AI is unavailable or fails.
    """
    bullet = request.bullet.strip()
    if not bullet:
        return BulletEnhanceResponse(enhanced="", source="local")

    # AI path
    ai_result = _enhance_with_gemini(bullet, request.job_title, request.context)
    if ai_result:
        return BulletEnhanceResponse(enhanced=ai_result, source="ai")

    # Local fallback
    return BulletEnhanceResponse(
        enhanced=enhance_locally(bullet),
        source="local",
    )


@router.post("/enhance-bullets", response_model=BulletsBatchResponse)
async def enhance_bullets(request: BulletsBatchRequest) -> BulletsBatchResponse:
    """
    Batch-enhance a list of resume bullet points.

    Uses local enhancement for all bullets when Gemini is unavailable to
    avoid rate-limit pressure from large batches.  When Gemini is available,
    each bullet is enhanced independently (AI path with per-item fallback).
    """
    results: List[BulletsBatchResult] = []

    for raw_bullet in request.bullets:
        bullet = raw_bullet.strip()
        if not bullet:
            results.append(
                BulletsBatchResult(original=raw_bullet, enhanced="", source="local")
            )
            continue

        if GEMINI_AVAILABLE:
            ai_result = _enhance_with_gemini(bullet, request.job_title, context="")
            if ai_result:
                results.append(
                    BulletsBatchResult(original=raw_bullet, enhanced=ai_result, source="ai")
                )
                continue

        # Local fallback (Gemini unavailable or failed for this item)
        results.append(
            BulletsBatchResult(
                original=raw_bullet,
                enhanced=enhance_locally(bullet),
                source="local",
            )
        )

    return BulletsBatchResponse(results=results)
