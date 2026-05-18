from openai import AsyncOpenAI
from app.config import settings


_client: AsyncOpenAI = None


def _get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        _client = AsyncOpenAI(
            api_key=settings.LLM_API_KEY or "sk-placeholder",
            base_url=settings.LLM_API_BASE.rstrip("/"),
        )
    return _client


async def chat_completion(
    messages: list[dict],
    temperature: float = 0.3,
    max_tokens: int = 2048,
) -> str:
    if not settings.LLM_API_KEY:
        return _fallback_response(messages)

    client = _get_client()
    response = await client.chat.completions.create(
        model=settings.LLM_MODEL,
        messages=messages,
        temperature=temperature,
        max_tokens=max_tokens,
    )
    return response.choices[0].message.content


def _fallback_response(messages: list[dict]) -> str:
    last_message = messages[-1]["content"] if messages else ""
    return (
        "Fitur AI Assistant belum dikonfigurasi.\n"
        "Silakan isi LLM_API_KEY di file .env dengan API key dari OpenCode.\n\n"
        f"Anda bertanya: \"{last_message[:100]}{'...' if len(last_message) > 100 else ''}\"\n\n"
        "Setelah API key diisi dan backend di-restart, AI akan bisa menjawab pertanyaan Anda."
    )
