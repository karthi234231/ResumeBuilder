import asyncio

from fastapi import APIRouter, UploadFile, File, HTTPException
from services.parse_service import parse_resume_file

router = APIRouter()

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB


@router.post("/parse-resume")
async def parse_resume(file: UploadFile = File(...)):
    """
    Upload a PDF or DOCX resume.
    Returns structured JSON — no external APIs, regex-based extraction.
    """
    filename = file.filename or ""
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""

    if ext not in ("pdf", "docx", "doc"):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")

    file_bytes = await file.read()

    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail="File too large. Maximum 5 MB.")

    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        # parse_resume_file is synchronous (regex + optional Gemini Vision) —
        # run in thread pool to avoid blocking the async event loop
        result = await asyncio.to_thread(parse_resume_file, file_bytes, filename)
        return {"success": True, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Parsing failed: {str(e)}")
