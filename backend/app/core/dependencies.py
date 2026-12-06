"""
Centralized Dependency Injection (IoC) providers for FastAPI routes and services.

Architecture:
    DB Session (get_db) / Settings (get_settings) / AI Client (get_gemini_client)
        -> Repositories (RFPRepository, ResponseRepository, EnterpriseRepository, UserRepository)
            -> Services (RFPService, AIService, WorkflowService, ExportAnalyticsService,
                         EnterpriseWorkflowEngine, DocumentKnowledgeService, AuditNotificationService, AuthService)
                -> FastAPI Endpoint Controllers (via Depends / Annotated aliases)
"""

from typing import Annotated, Any
from fastapi import Depends
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.repositories.rfp_repository import RFPRepository
from app.repositories.workflow_repository import (
    EnterpriseRepository,
    ResponseRepository,
    UserRepository,
)
from app.services.ai_service import AIService
from app.services.auth_service import AuthService
from app.services.enterprise_service import (
    AuditNotificationService,
    DocumentKnowledgeService,
    EnterpriseWorkflowEngine,
)
from app.services.gemini_service import get_gemini_client
from app.services.rfp_service import RFPService
from app.services.vector_store import ChromaVectorStore, get_chroma_vector_store
from app.services.workflow_service import ExportAnalyticsService, WorkflowService


# -----------------------------------------------------------------------------
# Infrastructure Providers
# -----------------------------------------------------------------------------
def get_app_settings() -> Settings:
    return get_settings()


def get_ai_client() -> Any:
    return get_gemini_client()


def get_vector_store() -> ChromaVectorStore:
    return get_chroma_vector_store()


# -----------------------------------------------------------------------------
# Repository Providers
# -----------------------------------------------------------------------------
def get_rfp_repository(db: Session = Depends(get_db)) -> RFPRepository:
    return RFPRepository(db)


def get_response_repository(db: Session = Depends(get_db)) -> ResponseRepository:
    return ResponseRepository(db)


def get_enterprise_repository(db: Session = Depends(get_db)) -> EnterpriseRepository:
    return EnterpriseRepository(db)


def get_user_repository(db: Session = Depends(get_db)) -> UserRepository:
    return UserRepository(db)


# -----------------------------------------------------------------------------
# Service Providers (Constructor Injection)
# -----------------------------------------------------------------------------
def get_rfp_service(
    rfp_repo: RFPRepository = Depends(get_rfp_repository),
    vector_store: ChromaVectorStore = Depends(get_vector_store),
) -> RFPService:
    return RFPService(repository=rfp_repo, vector_store=vector_store)


def get_ai_service(
    db: Session = Depends(get_db),
    ai_client: Any = Depends(get_ai_client),
    enterprise_repo: EnterpriseRepository = Depends(get_enterprise_repository),
    response_repo: ResponseRepository = Depends(get_response_repository),
    rfp_repo: RFPRepository = Depends(get_rfp_repository),
    vector_store: ChromaVectorStore = Depends(get_vector_store),
) -> AIService:
    return AIService(
        db=db,
        ai_client=ai_client,
        enterprise_repo=enterprise_repo,
        response_repo=response_repo,
        rfp_repo=rfp_repo,
        vector_store=vector_store,
    )


def get_workflow_service(
    db: Session = Depends(get_db),
    response_repo: ResponseRepository = Depends(get_response_repository),
    rfp_repo: RFPRepository = Depends(get_rfp_repository),
    vector_store: ChromaVectorStore = Depends(get_vector_store),
) -> WorkflowService:
    return WorkflowService(db=db, response_repo=response_repo, rfp_repo=rfp_repo, vector_store=vector_store)


def get_export_analytics_service(
    db: Session = Depends(get_db),
    rfp_repo: RFPRepository = Depends(get_rfp_repository),
) -> ExportAnalyticsService:
    return ExportAnalyticsService(db=db, rfp_repo=rfp_repo)


def get_enterprise_workflow_engine(
    db: Session = Depends(get_db),
    ai_service: AIService = Depends(get_ai_service),
    rfp_repo: RFPRepository = Depends(get_rfp_repository),
    enterprise_repo: EnterpriseRepository = Depends(get_enterprise_repository),
) -> EnterpriseWorkflowEngine:
    return EnterpriseWorkflowEngine(
        db=db,
        ai_service=ai_service,
        rfp_repo=rfp_repo,
        enterprise_repo=enterprise_repo,
    )


def get_document_knowledge_service(
    db: Session = Depends(get_db),
    ai_service: AIService = Depends(get_ai_service),
    enterprise_repo: EnterpriseRepository = Depends(get_enterprise_repository),
    ai_client: Any = Depends(get_ai_client),
    vector_store: ChromaVectorStore = Depends(get_vector_store),
) -> DocumentKnowledgeService:
    return DocumentKnowledgeService(
        db=db,
        ai_service=ai_service,
        enterprise_repo=enterprise_repo,
        ai_client=ai_client,
        vector_store=vector_store,
    )


def get_audit_notification_service(
    db: Session = Depends(get_db),
    enterprise_repo: EnterpriseRepository = Depends(get_enterprise_repository),
) -> AuditNotificationService:
    return AuditNotificationService(db=db, enterprise_repo=enterprise_repo)


def get_auth_service(
    user_repo: UserRepository = Depends(get_user_repository),
    app_settings: Settings = Depends(get_app_settings),
) -> AuthService:
    return AuthService(user_repo=user_repo, app_settings=app_settings)


# -----------------------------------------------------------------------------
# Annotated Type Aliases for Clean Endpoint Signatures
# -----------------------------------------------------------------------------
SettingsDep = Annotated[Settings, Depends(get_app_settings)]
DBSessionDep = Annotated[Session, Depends(get_db)]
RFPRepositoryDep = Annotated[RFPRepository, Depends(get_rfp_repository)]
ResponseRepositoryDep = Annotated[ResponseRepository, Depends(get_response_repository)]
EnterpriseRepositoryDep = Annotated[EnterpriseRepository, Depends(get_enterprise_repository)]
RFPServiceDep = Annotated[RFPService, Depends(get_rfp_service)]
AIServiceDep = Annotated[AIService, Depends(get_ai_service)]
WorkflowServiceDep = Annotated[WorkflowService, Depends(get_workflow_service)]
ExportAnalyticsServiceDep = Annotated[ExportAnalyticsService, Depends(get_export_analytics_service)]
EnterpriseWorkflowEngineDep = Annotated[EnterpriseWorkflowEngine, Depends(get_enterprise_workflow_engine)]
DocumentKnowledgeServiceDep = Annotated[DocumentKnowledgeService, Depends(get_document_knowledge_service)]
AuditNotificationServiceDep = Annotated[AuditNotificationService, Depends(get_audit_notification_service)]
AuthServiceDep = Annotated[AuthService, Depends(get_auth_service)]
VectorStoreDep = Annotated[ChromaVectorStore, Depends(get_vector_store)]
