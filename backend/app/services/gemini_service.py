from functools import lru_cache
from typing import Any, Protocol, runtime_checkable
from google import genai
from app.core.config import settings


@runtime_checkable
class AIProviderProtocol(Protocol):
    """Protocol defining the interface for an injectable LLM/Embedding provider."""

    @property
    def models(self) -> Any:
        ...


@lru_cache(maxsize=1)
def get_gemini_client() -> genai.Client:
    """Singleton factory for the Google GenAI client, injectable via FastAPI Depends."""
    return genai.Client(
        api_key=settings.GEMINI_API_KEY,
        http_options={"api_version": "v1beta"},
    )


client = get_gemini_client()


def test_gemini() -> str:
    response = client.models.generate_content(
        model=settings.GEMINI_MODEL,
        contents="Explain what an RFP is in two sentences.",
    )
    return response.text
