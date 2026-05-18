import uuid
import os
from pathlib import Path
from fastapi import UploadFile, HTTPException
from app.config import settings

UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


async def upload_file(file: UploadFile, folder: str, content_type: str | None = None) -> str:
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        # Fallback: save locally
        ext = file.filename.split(".")[-1] if file.filename and "." in file.filename else "bin"
        unique_name = f"{uuid.uuid4().hex}.{ext}"
        file_dir = UPLOAD_DIR / folder
        file_dir.mkdir(parents=True, exist_ok=True)
        filepath = file_dir / unique_name
        contents = await file.read()
        filepath.write_bytes(contents)
        return f"/api/files/{folder}/{unique_name}"

    try:
        from supabase import create_client, Client

        supabase: Client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)

        ext = file.filename.split(".")[-1] if file.filename and "." in file.filename else "bin"
        unique_name = f"{folder}/{uuid.uuid4().hex}.{ext}"

        contents = await file.read()

        mime = content_type or "application/octet-stream"

        result = supabase.storage.from_(settings.SUPABASE_BUCKET).upload(
            path=unique_name,
            file=contents,
            file_options={"content-type": mime},
        )

        public_url = supabase.storage.from_(settings.SUPABASE_BUCKET).get_public_url(unique_name)

        return public_url

    except ImportError:
        raise HTTPException(status_code=500, detail="Library supabase tidak terinstall")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal upload file: {str(e)}")
