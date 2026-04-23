"""
AI-powered bullet point enhancement route.

Endpoints
---------
POST /enhance-bullet              — enhance a single bullet (AI → local fallback)
POST /enhance-bullets             — batch-enhance a list of bullets
POST /enhance-bullet/alternatives — return 3 distinct enhancement alternatives

AI path  : Google Gemini (same client / model list used by parse_service).
Fallback : local rule-based enhancement (always available, used when Gemini
           is unavailable or returns an error).
"""

import asyncio
import os
import re
import random
from concurrent.futures import ThreadPoolExecutor
from typing import List, Optional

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

_GEMINI_TIMEOUT = 15.0  # seconds — enforced via asyncio.wait_for in async routes
_gemini_executor = ThreadPoolExecutor(max_workers=4, thread_name_prefix="gemini-enhance")

# ── Response-cleaning helpers ─────────────────────────────────────────────────

# Strip common AI response artifacts from Gemini output
_RESPONSE_CLEAN_PREFIXES = re.compile(
    r"^("
    r"here\s+(is|are)\s+(the\s+)?(improved|enhanced|rewritten|revised|updated)?\s*(bullet\s*(point)?)?[:\-–]?\s*|"
    r"(improved|enhanced|rewritten|revised|updated)\s*[:\-–]\s*|"
    r"bullet\s*point[:\-–]\s*|"
    r"result[:\-–]\s*|"
    r"output[:\-–]\s*"
    r")",
    re.IGNORECASE,
)

_RESPONSE_CLEAN_BULLETS = re.compile(r"^[•\-–—▪]\s*")
_RESPONSE_CLEAN_ASTERISKS = re.compile(r"\*+")
_RESPONSE_CLEAN_QUOTES = re.compile(r'^["\']|["\']$')


def _clean_ai_response(raw: str) -> str:
    """
    Strip AI response noise: explanatory prefixes, bullet markers, markdown
    asterisks, wrapping quotes, and any explanatory text after the first line.
    """
    # Take only the first non-empty line (discard explanations)
    lines = [ln.strip() for ln in raw.strip().splitlines() if ln.strip()]
    if not lines:
        return ""
    text = lines[0]

    # Remove common verbose prefixes ("Here is the improved bullet: …")
    text = _RESPONSE_CLEAN_PREFIXES.sub("", text).strip()

    # Remove leading bullet markers
    text = _RESPONSE_CLEAN_BULLETS.sub("", text).strip()

    # Remove markdown asterisks (bold/italic markers)
    text = _RESPONSE_CLEAN_ASTERISKS.sub("", text).strip()

    # Remove wrapping quotes
    text = _RESPONSE_CLEAN_QUOTES.sub("", text).strip()

    # Remove trailing period (resume convention)
    text = text.rstrip(".")

    return text


# ── Local rule-based fallback ─────────────────────────────────────────────────

# Weak phrase → (replacement_verb_or_None, strip_regex)
# When the replacement verb is None, we let domain detection pick one.
_WEAK_PHRASE_MAP: list[tuple[re.Pattern, Optional[str]]] = [
    (re.compile(r"^(was\s+)?responsible\s+for\s+", re.I), None),
    (re.compile(r"^(was\s+)?involved\s+in\s+", re.I), None),
    (re.compile(r"^(was\s+)?tasked\s+with\s+", re.I), None),
    (re.compile(r"^(was\s+)?in\s+charge\s+of\s+", re.I), None),
    (re.compile(r"^part\s+of\s+(a\s+|the\s+)?", re.I), None),
    (re.compile(r"^worked\s+(on|with|in|for|towards)\s+", re.I), None),
    (re.compile(r"^helped\s+(to\s+|with\s+)?", re.I), None),
    (re.compile(r"^assisted\s+(in|with)?\s*", re.I), None),
    (re.compile(r"^participated\s+in\s+", re.I), None),
    (re.compile(r"^contributed\s+to\s+", re.I), None),
    (re.compile(r"^did\s+(the\s+)?", re.I), None),
    (re.compile(r"^made\s+(a\s+|the\s+)?", re.I), None),
    (re.compile(r"^tried\s+to\s+", re.I), None),
    (re.compile(r"^(attempted|managed)\s+to\s+", re.I), None),
    (re.compile(r"^handled\s+", re.I), None),
    (re.compile(r"^did\s+(some\s+)?work\s+(on|with)\s+", re.I), None),
    (re.compile(r"^(also\s+)?supported\s+(the\s+)?", re.I), None),
]

# Domain → 50+ curated strong action verbs
_DOMAIN_VERBS: dict[str, list[str]] = {
    "backend": [
        "Architected", "Engineered", "Implemented", "Developed", "Built",
        "Deployed", "Refactored", "Optimized", "Designed", "Integrated",
        "Automated", "Migrated", "Provisioned", "Scaled", "Secured",
        "Configured", "Containerized", "Orchestrated", "Profiled", "Benchmarked",
        "Instrumented", "Hardened", "Modularized", "Abstracted", "Exposed",
        "Streamlined", "Consolidated", "Restructured", "Accelerated", "Reduced",
        "Eliminated", "Resolved", "Diagnosed", "Monitored", "Upgraded",
        "Introduced", "Established", "Standardized", "Centralized", "Decoupled",
        "Extended", "Enhanced", "Launched", "Shipped", "Delivered",
        "Maintained", "Documented", "Debugged", "Stabilized", "Validated",
    ],
    "frontend": [
        "Designed", "Built", "Developed", "Crafted", "Implemented",
        "Architected", "Optimized", "Refactored", "Delivered", "Launched",
        "Revamped", "Modernized", "Migrated", "Integrated", "Introduced",
        "Improved", "Enhanced", "Accelerated", "Reduced", "Eliminated",
        "Automated", "Componentized", "Standardized", "Established", "Shipped",
        "Created", "Transformed", "Streamlined", "Consolidated", "Upgraded",
        "Overhauled", "Engineered", "Styled", "Composed", "Structured",
        "Prototyped", "Validated", "Resolved", "Debugged", "Maintained",
        "Tested", "Documented", "Extended", "Customized", "Animated",
        "Configured", "Containerized", "Deployed", "Profiled", "Benchmarked",
    ],
    "data": [
        "Analyzed", "Designed", "Engineered", "Built", "Developed",
        "Processed", "Transformed", "Optimized", "Automated", "Streamlined",
        "Reduced", "Improved", "Implemented", "Deployed", "Integrated",
        "Migrated", "Consolidated", "Modeled", "Validated", "Cleaned",
        "Orchestrated", "Scheduled", "Monitored", "Profiled", "Benchmarked",
        "Visualized", "Delivered", "Launched", "Established", "Standardized",
        "Accelerated", "Identified", "Extracted", "Loaded", "Ingested",
        "Aggregated", "Enriched", "Classified", "Predicted", "Trained",
        "Fine-tuned", "Evaluated", "Productionized", "Scaled", "Secured",
        "Documented", "Diagnosed", "Resolved", "Upgraded", "Shipped",
    ],
    "devops": [
        "Automated", "Deployed", "Provisioned", "Configured", "Orchestrated",
        "Containerized", "Scaled", "Monitored", "Secured", "Streamlined",
        "Reduced", "Accelerated", "Improved", "Implemented", "Integrated",
        "Migrated", "Upgraded", "Standardized", "Established", "Built",
        "Engineered", "Designed", "Architected", "Maintained", "Hardened",
        "Eliminated", "Resolved", "Diagnosed", "Profiled", "Benchmarked",
        "Centralized", "Decoupled", "Consolidated", "Launched", "Shipped",
        "Delivered", "Validated", "Documented", "Extended", "Enhanced",
        "Overhauled", "Restructured", "Introduced", "Modernized", "Refactored",
        "Parameterized", "Templated", "Packaged", "Released", "Versioned",
    ],
    "leadership": [
        "Led", "Mentored", "Spearheaded", "Drove", "Championed",
        "Facilitated", "Coordinated", "Delivered", "Achieved", "Established",
        "Launched", "Initiated", "Directed", "Managed", "Oversaw",
        "Aligned", "Influenced", "Partnered", "Collaborated", "Negotiated",
        "Prioritized", "Streamlined", "Transformed", "Accelerated", "Improved",
        "Reduced", "Increased", "Grew", "Scaled", "Built",
        "Recruited", "Onboarded", "Developed", "Coached", "Empowered",
        "Delegated", "Rallied", "Unified", "Presented", "Reported",
        "Analyzed", "Resolved", "Mitigated", "Planned", "Executed",
        "Strategized", "Defined", "Introduced", "Standardized", "Shipped",
    ],
    "testing": [
        "Automated", "Designed", "Implemented", "Built", "Developed",
        "Improved", "Reduced", "Increased", "Validated", "Verified",
        "Maintained", "Debugged", "Diagnosed", "Resolved", "Identified",
        "Eliminated", "Streamlined", "Standardized", "Established", "Introduced",
        "Deployed", "Integrated", "Monitored", "Profiled", "Benchmarked",
        "Accelerated", "Delivered", "Documented", "Extended", "Enhanced",
        "Refactored", "Migrated", "Upgraded", "Configured", "Orchestrated",
        "Executed", "Triaged", "Analyzed", "Reported", "Tracked",
        "Prevented", "Caught", "Covered", "Hardened", "Secured",
        "Parallelized", "Optimized", "Launched", "Shipped", "Collaborated",
    ],
    "general": [
        "Developed", "Built", "Designed", "Implemented", "Delivered",
        "Launched", "Improved", "Optimized", "Reduced", "Increased",
        "Automated", "Streamlined", "Engineered", "Architected", "Created",
        "Established", "Introduced", "Drove", "Led", "Collaborated",
        "Coordinated", "Achieved", "Resolved", "Maintained", "Upgraded",
        "Migrated", "Integrated", "Deployed", "Scaled", "Refactored",
        "Documented", "Validated", "Monitored", "Profiled", "Standardized",
        "Consolidated", "Overhauled", "Accelerated", "Shipped", "Executed",
        "Facilitated", "Championed", "Spearheaded", "Transformed", "Enhanced",
        "Extended", "Centralized", "Diagnosed", "Secured", "Benchmarked",
    ],
}

# All known action verbs (for "already starts with action verb" check)
_ALL_ACTION_VERBS: set[str] = {
    v.lower()
    for verbs in _DOMAIN_VERBS.values()
    for v in verbs
}

# Domain-detection keywords
_DOMAIN_KEYWORDS: dict[str, list[str]] = {
    "backend": [
        "api", "rest", "graphql", "grpc", "backend", "server", "microservice",
        "java", "spring", "python", "django", "flask", "fastapi", "node",
        "express", "database", "sql", "postgres", "mysql", "mongodb", "redis",
        "kafka", "rabbitmq", "cache", "endpoint", "authentication", "authorization",
    ],
    "frontend": [
        "react", "angular", "vue", "svelte", "nextjs", "frontend", "ui", "ux",
        "css", "scss", "tailwind", "html", "dom", "component", "widget", "design",
        "accessibility", "responsive", "animation", "page", "form", "dashboard",
        "typescript", "javascript", "browser", "web", "spa", "pwa",
    ],
    "data": [
        "data", "analytics", "pipeline", "etl", "elt", "spark", "hadoop",
        "airflow", "dbt", "warehouse", "lake", "bigquery", "snowflake",
        "ml", "machine learning", "model", "train", "predict", "feature",
        "notebook", "pandas", "numpy", "scipy", "visualization", "dashboard",
        "report", "insight", "metric", "kpi",
    ],
    "devops": [
        "devops", "ci", "cd", "pipeline", "jenkins", "github actions", "gitlab",
        "docker", "kubernetes", "helm", "terraform", "ansible", "aws", "azure",
        "gcp", "cloud", "infrastructure", "iac", "deployment", "release",
        "monitoring", "logging", "alerting", "observability", "sre", "on-call",
    ],
    "leadership": [
        "led", "lead", "manager", "management", "team", "mentor", "sprint",
        "agile", "scrum", "stakeholder", "roadmap", "strategy", "hiring",
        "onboard", "coordinate", "cross-functional", "product", "planning",
        "okr", "initiative", "presentation", "executive",
    ],
    "testing": [
        "test", "qa", "quality", "selenium", "cypress", "playwright", "jest",
        "junit", "pytest", "coverage", "regression", "integration test",
        "unit test", "end-to-end", "e2e", "bug", "defect", "fix", "debug",
        "automation", "smoke", "sanity",
    ],
}

# Leading pronoun patterns
_LEADING_PRONOUN_RE = re.compile(
    r"^(I|We|My|Our|Me)\s+",
    re.IGNORECASE,
)

# Mid-sentence first-person removal
_FIRSTPERSON_RE = re.compile(
    r"\b(I am|I was|I have|I had|I will|I did|I do|I)\b",
    re.IGNORECASE,
)


def _detect_domain(text: str) -> str:
    """Return the best-matching domain for the bullet text."""
    lower = text.lower()
    scores: dict[str, int] = {d: 0 for d in _DOMAIN_KEYWORDS}
    for domain, keywords in _DOMAIN_KEYWORDS.items():
        for kw in keywords:
            if kw in lower:
                scores[domain] += 1
    best = max(scores, key=lambda d: scores[d])
    return best if scores[best] > 0 else "general"


def _pick_verb(domain: str, avoid_prefix: str = "") -> str:
    """Pick a random strong verb for the given domain, avoiding a specific prefix."""
    verbs = _DOMAIN_VERBS.get(domain, _DOMAIN_VERBS["general"])
    filtered = [v for v in verbs if not v.lower().startswith(avoid_prefix.lower()[:3])]
    pool = filtered if filtered else verbs
    return random.choice(pool)


def _starts_with_action_verb(text: str) -> bool:
    """Return True if the bullet already starts with a recognised action verb."""
    first = text.split()[0].rstrip(",") if text.split() else ""
    return first.lower().rstrip("ed") in {v.lower().rstrip("ed") for v in _ALL_ACTION_VERBS} \
        or first.lower() in _ALL_ACTION_VERBS


def _remove_first_person(text: str) -> str:
    """Strip all first-person language from the bullet."""
    # Iteratively strip leading pronouns
    while _LEADING_PRONOUN_RE.match(text):
        text = _LEADING_PRONOUN_RE.sub("", text).strip()

    # Handle mid-sentence first person fragments
    text = re.sub(r"\bI am\b", "am", text, flags=re.I)
    text = re.sub(r"\bI was\b", "was", text, flags=re.I)
    text = re.sub(r"\bI have\b", "have", text, flags=re.I)
    text = re.sub(r"\bI had\b", "had", text, flags=re.I)
    text = re.sub(r"\bI will\b", "will", text, flags=re.I)
    text = re.sub(r"\bI\b ", "", text, flags=re.I)
    text = re.sub(r"\bmy\b", "the", text, flags=re.I)
    text = re.sub(r"\bour\b", "the team's", text, flags=re.I)
    text = re.sub(r"\bwe\b", "the team", text, flags=re.I)
    text = re.sub(r"\bus\b", "the team", text, flags=re.I)

    return text.strip()


def enhance_locally(bullet: str) -> str:
    """
    Enterprise-grade rule-based bullet enhancement.

    Steps
    -----
    1.  Strip leading bullet markers and whitespace.
    2.  Remove all first-person language.
    3.  Replace weak / passive openers with strong domain-aware action verbs.
    4.  If still no strong action verb, prepend the best domain verb.
    5.  Capitalise first letter.
    6.  Remove trailing period (resume convention).
    7.  Append a quantification nudge if no metric is detected.
    """
    text = bullet.strip()

    # Remove leading bullet markers
    text = re.sub(r"^[•\-–—▪]\s*", "", text)

    if not text:
        return bullet.strip()

    # Step 1: Remove first-person language
    text = _remove_first_person(text)
    if not text:
        return bullet.strip()

    # Step 2: Replace weak openers
    replaced = False
    for pattern, forced_verb in _WEAK_PHRASE_MAP:
        if pattern.match(text):
            rest = pattern.sub("", text).strip()
            domain = _detect_domain(rest)
            verb = forced_verb if forced_verb else _pick_verb(domain)
            # Lower-case the rest if it starts with a capital (since we prepend verb)
            if rest and rest[0].isupper():
                rest = rest[0].lower() + rest[1:]
            text = f"{verb} {rest}"
            replaced = True
            break

    # Step 3: If no strong verb at start, prepend one
    if not replaced and not _starts_with_action_verb(text):
        domain = _detect_domain(text)
        verb = _pick_verb(domain)
        rest = text[0].lower() + text[1:] if text else text
        text = f"{verb} {rest}"

    # Step 4: Capitalise first letter
    if text:
        text = text[0].upper() + text[1:]

    # Step 5: Remove trailing period
    text = text.rstrip(".")

    # Collapse extra whitespace
    text = re.sub(r"\s{2,}", " ", text).strip()

    return text


def _has_metric(text: str) -> bool:
    """Return True if the bullet contains a quantifiable metric."""
    return bool(
        re.search(
            r"\d+\s*(%|x|\+|k\b|m\b|ms\b|sec|min|hr|day|week|month|year|user|request|call|deploy|ticket|member|point|story|issue)",
            text, re.I,
        )
        or re.search(r"\$\d|₹\d|\d+\s*(percent|times|fold|x)", text, re.I)
    )


# ── Gemini helpers ────────────────────────────────────────────────────────────

def _build_prompt(bullet: str, job_title: str, context: str, angle: str = "impact") -> str:
    """
    Build a high-quality Gemini prompt.

    angle: "impact" | "leadership" | "technical"
    """
    role_part = f"for a {job_title.strip()} role" if job_title.strip() else "for a professional resume"
    ctx_part  = f" Role context: {context.strip()}." if context.strip() else ""

    angle_instructions = {
        "impact": (
            "Focus on measurable business impact: quantify results with percentages, "
            "numbers or scale whenever possible. Use strong outcome verbs."
        ),
        "leadership": (
            "Focus on leadership, ownership and cross-team collaboration. "
            "Emphasise initiative, influence and delivery. Use ownership verbs."
        ),
        "technical": (
            "Focus on the technical depth: specific technologies, algorithms, patterns "
            "or architectural decisions. Use precise engineering action verbs."
        ),
    }
    angle_hint = angle_instructions.get(angle, angle_instructions["impact"])

    return (
        f"You are an elite resume writer for Fortune 500 professionals.{ctx_part} "
        f"Rewrite the following bullet point {role_part} to enterprise quality. "
        f"{angle_hint} "
        "Rules: "
        "(1) Begin with a powerful past-tense action verb. "
        "(2) Include a quantified metric or scale if achievable (%, users, time saved, etc.). "
        "(3) No first-person pronouns (I/we/my/our). "
        "(4) 10–22 words maximum — concise and punchy. "
        "(5) No trailing period. "
        "(6) Return ONLY the single improved bullet — no explanations, no quotes, no prefixes, no markdown. "
        f"Original bullet: {bullet}"
    )


def _enhance_with_gemini_sync(
    bullet: str,
    job_title: str,
    context: str,
    angle: str = "impact",
) -> Optional[str]:
    """
    Synchronous Gemini call — runs in a thread executor so it never blocks
    the async event loop.  Try each model in _GEMINI_MODELS in order.
    Returns cleaned enhanced text on success, None on failure.
    """
    if not GEMINI_AVAILABLE or _gemini_client is None:
        return None

    prompt = _build_prompt(bullet, job_title, context, angle)

    for model in _GEMINI_MODELS:
        try:
            response = _gemini_client.models.generate_content(
                model=model,
                contents=prompt,
            )
            raw = (response.text or "").strip()
            if not raw:
                continue
            cleaned = _clean_ai_response(raw)
            if cleaned and cleaned.lower() != bullet.lower():
                return cleaned
        except Exception:
            continue  # try next model

    return None


async def _enhance_with_gemini(
    bullet: str,
    job_title: str,
    context: str,
    angle: str = "impact",
) -> Optional[str]:
    """
    Async wrapper: runs _enhance_with_gemini_sync in a thread executor and
    enforces _GEMINI_TIMEOUT so a slow/hung API call never stalls the server.
    Returns None on timeout or any error.
    """
    if not GEMINI_AVAILABLE or _gemini_client is None:
        return None
    loop = asyncio.get_running_loop()
    try:
        return await asyncio.wait_for(
            loop.run_in_executor(
                _gemini_executor,
                lambda: _enhance_with_gemini_sync(bullet, job_title, context, angle),
            ),
            timeout=_GEMINI_TIMEOUT,
        )
    except (asyncio.TimeoutError, Exception):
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


class BulletAlternativesRequest(BaseModel):
    bullet: str
    job_title: str = ""
    context: str = ""


class BulletAlternative(BaseModel):
    enhanced: str
    angle: str    # "impact" | "leadership" | "technical"
    source: str   # "ai" | "local"


class BulletAlternativesResponse(BaseModel):
    alternatives: List[BulletAlternative]


# ── Routes ────────────────────────────────────────────────────────────────────

@router.post("/enhance-bullet", response_model=BulletEnhanceResponse)
async def enhance_bullet(request: BulletEnhanceRequest) -> BulletEnhanceResponse:
    """
    Enhance a single resume bullet point using Gemini AI when available,
    with a sophisticated local rule-based fallback if AI is unavailable or fails.
    """
    bullet = request.bullet.strip()
    if not bullet:
        return BulletEnhanceResponse(enhanced="", source="local")

    # AI path (async — timeout enforced, event loop not blocked)
    ai_result = await _enhance_with_gemini(bullet, request.job_title, request.context)
    if ai_result:
        return BulletEnhanceResponse(enhanced=ai_result, source="ai")

    # Local fallback — always produces a meaningful improvement
    local_result = enhance_locally(bullet)
    return BulletEnhanceResponse(enhanced=local_result, source="local")


@router.post("/enhance-bullet/alternatives", response_model=BulletAlternativesResponse)
async def enhance_bullet_alternatives(
    request: BulletAlternativesRequest,
) -> BulletAlternativesResponse:
    """
    Return 3 distinct enhancement alternatives for the same bullet:
      • impact    — emphasises measurable results & business value
      • leadership — emphasises ownership, initiative, and cross-team work
      • technical  — emphasises technical depth and engineering decisions

    Each is independently enhanced; AI is used when available with a local
    fallback ensuring all 3 alternatives are always returned.
    """
    bullet = request.bullet.strip()
    if not bullet:
        return BulletAlternativesResponse(alternatives=[])

    angles = ["impact", "leadership", "technical"]

    # Domain-specific verb pools for local alternative generation
    domain = _detect_domain(bullet)
    used_verbs: set[str] = set()

    alternatives: List[BulletAlternative] = []

    for angle in angles:
        source = "local"
        enhanced = ""

        # Try AI for each angle (awaited — timeout enforced)
        if GEMINI_AVAILABLE:
            ai_text = await _enhance_with_gemini(
                bullet, request.job_title, request.context, angle
            )
            if ai_text:
                enhanced = ai_text
                source = "ai"

        # Local fallback — produce a distinct variant per angle
        if not enhanced:
            base = enhance_locally(bullet)
            # Ensure each angle variant uses a different verb
            angle_domains = {
                "impact":     domain,
                "leadership": "leadership",
                "technical":  domain if domain not in ("general", "leadership") else "backend",
            }
            alt_domain = angle_domains[angle]
            verb = _pick_verb(alt_domain, avoid_prefix="".join(list(used_verbs)[:1]))

            # Re-apply the weak phrase stripping but force this angle's verb
            stripped = bullet
            for pattern, _ in _WEAK_PHRASE_MAP:
                if pattern.match(stripped):
                    stripped = pattern.sub("", stripped).strip()
                    break
            stripped = _remove_first_person(stripped)
            if stripped and stripped[0].isupper():
                stripped = stripped[0].lower() + stripped[1:]

            # Append angle-specific flavouring when no metric present
            suffix_hints = {
                "impact":    "" if _has_metric(base) else ", improving team velocity",
                "leadership": ", taking full ownership of delivery",
                "technical": "",
            }
            enhanced = f"{verb} {stripped}{suffix_hints[angle]}"
            if enhanced:
                enhanced = enhanced[0].upper() + enhanced[1:]
            enhanced = enhanced.rstrip(".")
            source = "local"

        used_verbs.add(enhanced.split()[0] if enhanced.split() else "")

        alternatives.append(BulletAlternative(
            enhanced=enhanced,
            angle=angle,
            source=source,
        ))

    return BulletAlternativesResponse(alternatives=alternatives)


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
            ai_result = await _enhance_with_gemini(bullet, request.job_title, context="")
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
