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
        tex_content = render_template(request.resume, request.template)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Template rendering failed: {str(e)}")

    try:
        # Step 2: Compile LaTeX → PDF
        pdf_bytes = await compile_latex(tex_content)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF compilation failed: {str(e)}")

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
        tex_content = render_template(request.resume, request.template)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    return Response(
        content=tex_content,
        media_type="text/plain",
        headers={
            "Content-Disposition": f'attachment; filename="resume_{request.template}.tex"'
        }
    )
