from pydantic import BaseModel
from typing import Optional


class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    session_id: str
    message: str
    sources: list[dict] = []


class DocumentResponse(BaseModel):
    id: str
    filename: str
    title: Optional[str] = None
    file_size: int
    chunk_count: int
    description: Optional[str] = None
    uploaded_by: str
    created_at: str

    @staticmethod
    def from_doc(doc) -> dict:
        if isinstance(doc, dict):
            return {
                "id": doc.get("id", ""),
                "filename": doc.get("filename", ""),
                "title": doc.get("title"),
                "file_size": doc.get("file_size", 0),
                "chunk_count": doc.get("chunk_count", 0),
                "description": doc.get("description"),
                "uploaded_by": doc.get("uploaded_by", ""),
                "created_at": str(doc.get("created_at", "")),
            }
        return {
            "id": doc.id,
            "filename": doc.filename,
            "title": doc.title,
            "file_size": doc.file_size,
            "chunk_count": doc.chunk_count,
            "description": doc.description,
            "uploaded_by": doc.uploaded_by,
            "created_at": str(doc.created_at),
        }


class DocumentUploadResponse(BaseModel):
    message: str
    document: DocumentResponse


class ChatSessionResponse(BaseModel):
    id: str
    title: Optional[str] = None
    created_at: str
    updated_at: str
    message_count: int = 0


class ChatHistoryResponse(BaseModel):
    session_id: str
    title: Optional[str] = None
    messages: list[dict]
