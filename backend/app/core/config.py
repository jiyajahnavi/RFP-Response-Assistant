from functools import lru_cache
from typing import List, Union, Optional
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "RFP Response Assistant"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    # CORS origins allowed for Angular
    CORS_ORIGINS: Union[List[str], str] = ["http://localhost:4200", "http://127.0.0.1:4200"]

    # Database configuration
    # Can be SQL Server (mssql+pyodbc://...) or SQLite (sqlite:///./rfp_assistant.db)
    DATABASE_URL: str = "sqlite:///./rfp_assistant.db"
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_TIMEOUT: int = 30
    DB_ECHO: bool = False

    # AI Configuration (Gemini API & Azure OpenAI compatible options)
    GEMINI_API_KEY: Optional[str] = None
    GEMINI_MODEL: str = "gemini-2.5-flash"
    GEMINI_EMBEDDING_MODEL: str = "gemini-embedding-2"
    AZURE_OPENAI_API_KEY: Optional[str] = None
    AZURE_OPENAI_ENDPOINT: Optional[str] = None
    AZURE_OPENAI_DEPLOYMENT_NAME: Optional[str] = "gpt-4o"
    AZURE_OPENAI_EMBEDDING_DEPLOYMENT: Optional[str] = "text-embedding-ada-002"

    # Local ChromaDB & RAG Vector Store Configuration
    CHROMA_PERSIST_DIRECTORY: str = "./chroma_db"
    CHROMA_COLLECTION_DOCUMENTS: str = "rfp_document_chunks"
    CHROMA_COLLECTION_LIBRARY: str = "rfp_response_library"
    CHROMA_ANONYMIZED_TELEMETRY: bool = False
    EMBEDDING_PROVIDER: str = "local"  # 'local' (all-MiniLM-L6-v2)
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    UPLOAD_STORAGE_DIR: str = "./uploads/knowledge"
    RAG_DEFAULT_TOP_K: int = 5
    RAG_MIN_SIMILARITY_SCORE: float = 0.25
    RAG_CHUNK_SIZE: int = 800
    RAG_CHUNK_OVERLAP: int = 120

    # Authentication & Google OAuth
    JWT_SECRET: str = "63c4979c6df44f02f2d0abcc68d1ff579c80b0f52634032c6306f7320e4bacfd"
    GOOGLE_CLIENT_ID: Optional[str] = None
    GOOGLE_CLIENT_SECRET: Optional[str] = None
    GOOGLE_REDIRECT_URI: Optional[str] = None

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            return [origin.strip() for origin in v.split(",") if origin.strip()]
        return v

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Cached singleton provider for application Settings (used for FastAPI DI)."""
    return Settings()


settings = get_settings()
