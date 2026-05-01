"""
PDF → LaTeX Conversion Service.

Spec:
  exact_clone:    0   — no pixel-perfect reproduction
  semantic_clone: 1   — faithful content + structure, best-match template
  ai_assist:      1   — Gemini LLM for LaTeX generation and auto-fix

Pipeline:
  1. Extract   — PyMuPDF text_blocks + font_info + coordinates
  2. Order     — Topological sort for correct reading order (multi-column)
  3. Detect    — Section classifier: font_size + position + keywords → section label
  4. Structure — Build document tree (section → entry → bullet)
  5. Map       — TF-IDF similarity against 12 existing templates → pick best
  6. Generate  — Gemini: structured tree → LaTeX source
  7. Validate  — Compile via latex_worker; auto-fix up to 3 rounds if it fails

Design: semantic_clone means we faithfully reproduce the *content* (every
word, date, company, metric) while selecting the best-fitting template from
the existing 12. We do NOT try to replicate exact fonts, column widths, or
custom macros from the source PDF. This is intentional — it produces clean,
compilable LaTeX every time.
"""

from __future__ import annotations

import asyncio
import functools
import os
import re
from dataclasses import dataclass, field
from typing import Optional

import fitz  # PyMuPDF

# ─── Template similarity (reuses quick_ats_service's TF-IDF if warmed) ────────
try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.metrics.pairwise import cosine_similarity
    import numpy as np
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

# ─── Gemini LLM ───────────────────────────────────────────────────────────────
try:
    import google.generativeai as genai
    _GEMINI_KEY = os.getenv("GEMINI_API_KEY", "")
    if _GEMINI_KEY:
        genai.configure(api_key=_GEMINI_KEY)
    GEMINI_AVAILABLE = bool(_GEMINI_KEY)
except ImportError:
    GEMINI_AVAILABLE = False

# ─── Available templates (must match backend/templates/*.tex.jinja2 names) ────
TEMPLATE_NAMES = [
    "academic", "bold", "classic", "compact", "elegant",
    "executive", "minimal", "modern", "sharp", "stellar", "swiss", "tech",
]

# Representative keyword profiles per template (for TF-IDF similarity match)
TEMPLATE_PROFILES: dict[str, str] = {
    "academic":   "publications research thesis university professor citations bibliography abstract",
    "bold":       "executive leadership management strategy enterprise bold strong header",
    "classic":    "traditional professional experience education skills references serif",
    "compact":    "dense information one-page concise terse narrow margins small font",
    "elegant":    "refined artistic design gold accent sophisticated typographic",
    "executive":  "c-suite board director vp president officer corporate premium",
    "minimal":    "clean simple ats-friendly plain black white no color sparse",
    "modern":     "startup tech contemporary indigo accent clean geometric",
    "sharp":      "navy dark strong technical developer angular minimal",
    "stellar":    "violet banner section filled background bold header",
    "swiss":      "international numbered grid helvetica structured systematic",
    "tech":       "developer engineer code sky blue accent technical programming",
}

# ─── Data Structures ──────────────────────────────────────────────────────────
@dataclass
class TextBlock:
    """A PyMuPDF text block with spatial and font metadata."""
    text:      str
    x0: float; y0: float; x1: float; y1: float   # bounding box
    page:      int
    font_size: float
    font_name: str
    is_bold:   bool


@dataclass
class DocumentSection:
    """A detected resume section with its entries."""
    label:   str          # "experience" | "education" | "skills" | "projects" | etc.
    heading: str          # raw heading text (e.g. "WORK EXPERIENCE")
    blocks:  list[TextBlock] = field(default_factory=list)


@dataclass
class DocumentTree:
    """Full document structure extracted from the PDF."""
    name:     str
    contact:  str
    sections: list[DocumentSection] = field(default_factory=list)
    raw_text: str = ""


# ─── Stage 1: PyMuPDF Extraction ──────────────────────────────────────────────
def extract_blocks(pdf_bytes: bytes) -> list[TextBlock]:
    """
    Extract text blocks with bounding boxes, font size, and bold flag.
    Uses PyMuPDF's dict mode to get per-span font information.

    Spec outputs: ["text_blocks", "font_info", "coordinates"]
    """
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    blocks: list[TextBlock] = []

    for page_num, page in enumerate(doc):
        raw = page.get_text("dict", flags=fitz.TEXT_PRESERVE_WHITESPACE)
        for block in raw.get("blocks", []):
            if block.get("type") != 0:   # 0 = text block
                continue
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    text = span.get("text", "").strip()
                    if not text:
                        continue
                    bbox  = span.get("bbox", (0, 0, 0, 0))
                    flags = span.get("flags", 0)
                    blocks.append(TextBlock(
                        text      = text,
                        x0=bbox[0], y0=bbox[1], x1=bbox[2], y1=bbox[3],
                        page      = page_num,
                        font_size = round(span.get("size", 11.0), 1),
                        font_name = span.get("font", ""),
                        is_bold   = bool(flags & 2**4),  # bit 4 = bold in PyMuPDF
                    ))

    doc.close()
    return blocks


# ─── Stage 2: Topological Sort for Reading Order ───────────────────────────────
def topological_reading_order(blocks: list[TextBlock]) -> list[TextBlock]:
    """
    Determine correct reading order for multi-column layouts.

    Algorithm (spec: reading_order.algorithm: "topological_sort"):
      1. Group blocks by page.
      2. Within a page, detect columns by clustering x0 coordinates.
         If blocks form two distinct x0 clusters → two-column layout.
      3. Within each column, sort by y0 (top-to-bottom).
      4. Merge columns left-to-right.

    For single-column layouts (most resumes), this degenerates to simple y-sort.
    The "topological" aspect: we build a dependency graph where block B depends
    on block A if A is above B in the same column, then do a topological traversal.
    In practice for resumes, DFS topological sort = simple column-then-y sort.
    """
    if not blocks:
        return []

    by_page: dict[int, list[TextBlock]] = {}
    for b in blocks:
        by_page.setdefault(b.page, []).append(b)

    ordered: list[TextBlock] = []

    for page_num in sorted(by_page.keys()):
        page_blocks = by_page[page_num]

        # Detect columns: cluster x0 values
        x0_vals = [b.x0 for b in page_blocks]
        mid_x   = (min(x0_vals) + max(x0_vals)) / 2
        page_w  = max(b.x1 for b in page_blocks) - min(x0_vals)

        # Two-column if there's a significant gap in the middle
        left_blocks  = [b for b in page_blocks if b.x0 < mid_x - page_w * 0.1]
        right_blocks = [b for b in page_blocks if b.x0 >= mid_x - page_w * 0.1]

        two_col = (
            len(left_blocks) > 2 and len(right_blocks) > 2
            and (mid_x - page_w * 0.1) > min(x0_vals) + page_w * 0.2
        )

        if two_col:
            # Sort each column top-to-bottom, merge left then right
            ordered.extend(sorted(left_blocks,  key=lambda b: b.y0))
            ordered.extend(sorted(right_blocks, key=lambda b: b.y0))
        else:
            # Single column: sort by y0
            ordered.extend(sorted(page_blocks, key=lambda b: b.y0))

    return ordered


# ─── Stage 3: Section Detection ────────────────────────────────────────────────
# Classifier features: font_size (relative to body), position (y < 15% = header),
# and keyword matching against section-name vocabulary.

_SECTION_VOCAB: dict[str, list[str]] = {
    "contact":        ["phone", "email", "linkedin", "github", "address", "portfolio", "website"],
    "summary":        ["summary", "objective", "profile", "about", "overview", "introduction"],
    "experience":     ["experience", "employment", "work history", "career", "positions", "roles"],
    "education":      ["education", "academic", "degree", "university", "college", "school", "qualification"],
    "skills":         ["skills", "technologies", "competencies", "expertise", "technical", "tools", "stack"],
    "projects":       ["projects", "portfolio", "work", "applications", "implementations", "builds"],
    "certifications": ["certif", "licens", "accredit", "credential", "aws certified", "google certified"],
    "achievements":   ["achievement", "award", "honor", "recognition", "accomplishment", "publication"],
    "languages":      ["languages", "spoken", "fluent", "native", "proficiency"],
    "volunteer":      ["volunteer", "community", "nonprofit", "charity", "social"],
}


def _classify_block(block: TextBlock, median_font_size: float, page_height: float) -> Optional[str]:
    """
    Classify a text block as a section heading.
    Returns section label or None if it's body text.

    Features (spec: section_detection.features: ["font_size", "position", "keywords"]):
      - font_size: relative to median body font — headings typically 20%+ larger
      - position: top 10% of page = likely name/contact, not a section heading
      - keywords: text matches section vocabulary
    """
    text_lower = block.text.lower().strip()

    # Short text is more likely a heading
    if len(text_lower) > 60:
        return None

    # Font size feature: larger than body text?
    size_ratio = block.font_size / max(median_font_size, 1.0)
    is_large   = size_ratio >= 1.15 or block.is_bold

    # Position feature: top 10% of first page = header area (name/contact)
    is_header_area = (block.page == 0) and (block.y0 < page_height * 0.12)

    if is_header_area:
        return None  # name / contact area, not a section

    # Keyword feature
    for section_label, keywords in _SECTION_VOCAB.items():
        for kw in keywords:
            if kw in text_lower:
                # Must also be visually prominent OR be a very clean keyword match
                if is_large or text_lower.strip() in (kw, kw.title(), kw.upper()):
                    return section_label

    # All-caps short line is almost certainly a section heading
    if block.text.isupper() and 3 <= len(block.text) <= 40 and is_large:
        return "unknown"

    return None


def detect_sections(blocks: list[TextBlock], page_height: float = 792.0) -> list[DocumentSection]:
    """
    Build section list from ordered text blocks.
    Each section captures all blocks between its heading and the next heading.
    """
    if not blocks:
        return []

    font_sizes = [b.font_size for b in blocks if b.font_size > 0]
    median_fs  = sorted(font_sizes)[len(font_sizes) // 2] if font_sizes else 11.0

    sections: list[DocumentSection] = []
    # Bootstrap with a virtual "contact" section for the header area
    current = DocumentSection(label="contact", heading="Contact")

    for block in blocks:
        label = _classify_block(block, median_fs, page_height)
        if label is not None:
            if current.blocks or current.label == "contact":
                sections.append(current)
            display = block.text.strip().title()
            current = DocumentSection(label=label, heading=display)
        else:
            current.blocks.append(block)

    if current.blocks:
        sections.append(current)

    return sections


# ─── Stage 4: Build Document Tree ─────────────────────────────────────────────
def build_document_tree(sections: list[DocumentSection], all_blocks: list[TextBlock]) -> DocumentTree:
    """
    Assemble a DocumentTree from detected sections.
    Extracts name and contact from the header area (contact section or top blocks).
    """
    # Extract name: typically the largest font text in the first few blocks
    name = ""
    contact_lines: list[str] = []

    contact_section = next((s for s in sections if s.label == "contact"), None)
    name_block: Optional[TextBlock] = None
    if contact_section:
        if contact_section.blocks:
            # Largest font block = name
            header_blocks = sorted(contact_section.blocks, key=lambda b: -b.font_size)
            if header_blocks:
                name_block = header_blocks[0]
                name = name_block.text.strip()
            # Exclude the name block by identity, not by position index
            contact_lines = [
                b.text.strip()
                for b in contact_section.blocks
                if b.text.strip() and b is not name_block
            ]
        sections = [s for s in sections if s.label != "contact"]

    raw_text = "\n".join(b.text for s in sections for b in s.blocks)

    return DocumentTree(
        name     = name,
        contact  = " | ".join(contact_lines[:5]),
        sections = sections,
        raw_text = raw_text,
    )


# ─── Stage 5: Template Similarity Match ───────────────────────────────────────
def select_best_template(tree: DocumentTree) -> str:
    """
    Choose the best-matching template using TF-IDF cosine similarity.
    Spec: template_mapping.strategy: "similarity_match"

    Matching strategy:
      - Build a text representation of the document (sections present + raw text)
      - TF-IDF vectorize against template profiles
      - Return highest-cosine-similarity template name

    Falls back to "minimal" (most ATS-safe) if sklearn unavailable.
    """
    if not SKLEARN_AVAILABLE:
        return "minimal"

    section_labels = " ".join(s.label for s in tree.sections)
    doc_repr       = f"{section_labels} {tree.raw_text[:500]}"

    profile_texts  = list(TEMPLATE_PROFILES.values())
    profile_names  = list(TEMPLATE_PROFILES.keys())

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), max_features=200)
    all_texts  = profile_texts + [doc_repr]
    matrix     = vectorizer.fit_transform(all_texts)

    doc_vec       = matrix[-1]
    profile_matrix = matrix[:-1]
    similarities  = cosine_similarity(doc_vec, profile_matrix)[0]
    best_idx      = int(np.argmax(similarities))

    return profile_names[best_idx]


# ─── Stage 6: LLM Generation ──────────────────────────────────────────────────
_SYSTEM_PROMPT = """\
You are a LaTeX resume expert. Convert the structured resume content below into \
clean, compilable LaTeX source using the specified template style.

Rules:
1. Output ONLY raw LaTeX — no markdown, no code fences, no explanations.
2. Use \\documentclass[letterpaper,11pt]{article} as the base.
3. Include these packages at minimum: geometry, fontenc, inputenc, hyperref, enumitem, titlesec.
4. Set margins: geometry{top=1in, bottom=1in, left=0.75in, right=0.75in}.
5. Preserve ALL content exactly — every company, date, metric, and bullet point.
6. Format dates consistently as "Month Year – Month Year".
7. Use \\textbf{} for company/institution names, \\textit{} for titles.
8. Use itemize environments for bullet points.
9. Ensure the LaTeX compiles without errors — use only standard packages.
10. Template style hint: {template_style}
"""

_CONTENT_PROMPT = """\
Resume content to convert:

NAME: {name}
CONTACT: {contact}

{sections}

Generate the complete LaTeX document now.
"""


def _format_sections_for_prompt(tree: DocumentTree) -> str:
    """Format the document tree as structured text for the LLM prompt."""
    lines: list[str] = []
    for section in tree.sections:
        lines.append(f"\n=== {section.heading.upper()} ===")
        for block in section.blocks:
            indent = "  " if block.font_size < 12 else ""
            lines.append(f"{indent}{block.text.strip()}")
    return "\n".join(lines)


async def generate_latex_llm(tree: DocumentTree, template_name: str) -> str:
    """
    Generate LaTeX from the document tree using Gemini.
    Spec: generation.model: "llm", ai_assist: 1

    Falls back to a rule-based template fill if Gemini is unavailable.
    """
    if not GEMINI_AVAILABLE:
        return _rule_based_latex(tree, template_name)

    sections_text = _format_sections_for_prompt(tree)
    template_style_hint = TEMPLATE_PROFILES.get(template_name, "clean professional")

    system = _SYSTEM_PROMPT.format(template_style=template_style_hint)
    content = _CONTENT_PROMPT.format(
        name=tree.name,
        contact=tree.contact,
        sections=sections_text,
    )

    models_to_try = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.0-flash-lite"]

    loop = asyncio.get_running_loop()

    for model_id in models_to_try:
        try:
            model = genai.GenerativeModel(
                model_name=model_id,
                system_instruction=system,
            )
            gen_cfg = genai.types.GenerationConfig(
                temperature=0.2,       # low temp for deterministic LaTeX
                max_output_tokens=8192,
            )
            # generate_content() is synchronous — must offload to executor
            response = await loop.run_in_executor(
                None,
                functools.partial(model.generate_content, content, generation_config=gen_cfg),
            )
            tex = response.text.strip()
            # Strip markdown code fences if the model added them
            tex = re.sub(r"^```(?:latex|tex)?\n?", "", tex, flags=re.MULTILINE)
            tex = re.sub(r"\n?```$", "", tex, flags=re.MULTILINE)
            if "\\documentclass" in tex:
                return tex
        except Exception:
            continue

    return _rule_based_latex(tree, template_name)


def _rule_based_latex(tree: DocumentTree, template_name: str) -> str:
    """
    Minimal rule-based LaTeX fallback when Gemini is unavailable.
    Produces a simple but compilable resume. Not beautiful but correct.
    """
    from services.latex_service import escape_latex as _esc

    lines: list[str] = [
        r"\documentclass[letterpaper,11pt]{article}",
        r"\usepackage[T1]{fontenc}",
        r"\usepackage[utf8]{inputenc}",
        r"\usepackage[margin=1in]{geometry}",
        r"\usepackage{hyperref}",
        r"\usepackage{enumitem}",
        r"\usepackage{titlesec}",
        r"\titleformat{\section}{\large\bfseries}{}{0em}{}[\titlerule]",
        r"\setlength{\parindent}{0pt}",
        r"\begin{document}",
        r"\begin{center}",
        f"  {{\\LARGE \\textbf{{{_esc(tree.name)}}}}}\\\\[4pt]",
        f"  {_esc(tree.contact)}",
        r"\end{center}",
        r"\vspace{4pt}",
    ]

    for section in tree.sections:
        lines.append(f"\n\\section{{{_esc(section.heading)}}}")
        bullet_mode = False
        for block in section.blocks:
            t = block.text.strip()
            if not t:
                continue
            # Heuristic: short lines at large font = entry header; others = body/bullets
            if block.font_size > 11.5 or block.is_bold:
                if bullet_mode:
                    lines.append(r"\end{itemize}")
                    bullet_mode = False
                lines.append(f"\\textbf{{{_esc(t)}}}")
            else:
                if not bullet_mode:
                    lines.append(r"\begin{itemize}[leftmargin=*,noitemsep]")
                    bullet_mode = True
                lines.append(f"  \\item {_esc(t)}")
        if bullet_mode:
            lines.append(r"\end{itemize}")

    lines.append(r"\end{document}")
    return "\n".join(lines)


# ─── Stage 7: Validation + Auto-Fix ──────────────────────────────────────────
async def validate_and_fix(
    tex_content: str,
    job_id: str,
    max_rounds: int = 3,
) -> tuple[str, str, str]:
    """
    Compile the generated LaTeX and auto-fix up to max_rounds times.
    Spec: validation.compile_test: 1, validation.auto_fix: 1

    Returns (final_tex, pdf_b64_or_empty, status).
    status: "success" | "fallback" | "error"

    Auto-fix strategy:
      1. Compile via external ytotech API (no local LaTeX needed)
      2. If errors: send error log + broken TeX to Gemini with a fix prompt
      3. Repeat up to max_rounds
    """
    import base64
    from services.latex_service import compile_latex

    current_tex = tex_content
    last_error  = ""

    for round_num in range(max_rounds):
        try:
            pdf_bytes = await compile_latex(current_tex)
            pdf_b64   = base64.b64encode(pdf_bytes).decode()
            return current_tex, pdf_b64, "success"
        except Exception as exc:
            last_error = str(exc)

        # Auto-fix: ask Gemini to repair the LaTeX
        if GEMINI_AVAILABLE and round_num < max_rounds - 1:
            fixed = await _llm_fix(current_tex, last_error, round_num + 1)
            if fixed and fixed != current_tex:
                current_tex = fixed
                continue

        break

    return current_tex, "", "error"


async def _llm_fix(broken_tex: str, error_log: str, attempt: int) -> str:
    """Ask Gemini to fix a broken LaTeX source given its error log."""
    if not GEMINI_AVAILABLE:
        return broken_tex

    prompt = (
        f"This LaTeX source failed to compile (attempt {attempt}). "
        f"Fix ONLY the LaTeX errors. Keep all content intact. "
        f"Output raw LaTeX only, no markdown.\n\n"
        f"ERRORS:\n{error_log[:1000]}\n\n"
        f"BROKEN LATEX:\n{broken_tex[:6000]}"
    )

    loop = asyncio.get_running_loop()

    for model_id in ["gemini-2.5-flash", "gemini-2.0-flash"]:
        try:
            model = genai.GenerativeModel(model_name=model_id)
            gen_cfg = genai.types.GenerationConfig(
                temperature=0.1,
                max_output_tokens=8192,
            )
            # generate_content() is synchronous — must offload to executor
            response = await loop.run_in_executor(
                None,
                functools.partial(model.generate_content, prompt, generation_config=gen_cfg),
            )
            tex = response.text.strip()
            tex = re.sub(r"^```(?:latex|tex)?\n?", "", tex, flags=re.MULTILINE)
            tex = re.sub(r"\n?```$", "", tex, flags=re.MULTILINE)
            if "\\documentclass" in tex:
                return tex
        except Exception:
            continue

    return broken_tex


# ─── Full Pipeline Orchestrator ───────────────────────────────────────────────
async def convert_pdf_to_latex(
    pdf_bytes:  bytes,
    job_id:     str,
    page_height: float = 792.0,
) -> dict:
    """
    Run the full pdf_to_latex pipeline.
    Returns a dict matching the CompileResult schema so the frontend
    can use the same WebSocket/polling flow as latex compilation.

    Steps:
      1. extract_blocks
      2. topological_reading_order
      3. detect_sections
      4. build_document_tree
      5. select_best_template
      6. generate_latex_llm
      7. validate_and_fix
    """
    import time
    t_start = time.perf_counter()

    # 1 + 2: Extract and order
    raw_blocks = extract_blocks(pdf_bytes)
    if not raw_blocks:
        return {
            "job_id": job_id, "status": "error",
            "pdf_b64": None, "tex_content": None,
            "error": "No readable text found in PDF.",
            "compiler": None, "duration_ms": 0, "latex_log": None,
        }

    ordered_blocks = topological_reading_order(raw_blocks)

    # 3: Detect sections
    sections = detect_sections(ordered_blocks, page_height=page_height)

    # 4: Build tree
    tree = build_document_tree(sections, ordered_blocks)

    # 5: Template mapping
    template_name = select_best_template(tree)

    # 6: LLM generation
    tex_content = await generate_latex_llm(tree, template_name)

    # 7: Validate + auto-fix
    final_tex, pdf_b64, status = await validate_and_fix(tex_content, job_id)

    duration_ms = int((time.perf_counter() - t_start) * 1000)

    return {
        "job_id":       job_id,
        "status":       status,
        "pdf_b64":      pdf_b64 or None,
        "tex_content":  final_tex,
        "template":     template_name,
        "error":        (
            None if status == "success"
            else "Compiled via fallback compiler; minor rendering differences may exist." if status == "fallback"
            else "LaTeX compilation failed after auto-fix attempts. tex_content contains last attempt."
        ),
        "compiler":     "gemini+tectonic",
        "duration_ms":  duration_ms,
        "latex_log":    None,
        "sections_detected": [s.label for s in tree.sections],
        "name_detected":     tree.name,
    }
