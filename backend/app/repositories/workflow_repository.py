from typing import Dict, List, Optional
from sqlalchemy import delete, select, func
from sqlalchemy.orm import Session, selectinload

from app.models.entities import (
    ApplicationUser,
    RFPResponse,
    ResponseVersion,
    ResponseLibrary,
    DocumentKnowledge,
    DocumentChunk,
    ComplianceAssessment,
    RiskAssessment,
    AIWorkflowRun,
    AuditLog,
    Notification,
)


class ResponseRepository:
    """Repository encapsulating database operations for RFP Responses, Versions, and Library."""

    def __init__(self, db: Session):
        self.db = db

    def get_response_by_id(self, response_id: int) -> Optional[RFPResponse]:
        return self.db.get(RFPResponse, response_id)

    def get_response_by_question_id(self, question_id: int) -> Optional[RFPResponse]:
        stmt = (
            select(RFPResponse)
            .options(
                selectinload(RFPResponse.versions),
                selectinload(RFPResponse.approver),
            )
            .where(RFPResponse.QuestionId == question_id)
        )
        return self.db.scalars(stmt).first()

    def get_max_version_number(self, response_id: int) -> int:
        stmt = select(func.max(ResponseVersion.VersionNumber)).where(
            ResponseVersion.ResponseId == response_id
        )
        return self.db.scalar(stmt) or 0

    def get_versions_for_response(self, response_id: int) -> List[ResponseVersion]:
        stmt = (
            select(ResponseVersion)
            .where(ResponseVersion.ResponseId == response_id)
            .order_by(ResponseVersion.VersionNumber.desc())
        )
        return list(self.db.scalars(stmt).all())

    def list_library_entries(
        self,
        category: Optional[str] = None,
        skip: int = 0,
        limit: int = 50,
    ) -> List[ResponseLibrary]:
        stmt = select(ResponseLibrary)
        if category:
            stmt = stmt.where(ResponseLibrary.Category == category)
        stmt = stmt.offset(skip).limit(limit).order_by(ResponseLibrary.CreatedDate.desc())
        return list(self.db.scalars(stmt).all())

    def get_library_entry_by_id(self, library_id: int) -> Optional[ResponseLibrary]:
        return self.db.get(ResponseLibrary, library_id)

    def find_library_entry_by_qa(self, question: str, answer: str) -> Optional[ResponseLibrary]:
        stmt = select(ResponseLibrary).where(
            ResponseLibrary.Question == question,
            ResponseLibrary.Answer == answer,
        )
        return self.db.scalars(stmt).first()

    def create_library_entry(self, entry: ResponseLibrary) -> ResponseLibrary:
        self.db.add(entry)
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def update_library_entry(self, entry: ResponseLibrary) -> ResponseLibrary:
        self.db.commit()
        self.db.refresh(entry)
        return entry

    def delete_library_entry(self, entry: ResponseLibrary) -> None:
        self.db.delete(entry)
        self.db.commit()


class EnterpriseRepository:
    """Repository encapsulating RAG documents, compliance, risk, workflow runs, audit logs, and notifications."""

    def __init__(self, db: Session):
        self.db = db

    def list_chunks_with_documents(
        self,
        rfp_id: Optional[int] = None,
        tenant_id: Optional[str] = None,
    ) -> List[DocumentChunk]:
        """Eager-loads DocumentKnowledge with each chunk to prevent N+1 queries."""
        stmt = select(DocumentChunk).options(selectinload(DocumentChunk.document))
        if rfp_id is not None or tenant_id is not None:
            stmt = stmt.join(DocumentKnowledge)
        if rfp_id is not None:
            stmt = stmt.where(
                (DocumentKnowledge.RfpId == rfp_id) | (DocumentKnowledge.RfpId.is_(None))
            )
        if tenant_id is not None:
            stmt = stmt.where(DocumentKnowledge.TenantId == tenant_id)
        return list(self.db.scalars(stmt).all())

    def list_documents(
        self,
        rfp_id: Optional[int] = None,
        department: Optional[str] = None,
        tenant_id: Optional[str] = None,
        status: Optional[str] = None,
    ) -> List[DocumentKnowledge]:
        stmt = select(DocumentKnowledge).where(
            DocumentKnowledge.Department.is_(None)
            | (DocumentKnowledge.Department != "RFP Source Document")
        )
        if rfp_id is not None:
            stmt = stmt.where(DocumentKnowledge.RfpId == rfp_id)
        if department:
            stmt = stmt.where(DocumentKnowledge.Department == department)
        if tenant_id is not None:
            stmt = stmt.where(DocumentKnowledge.TenantId == tenant_id)
        if status:
            stmt = stmt.where(DocumentKnowledge.Status == status)
        return list(self.db.scalars(stmt.order_by(DocumentKnowledge.UploadedDate.desc())).all())

    def get_document_by_id(self, document_id: int) -> Optional[DocumentKnowledge]:
        return self.db.get(DocumentKnowledge, document_id)

    def get_document_with_chunks(self, document_id: int) -> Optional[DocumentKnowledge]:
        stmt = (
            select(DocumentKnowledge)
            .options(selectinload(DocumentKnowledge.chunks))
            .where(DocumentKnowledge.DocumentId == document_id)
        )
        return self.db.scalars(stmt).first()

    def find_duplicate_document(
        self,
        content_hash: str,
        tenant_id: str,
        rfp_id: Optional[int] = None,
    ) -> Optional[DocumentKnowledge]:
        stmt = select(DocumentKnowledge).where(
            DocumentKnowledge.ContentHash == content_hash,
            DocumentKnowledge.TenantId == tenant_id,
            DocumentKnowledge.Status == "Indexed",
        )
        if rfp_id is not None:
            stmt = stmt.where(DocumentKnowledge.RfpId == rfp_id)
        else:
            stmt = stmt.where(DocumentKnowledge.RfpId.is_(None))
        return self.db.scalars(stmt).first()

    def delete_chunks_for_document(self, document_id: int) -> int:
        result = self.db.execute(
            delete(DocumentChunk).where(DocumentChunk.DocumentId == document_id)
        )
        return int(result.rowcount or 0)

    def delete_document(self, doc: DocumentKnowledge) -> None:
        self.db.delete(doc)
        self.db.commit()

    def get_compliance_by_rfp(self, rfp_id: int) -> List[ComplianceAssessment]:
        stmt = (
            select(ComplianceAssessment)
            .where(ComplianceAssessment.RfpId == rfp_id)
            .order_by(ComplianceAssessment.RequirementId)
        )
        return list(self.db.scalars(stmt).all())

    def get_compliance_map_by_rfp(self, rfp_id: int) -> Dict[int, ComplianceAssessment]:
        """Preload existing compliance items keyed by QuestionId for O(1) lookup."""
        items = self.get_compliance_by_rfp(rfp_id)
        return {item.QuestionId: item for item in items if item.QuestionId is not None}

    def get_compliance_by_id(self, assessment_id: int) -> Optional[ComplianceAssessment]:
        return self.db.get(ComplianceAssessment, assessment_id)

    def get_risks_by_rfp(self, rfp_id: int) -> List[RiskAssessment]:
        stmt = select(RiskAssessment).where(RiskAssessment.RfpId == rfp_id)
        return list(self.db.scalars(stmt).all())

    def get_latest_workflow_run(self, rfp_id: int) -> Optional[AIWorkflowRun]:
        stmt = (
            select(AIWorkflowRun)
            .where(AIWorkflowRun.RfpId == rfp_id)
            .order_by(AIWorkflowRun.RunId.desc())
        )
        return self.db.scalars(stmt).first()

    def list_audit_logs(self, limit: int = 50) -> List[AuditLog]:
        """Eager-load AuditLog.user to prevent N+1 queries when formatting display names."""
        stmt = (
            select(AuditLog)
            .options(selectinload(AuditLog.user))
            .order_by(AuditLog.Timestamp.desc())
            .limit(limit)
        )
        return list(self.db.scalars(stmt).all())

    def list_notifications(self, limit: int = 30) -> List[Notification]:
        stmt = select(Notification).order_by(Notification.CreatedDate.desc()).limit(limit)
        return list(self.db.scalars(stmt).all())


class UserRepository:
    """Repository encapsulating ApplicationUser queries and mutations."""

    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, user_id: int) -> Optional[ApplicationUser]:
        return self.db.get(ApplicationUser, user_id)

    def get_by_email(self, email: str) -> Optional[ApplicationUser]:
        stmt = select(ApplicationUser).where(ApplicationUser.Email == email)
        return self.db.scalar(stmt)

    def get_first_user(self) -> Optional[ApplicationUser]:
        stmt = select(ApplicationUser).order_by(ApplicationUser.UserId.asc())
        return self.db.scalar(stmt)

    def get_latest_user(self) -> Optional[ApplicationUser]:
        stmt = select(ApplicationUser).order_by(ApplicationUser.UserId.desc())
        return self.db.scalar(stmt)

    def create(self, user: ApplicationUser) -> ApplicationUser:
        self.db.add(user)
        self.db.commit()
        self.db.refresh(user)
        return user

    def update(self, user: ApplicationUser) -> ApplicationUser:
        self.db.commit()
        self.db.refresh(user)
        return user
