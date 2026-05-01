import asyncio
import base64 as _base64
from fastapi import APIRouter, HTTPException
from fastapi.responses import Response
from models.resume import GenerateRequest
from services.template_service import render_template
from services.latex_service import compile_latex

router = APIRouter()


@router.post("/generate-pdf")
async def generate_pdf(request: GenerateRequest):
    """
    Accepts resume JSON + template name.
    Returns a compiled PDF as binary response.
    """
    try:
        # Step 1: Render LaTeX from Jinja2 template
        # render_template is synchronous (Jinja2 + LaTeX escaping) — run in thread pool
        tex_content = await asyncio.to_thread(render_template, request.resume, request.template)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Template rendering failed: {str(e)}")

    # Extract photo bytes for embedding in PDF
    extra_files: dict[str, bytes] = {}
    photo_b64: str = getattr(request.resume.personal, "photo", "") or ""
    if photo_b64:
        # Strip data-URL prefix if present: "data:image/jpeg;base64,..."
        if "," in photo_b64:
            photo_b64 = photo_b64.split(",", 1)[1]
        try:
            extra_files["photo.jpg"] = _base64.b64decode(photo_b64)
        except Exception:
            pass  # malformed photo — compile without it

    try:
        # Step 2: Compile LaTeX → PDF
        pdf_bytes = await compile_latex(tex_content, extra_files or None)
    except Exception as e:
        error_msg = str(e)
        # Surface LaTeX-specific errors with a clear prefix so the frontend
        # can show them without generic wrapping.
        if "LaTeX compilation error" in error_msg or "LaTeX compiler" in error_msg:
            raise HTTPException(status_code=500, detail=error_msg)
        raise HTTPException(status_code=500, detail=f"PDF compilation failed: {error_msg}")

    # Guard: ensure we actually got PDF bytes (magic bytes %PDF)
    if not pdf_bytes or not pdf_bytes.startswith(b"%PDF"):
        raise HTTPException(
            status_code=500,
            detail="PDF compilation produced invalid output. The LaTeX compiler may be unavailable."
        )

    # Step 3: Return PDF as download
    filename = f"resume_{request.template}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Content-Length": str(len(pdf_bytes)),
        }
    )


@router.post("/preview-latex")
async def preview_latex(request: GenerateRequest):
    """
    Returns the raw LaTeX source for debugging / power users.
    """
    try:
        tex_content = await asyncio.to_thread(render_template, request.resume, request.template)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Template rendering failed: {str(e)}")

    return Response(
        content=tex_content,
        media_type="text/plain",
        headers={
            "Content-Disposition": f'attachment; filename="resume_{request.template}.tex"'
        }
    )
