from io import BytesIO


def parse_pdf(file_content: bytes, filename: str) -> str:
    from pypdf import PdfReader
    reader = PdfReader(BytesIO(file_content))
    text_parts = []
    for i, page in enumerate(reader.pages):
        page_text = page.extract_text()
        if page_text:
            text_parts.append(page_text)
    if not text_parts:
        raise ValueError(f"PDF {filename} tidak mengandung teks yang bisa diekstrak (mungkin scanned/image PDF)")
    return "\n\n".join(text_parts)


def parse_docx(file_content: bytes, filename: str) -> str:
    from docx import Document
    doc = Document(BytesIO(file_content))
    text_parts = []
    for para in doc.paragraphs:
        if para.text.strip():
            text_parts.append(para.text.strip())
    if not text_parts:
        raise ValueError(f"DOCX {filename} kosong atau tidak mengandung teks")
    return "\n".join(text_parts)


async def extract_text(file_content: bytes, filename: str) -> str:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext == "pdf":
        return parse_pdf(file_content, filename)
    elif ext == "docx":
        return parse_docx(file_content, filename)
    else:
        raise ValueError(f"Format file {ext} tidak didukung. Gunakan PDF atau DOCX.")
