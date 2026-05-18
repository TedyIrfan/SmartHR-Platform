import asyncio
import logging
import chromadb
from chromadb.config import Settings as ChromaSettings
from app.config import settings

logger = logging.getLogger(__name__)

COLLECTION_NAME = "sop_documents"
_client = None
_available = None


def _get_client():
    global _client, _available
    if _available is False:
        return None
    if _client is not None:
        return _client
    import time
    for attempt in range(3):
        try:
            _client = chromadb.HttpClient(
                host=settings.CHROMADB_HOST,
                port=settings.CHROMADB_PORT,
                settings=ChromaSettings(anonymized_telemetry=False),
            )
            _client.heartbeat()
            _available = True
            return _client
        except Exception:
            time.sleep(1)
    logger.warning("ChromaDB unavailable — SOP search disabled")
    _available = False
    _client = None
    return None


def _get_collection():
    client = _get_client()
    if client is None:
        return None
    return client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def chunk_text(text: str, chunk_size: int = 800, overlap: int = 100) -> list[str]:
    """Split text into overlapping chunks preserving semantic boundaries."""
    # Normalize: collapse multiple blank lines into double-newline (section boundary)
    import re
    text = re.sub(r"\n{3,}", "\n\n", text)

    # Split by double newline first (paragraphs / sections)
    sections = [s.strip() for s in text.split("\n\n") if s.strip()]

    chunks = []
    current = ""

    for section in sections:
        # Detect heading patterns (#, numbered, dashed)
        is_heading = bool(re.match(r"^(#{1,6}\s|\d+[\.\)]\s|[A-Z][A-Z\s]{3,}$)", section.strip()))
        is_list = bool(re.match(r"^([\-\*\•]\s|\d+[\.\)]\s)", section.strip()))
        is_table_row = "\t" in section or "|" in section

        # If chunk would overflow, start new
        if current and len(current) + len(section) + 2 > chunk_size:
            chunks.append(current.strip())
            current = ""

        # Heading: always start fresh section
        if is_heading and current:
            chunks.append(current.strip())
            current = section
            continue

        # Long section: split by sentence within it
        if len(section) > chunk_size:
            if current:
                chunks.append(current.strip())
                current = ""

            # For tables/lists, try to keep as one unit; if too big, split by line
            if is_table_row or is_list:
                lines = section.split("\n")
                sub = ""
                for line in lines:
                    if len(sub) + len(line) + 1 > chunk_size:
                        if sub:
                            chunks.append(sub.strip())
                        sub = line
                    else:
                        sub = (sub + "\n" + line).strip()
                if sub:
                    chunks.append(sub.strip())
            else:
                sentences = _split_by_sentence(section)
                sub = ""
                for sent in sentences:
                    if len(sub) + len(sent) + 1 > chunk_size:
                        if sub:
                            chunks.append(sub.strip())
                        sub = sent
                    else:
                        sub = (sub + " " + sent).strip()
                if sub:
                    chunks.append(sub.strip())
        else:
            if current:
                current = current + "\n\n" + section
            else:
                current = section

    if current.strip():
        chunks.append(current.strip())

    # Apply overlap
    if overlap > 0 and len(chunks) > 1:
        overlapped = [chunks[0]]
        for i in range(1, len(chunks)):
            prev = chunks[i - 1]
            prev_tail = prev[-overlap:] if len(prev) > overlap else prev
            overlapped.append(prev_tail + "\n" + chunks[i])
        return overlapped

    return chunks


def _split_by_sentence(text: str) -> list[str]:
    import re
    return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]


async def add_document(doc_id: str, text: str, metadata: dict) -> int:
    collection = _get_collection()
    if collection is None:
        return 0
    chunks = chunk_text(text)
    if not chunks:
        return 0

    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    metadatas = [{**metadata, "chunk_index": i} for i in range(len(chunks))]

    def _upsert():
        collection = _get_collection()
        collection.upsert(documents=chunks, ids=ids, metadatas=metadatas)

    await asyncio.to_thread(_upsert)
    return len(chunks)


async def delete_document(doc_id: str):
    collection = _get_collection()
    if collection is None:
        return
    def _delete():
        collection = _get_collection()
        try:
            results = collection.get(where={"doc_id": doc_id})
            if results["ids"]:
                collection.delete(ids=results["ids"])
        except Exception:
            pass

    await asyncio.to_thread(_delete)


async def query_similar(query_text: str, n_results: int = 5) -> list[dict]:
    collection = _get_collection()
    if collection is None:
        return []
    def _query():
        collection = _get_collection()
        results = collection.query(query_texts=[query_text], n_results=n_results)
        sources = []
        if results["ids"] and results["ids"][0]:
            for i, chunk_id in enumerate(results["ids"][0]):
                metadata = results["metadatas"][0][i] if results.get("metadatas") else {}
                distance = results["distances"][0][i] if results.get("distances") else 0
                full_text = results["documents"][0][i] if results.get("documents") else ""
                sources.append({
                    "chunk_id": chunk_id,
                    "doc_id": metadata.get("doc_id", ""),
                    "filename": metadata.get("filename", ""),
                    "title": metadata.get("title", ""),
                    "content": full_text,
                    "excerpt": (full_text[:200] + "...") if len(full_text) > 200 else full_text,
                    "score": round(1 - distance, 4) if distance else 1.0,
                })
        return sources

    return await asyncio.to_thread(_query)


async def get_all_document_ids() -> set[str]:
    collection = _get_collection()
    if collection is None:
        return set()
    def _get():
        collection = _get_collection()
        results = collection.get()
        doc_ids = set()
        if results.get("metadatas"):
            for meta in results["metadatas"]:
                if meta and meta.get("doc_id"):
                    doc_ids.add(meta["doc_id"])
        return doc_ids

    return await asyncio.to_thread(_get)
