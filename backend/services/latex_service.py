import httpx
import tempfile
import os
import asyncio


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


async def compile_via_api(tex_content: str) -> bytes:
    """Compile LaTeX via external API (latex.ytotech.com)."""
    payload = {
        "compiler": "pdflatex",
        "resources": [
            {
                "main": True,
                "content": tex_content
            }
        ]
    }
    async with httpx.AsyncClient(timeout=60.0) as client:
        response = await client.post(LATEX_API_URL, json=payload)
        if response.status_code == 201:
            return response.content
        raise Exception(f"LaTeX API error {response.status_code}: {response.text}")


async def compile_local(tex_content: str) -> bytes:
    """Compile LaTeX locally using pdflatex or tectonic."""
    with tempfile.TemporaryDirectory() as tmpdir:
        tex_path = os.path.join(tmpdir, "resume.tex")
        pdf_path = os.path.join(tmpdir, "resume.pdf")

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


async def compile_latex(tex_content: str) -> bytes:
    """
    Try external API first, fall back to local compiler.
    Returns raw PDF bytes.
    """
    try:
        return await compile_via_api(tex_content)
    except Exception as api_err:
        print(f"[LaTeX API] Failed: {api_err}. Trying local compiler...")
        return await compile_local(tex_content)
