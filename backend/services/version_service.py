"""
LaTeX Document Version Service.

Spec:
  versioning.enabled:       1
  versioning.autosave:      1     — save on every successful compile
  versioning.history_depth: 20    — max 20 snapshots per document
  versioning.diff_view:     1     — unified diff between any two versions

Storage strategy:
  Primary:   Redis hash per document (key: latex:versions:{doc_id})
             Versions stored as JSON array, capped at history_depth.
  Fallback:  In-process dict when Redis is unavailable.

A "document" maps to a resume+template combination.
doc_id format: "{user_session_id}:{template_name}"

Version entry schema:
  {
    "version_id": "uuid4",
    "doc_id":     "...",
    "tex_content":"...",    // full LaTeX source
    "saved_at":   "ISO8601",
    "label":      "optional user label",
    "compiler":   "tectonic|pdflatex|puppeteer",
    "is_autosave": true|false,
  }
"""

from __future__ import annotations

import difflib
import json
import uuid
from datetime import datetime, timezone
from typing import Optional

HISTORY_DEPTH = 20
VERSION_TTL_SEC = 60 * 60 * 24 * 30  # 30 days
VERSION_PREFIX = "latex:versions:"

# ─── In-memory fallback (when Redis is unavailable) ──────────────────────────
_MEMORY_STORE: dict[str, list[dict]] = {}


# ─── Redis helpers ────────────────────────────────────────────────────────────
async def _get_redis_optional():
    try:
        from services.latex_queue import get_redis
        return await get_redis()
    except Exception:
        return None


# ─── Core Version CRUD ────────────────────────────────────────────────────────
async def save_version(
    doc_id: str,
    tex_content: str,
    compiler: str,
    label: str = "",
    is_autosave: bool = True,
) -> str:
    """
    Save a new version snapshot. Returns the version_id.
    Enforces HISTORY_DEPTH by evicting oldest entries.
    """
    version_id = str(uuid.uuid4())
    entry = {
        "version_id":  version_id,
        "doc_id":      doc_id,
        "tex_content": tex_content,
        "saved_at":    datetime.now(timezone.utc).isoformat(),
        "label":       label,
        "compiler":    compiler,
        "is_autosave": is_autosave,
        "char_count":  len(tex_content),
    }

    r = await _get_redis_optional()
    if r is not None:
        key = VERSION_PREFIX + doc_id
        raw = await r.get(key)
        versions: list[dict] = json.loads(raw) if raw else []
        versions.append(entry)
        # Cap at HISTORY_DEPTH — evict oldest (index 0)
        if len(versions) > HISTORY_DEPTH:
            versions = versions[-HISTORY_DEPTH:]
        await r.set(key, json.dumps(versions), ex=VERSION_TTL_SEC)
    else:
        # Fallback: in-memory
        if doc_id not in _MEMORY_STORE:
            _MEMORY_STORE[doc_id] = []
        _MEMORY_STORE[doc_id].append(entry)
        if len(_MEMORY_STORE[doc_id]) > HISTORY_DEPTH:
            _MEMORY_STORE[doc_id] = _MEMORY_STORE[doc_id][-HISTORY_DEPTH:]

    return version_id


async def get_history(doc_id: str) -> list[dict]:
    """
    Return the version history for a document (newest first).
    tex_content is omitted from list view (only included in get_version()).
    """
    r = await _get_redis_optional()
    if r is not None:
        key = VERSION_PREFIX + doc_id
        raw = await r.get(key)
        versions: list[dict] = json.loads(raw) if raw else []
    else:
        versions = _MEMORY_STORE.get(doc_id, [])

    # Return newest first, strip tex_content for bandwidth
    result = []
    for v in reversed(versions):
        result.append({k: val for k, val in v.items() if k != "tex_content"})
    return result


async def get_version(doc_id: str, version_id: str) -> Optional[dict]:
    """Return a single version including full tex_content."""
    r = await _get_redis_optional()
    if r is not None:
        key = VERSION_PREFIX + doc_id
        raw = await r.get(key)
        versions: list[dict] = json.loads(raw) if raw else []
    else:
        versions = _MEMORY_STORE.get(doc_id, [])

    for v in versions:
        if v["version_id"] == version_id:
            return v
    return None


async def delete_version(doc_id: str, version_id: str) -> bool:
    """Delete a specific version. Returns True if found and deleted."""
    r = await _get_redis_optional()
    if r is not None:
        key = VERSION_PREFIX + doc_id
        raw = await r.get(key)
        versions: list[dict] = json.loads(raw) if raw else []
        original_len = len(versions)
        versions = [v for v in versions if v["version_id"] != version_id]
        if len(versions) < original_len:
            await r.set(key, json.dumps(versions), ex=VERSION_TTL_SEC)
            return True
    else:
        if doc_id in _MEMORY_STORE:
            original_len = len(_MEMORY_STORE[doc_id])
            _MEMORY_STORE[doc_id] = [
                v for v in _MEMORY_STORE[doc_id] if v["version_id"] != version_id
            ]
            return len(_MEMORY_STORE[doc_id]) < original_len
    return False


# ─── Diff Engine ──────────────────────────────────────────────────────────────
def compute_diff(tex_a: str, tex_b: str, label_a: str = "v1", label_b: str = "v2") -> dict:
    """
    Compute a unified diff between two LaTeX source strings.
    Returns structured diff data suitable for the frontend diff viewer.

    Format:
      {
        "unified":  str,           # unified diff string (for raw display)
        "hunks":    list[Hunk],    # structured for inline rendering
        "stats":    { added, removed, unchanged }
      }

    Hunk schema:
      {
        "header": "@@ -a,b +c,d @@",
        "lines": [
          { "type": "context"|"added"|"removed", "content": "..." }
        ]
      }
    """
    lines_a = tex_a.splitlines(keepends=True)
    lines_b = tex_b.splitlines(keepends=True)

    unified_lines = list(difflib.unified_diff(
        lines_a, lines_b,
        fromfile=label_a,
        tofile=label_b,
        lineterm="",
    ))
    unified = "".join(unified_lines)

    # Parse into structured hunks
    hunks: list[dict] = []
    current_hunk: Optional[dict] = None
    stats = {"added": 0, "removed": 0, "unchanged": 0}

    for line in unified_lines:
        if line.startswith("@@"):
            if current_hunk:
                hunks.append(current_hunk)
            current_hunk = {"header": line.strip(), "lines": []}
        elif current_hunk is not None:
            if line.startswith("+"):
                current_hunk["lines"].append({"type": "added",   "content": line[1:].rstrip("\n")})
                stats["added"] += 1
            elif line.startswith("-"):
                current_hunk["lines"].append({"type": "removed", "content": line[1:].rstrip("\n")})
                stats["removed"] += 1
            elif not line.startswith(("---", "+++")):
                current_hunk["lines"].append({"type": "context", "content": line[1:].rstrip("\n")})
                stats["unchanged"] += 1

    if current_hunk:
        hunks.append(current_hunk)

    return {
        "unified": unified,
        "hunks":   hunks,
        "stats":   stats,
    }


async def get_diff(doc_id: str, version_id_a: str, version_id_b: str) -> Optional[dict]:
    """
    Compute diff between two saved versions of a document.
    Returns None if either version is not found.
    """
    va = await get_version(doc_id, version_id_a)
    vb = await get_version(doc_id, version_id_b)
    if va is None or vb is None:
        return None

    return compute_diff(
        va["tex_content"],
        vb["tex_content"],
        label_a=f"{va['saved_at'][:10]} ({version_id_a[:8]})",
        label_b=f"{vb['saved_at'][:10]} ({version_id_b[:8]})",
    )
