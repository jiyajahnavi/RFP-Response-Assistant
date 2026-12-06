import pytest
from datetime import datetime, timezone
import chromadb
from chromadb.config import Settings as ChromaSettings
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

from app.core.database import Base, get_db
from app.main import app
import app.services.vector_store as vector_store_module
from app.services.vector_store import ChromaVectorStore

# In-memory SQLite database isolated for test execution
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(autouse=True)
def clean_database(tmp_path, monkeypatch):
    """Create fresh SQL tables, isolated upload storage, and isolated ChromaDB per test."""
    Base.metadata.create_all(bind=engine)

    from app.core.config import settings
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(settings, "UPLOAD_STORAGE_DIR", str(upload_dir))

    chroma_dir = tmp_path / "chroma_test_db"
    isolated_client = chromadb.PersistentClient(
        path=str(chroma_dir),
        settings=ChromaSettings(anonymized_telemetry=False, allow_reset=True),
    )
    isolated_store = ChromaVectorStore(
        persist_directory=str(chroma_dir),
        client=isolated_client,
    )
    monkeypatch.setattr(vector_store_module, "get_chroma_vector_store", lambda: isolated_store)
    import app.core.dependencies as deps_module
    monkeypatch.setattr(deps_module, "get_chroma_vector_store", lambda: isolated_store)
    import app.services.ai_service as ai_module
    monkeypatch.setattr(ai_module, "get_chroma_vector_store", lambda: isolated_store)
    import app.services.enterprise_service as ent_module
    monkeypatch.setattr(ent_module, "get_chroma_vector_store", lambda: isolated_store)

    yield

    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def db_session():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.rollback()
        db.close()


@pytest.fixture
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
