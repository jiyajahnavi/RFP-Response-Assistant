from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi import status
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.dependencies import get_rfp_service
from app.main import app
from app.models.entities import RFP, RFPQuestion, ResponseLibrary
from app.repositories.rfp_repository import RFPRepository
from app.services.ai_service import AIService
from app.services.enterprise_service import EnterpriseWorkflowEngine
from app.services.rfp_service import RFPService


def test_fastapi_dependency_override_for_rfp_service(client: TestClient):
    """Verify FastAPI endpoints resolve RFPService via DI and support dependency_overrides."""
    stub_rfp = SimpleNamespace(
        RfpId=42,
        Title="Injected RFP",
        CustomerName="DI Corp",
        Description="Injected via dependency_overrides",
        DueDate=None,
        Status="Draft",
        CreatedBy=None,
        CreatedDate=datetime.now(timezone.utc),
        UpdatedDate=datetime.now(timezone.utc),
    )
    mock_service = MagicMock(spec=RFPService)
    mock_service.list_rfps.return_value = [stub_rfp]

    app.dependency_overrides[get_rfp_service] = lambda: mock_service
    try:
        res = client.get("/api/v1/rfps")
        assert res.status_code == status.HTTP_200_OK
        body = res.json()
        assert len(body) == 1
        assert body[0]["RfpId"] == 42
        assert body[0]["Title"] == "Injected RFP"
        mock_service.list_rfps.assert_called_once_with(skip=0, limit=20)
    finally:
        app.dependency_overrides.pop(get_rfp_service, None)


def test_constructor_injection_rfp_service_and_workflow_engine(db_session: Session):
    """Verify repositories and services compose cleanly via Constructor Injection."""
    mock_repo = MagicMock(spec=RFPRepository)
    mock_repo.get_all.return_value = []

    service = RFPService(repository=mock_repo)
    assert service.list_rfps(skip=5, limit=10) == []
    mock_repo.get_all.assert_called_once_with(skip=5, limit=10)

    mock_ai = MagicMock(spec=AIService)
    engine = EnterpriseWorkflowEngine(db=db_session, ai_service=mock_ai, rfp_repo=mock_repo)
    assert engine.ai is mock_ai
    assert engine.rfp_repo is mock_repo


def test_ai_service_injected_client_and_embedding_lru_cache(db_session: Session):
    """Verify AIService uses injected ai_client and caches repeated embedding lookups in O(1)."""
    AIService.clear_embedding_cache()

    fake_embedding_resp = SimpleNamespace(embeddings=[SimpleNamespace(values=[0.8, 0.6, 0.0])])
    mock_models = MagicMock()
    mock_models.embed_content.return_value = fake_embedding_resp
    mock_ai_client = SimpleNamespace(models=mock_models)

    lib = ResponseLibrary(
        Question="How do you encrypt data?",
        Answer="AES-256 at rest and TLS 1.3 in transit.",
        Category="Security & Compliance",
        Technology="Cloud Security",
    )
    db_session.add(lib)
    db_session.commit()

    ai_service = AIService(db=db_session, ai_client=mock_ai_client)

    emb1 = ai_service.get_embedding("encryption security")
    emb2 = ai_service.get_embedding("  encryption security  ")
    assert emb1 == [0.8, 0.6, 0.0]
    assert emb2 == [0.8, 0.6, 0.0]
    # Second call hits LRU cache -> only 1 external API call
    assert mock_models.embed_content.call_count == 1

    # Search uses cached query embedding + caches library embedding across repeated searches
    res1 = ai_service.search_all_knowledge("encryption security", top_k=3)
    calls_after_first_search = mock_models.embed_content.call_count
    res2 = ai_service.search_all_knowledge("encryption security", top_k=3)
    assert len(res1) == 1
    assert len(res2) == 1
    assert mock_models.embed_content.call_count == calls_after_first_search


def test_compliance_matrix_idempotency_and_auth_di(client: TestClient, db_session: Session):
    """Verify AuthService DI endpoints and Compliance Matrix preloaded O(1) idempotency."""
    # Auth config endpoint works (verifies settings DI fix)
    cfg = client.get("/api/v1/auth/config")
    assert cfg.status_code == status.HTTP_200_OK
    assert "google_client_id" in cfg.json()

    # Register & login via AuthService DI
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "display_name": "DI Architect",
            "email": "di.architect@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert reg.status_code == status.HTTP_201_CREATED
    token = reg.json()["access_token"]

    me = client.get(f"/api/v1/auth/me?token={token}")
    assert me.status_code == status.HTTP_200_OK
    assert me.json()["email"] == "di.architect@example.com"

    # Compliance matrix idempotency
    rfp = RFP(Title="DI RFP", CustomerName="DI Client", Status="Draft")
    db_session.add(rfp)
    db_session.commit()
    db_session.refresh(rfp)

    q1 = RFPQuestion(RfpId=rfp.RfpId, QuestionText="Do you have SOC 2?", Category="Security & Compliance", Sequence=1)
    q2 = RFPQuestion(RfpId=rfp.RfpId, QuestionText="What is your SLA?", Category="Support & SLA", Sequence=2)
    db_session.add_all([q1, q2])
    db_session.commit()

    ai_service = AIService(db=db_session)
    first_pass = ai_service.generate_compliance_matrix(rfp.RfpId)
    second_pass = ai_service.generate_compliance_matrix(rfp.RfpId)
    assert len(first_pass) == 2
    assert len(second_pass) == 2
    assert [a.AssessmentId for a in first_pass] == [a.AssessmentId for a in second_pass]
