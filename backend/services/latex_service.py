import httpx
import tempfile
import os
import asyncio
import re as _re


LATEX_API_URL = os.getenv("LATEX_API_URL", "https://latex.ytotech.com/builds/sync")


def escape_latex(text: str) -> str:
    """Escape special LaTeX characters from user input."""
    if not text:
        return ""
    # Order matters — backslash must be first
    replacements = [
        ("\\", r"\textbackslash{}"),
        ("&",  r"\&"),
        ("%",  r"\%"),
        ("$",  r"\$"),
        ("#",  r"\#"),
        ("_",  r"\_"),
        ("{",  r"\{"),
        ("}",  r"\}"),
        ("~",  r"\textasciitilde{}"),
        ("^",  r"\textasciicircum{}"),
        ("<",  r"\textless{}"),
        (">",  r"\textgreater{}"),
    ]
    for old, new in replacements:
        text = text.replace(old, new)
    return text


def escape_dict(data: dict) -> dict:
    """Recursively escape all string values in a dict."""
    result = {}
    for key, value in data.items():
        if isinstance(value, str):
            result[key] = escape_latex(value)
        elif isinstance(value, list):
            result[key] = escape_list(value)
        elif isinstance(value, dict):
            result[key] = escape_dict(value)
        else:
            result[key] = value
    return result


def escape_list(data: list) -> list:
    """Recursively escape all string values in a list."""
    result = []
    for item in data:
        if isinstance(item, str):
            result.append(escape_latex(item))
        elif isinstance(item, list):
            result.append(escape_list(item))
        elif isinstance(item, dict):
            result.append(escape_dict(item))
        else:
            result.append(item)
    return result


def _html_node_to_latex(text: str) -> str:
    """
    Convert an HTML fragment with <strong>/<em>/<b>/<i> to LaTeX,
    escaping text content portions individually.
    """
    TAG_MAP = {"strong": r"\textbf", "em": r"\textit"}
    out: list[str] = []
    pos = 0
    while pos < len(text):
        lt = text.find("<", pos)
        if lt < 0:
            out.append(escape_latex(text[pos:]))
            break
        if lt > pos:
            out.append(escape_latex(text[pos:lt]))
        gt = text.find(">", lt)
        if gt < 0:
            out.append(escape_latex(text[lt:]))
            break
        raw_tag = text[lt + 1 : gt].strip().lower()
        if raw_tag in TAG_MAP:
            close = f"</{raw_tag}>"
            cp = text.lower().find(close, gt + 1)
            if cp < 0:
                pos = gt + 1
            else:
                inner = text[gt + 1 : cp]
                out.append(f"{TAG_MAP[raw_tag]}{{{_html_node_to_latex(inner)}}}")
                pos = cp + len(close)
        else:
            pos = gt + 1  # skip unknown / closing tags
    return "".join(out)


def html_to_safe_latex(html: str) -> str:
    """
    Convert user-typed HTML (may contain <strong>/<em>/<b>/<i>) to safe LaTeX.
    Text content is escaped; recognised tags become \\textbf{} / \\textit{}.
    Plain text (no tags) is just escaped normally.
    Also handles <br> as a single space (resume bullets rarely span lines).
    """
    if not html:
        return ""
    if "<" not in html:
        return escape_latex(html)
    # Normalise b/i → strong/em
    html = _re.sub(r"<b(?:\s[^>]*)?>", "<strong>", html, flags=_re.IGNORECASE)
    html = _re.sub(r"</b>", "</strong>", html, flags=_re.IGNORECASE)
    html = _re.sub(r"<i(?:\s[^>]*)?>", "<em>", html, flags=_re.IGNORECASE)
    html = _re.sub(r"</i>", "</em>", html, flags=_re.IGNORECASE)
    # Collapse <br> to a space
    html = _re.sub(r"<br\s*/?>", " ", html, flags=_re.IGNORECASE)
    return _html_node_to_latex(html)


async def compile_via_api(tex_content: str, extra_files: dict | None = None) -> bytes:
    """Compile LaTeX via external API (latex.ytotech.com)."""
    import base64 as _b64
    resources: list[dict] = [{"main": True, "content": tex_content}]
    for filename, content_bytes in (extra_files or {}).items():
        resources.append({
            "path": filename,
            "content": _b64.b64encode(content_bytes).decode("ascii"),
            "file": True,
        })
    payload = {"compiler": "pdflatex", "resources": resources}
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(LATEX_API_URL, json=payload)
        if response.status_code == 201:
            return response.content
        raise Exception(f"LaTeX API error {response.status_code}: {response.text}")


async def compile_local(tex_content: str, extra_files: dict | None = None) -> bytes:
    """Compile LaTeX locally using pdflatex or tectonic."""
    with tempfile.TemporaryDirectory() as tmpdir:
        tex_path = os.path.join(tmpdir, "resume.tex")
        pdf_path = os.path.join(tmpdir, "resume.pdf")

        # Write supplementary files (e.g. photo.jpg) into the temp dir
        for filename, content_bytes in (extra_files or {}).items():
            with open(os.path.join(tmpdir, filename), "wb") as fbin:
                fbin.write(content_bytes)

        with open(tex_path, "w", encoding="utf-8") as f:
            f.write(tex_content)

        # Try tectonic first, fall back to pdflatex
        last_error: Exception | None = None
        for compiler in ["tectonic", "pdflatex"]:
            proc = None
            try:
                if compiler == "tectonic":
                    cmd = ["tectonic", "--outdir", tmpdir, tex_path]
                else:
                    cmd = [
                        "pdflatex",
                        "-interaction=nonstopmode",
                        f"-output-directory={tmpdir}",
                        tex_path
                    ]
                proc = await asyncio.create_subprocess_exec(
                    *cmd,
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                    cwd=tmpdir
                )
                try:
                    stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=60)
                except asyncio.TimeoutError:
                    # Kill the hung process before trying the next compiler
                    try:
                        proc.kill()
                        await proc.wait()
                    except Exception:
                        pass
                    last_error = Exception(
                        f"LaTeX compiler ({compiler}) timed out after 60 seconds."
                    )
                    continue  # try next compiler

                if proc.returncode == 0 and os.path.exists(pdf_path):
                    with open(pdf_path, "rb") as f:
                        return f.read()

                # Capture compiler output for a useful error message
                compiler_output = (stdout or b"").decode("utf-8", errors="replace")
                compiler_err    = (stderr or b"").decode("utf-8", errors="replace")
                combined        = (compiler_output + "\n" + compiler_err).strip()

                # Extract the first LaTeX error line (starts with "!")
                latex_errors = [
                    line.strip() for line in combined.splitlines()
                    if line.strip().startswith("!")
                ]
                if latex_errors:
                    last_error = Exception(
                        f"LaTeX compilation error ({compiler}): {latex_errors[0]}"
                    )
                elif proc.returncode != 0:
                    last_error = Exception(
                        f"LaTeX compiler ({compiler}) exited with code {proc.returncode}. "
                        f"Output: {combined[:500]}"
                    )
                # Continue to try next compiler even on failure

            except FileNotFoundError:
                # Compiler binary not installed — try next
                continue

        # All compilers tried — raise the last meaningful error or a generic one
        if last_error:
            raise last_error
        raise Exception("No LaTeX compiler available locally (tectonic or pdflatex).")


async def compile_latex(tex_content: str, extra_files: dict | None = None) -> bytes:
    """
    Try external API first, fall back to local compiler.
    Returns raw PDF bytes.
    """
    try:
        return await compile_via_api(tex_content, extra_files)
    except Exception as api_err:
        print(f"[LaTeX API] Failed: {api_err}. Trying local compiler...")
        return await compile_local(tex_content, extra_files)
