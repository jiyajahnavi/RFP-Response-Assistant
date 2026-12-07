import enum
from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    Boolean,
    Float,
    ForeignKey,
    Index,
    JSON,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


def utcnow():
    return datetime.now(timezone.utc)


class RfpStatus(str, enum.Enum):
    DRAFT = "Draft"
    IN_PROGRESS = "In Progress"
    IN_REVIEW = "In Review"
    COMPLETED = "Completed"
    ARCHIVED = "Archived"


class QuestionStatus(str, enum.Enum):
    PENDING = "Pending"
    IN_PROGRESS = "In Progress"
    ANSWERED = "Answered"
    REVIEWED = "Reviewed"


class ResponseStatus(str, enum.Enum):
    DRAFT = "Draft"
    IN_REVIEW = "In Review"
    APPROVED = "Approved"
    REJECTED = "Rejected"


class ComplianceStatus(str, enum.Enum):
    COMPLIANT = "Compliant"
    PARTIALLY_COMPLIANT = "Partially Compliant"
    NON_COMPLIANT = "Non-Compliant"
    NEEDS_REVIEW = "Needs Review"


class RiskSeverity(str, enum.Enum):
    HIGH = "High"
    MEDIUM = "Medium"
    LOW = "Low"


class EvidenceStatus(str, enum.Enum):
    FULLY_SUPPORTED = "Fully Supported"
    PARTIALLY_SUPPORTED = "Partially Supported"
    UNSUPPORTED = "Unsupported"
    REQUIRES_HUMAN_REVIEW = "Requires Human Review"


# =============================================================================
# Core Identity & Existing Relational Entities
# =============================================================================

class ApplicationUser(Base):
    __tablename__ = "application_users"

    UserId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    DisplayName = Column(String(100), nullable=False)
    Email = Column(String(255), unique=True, nullable=False, index=True)
    PasswordHash = Column(String(255), nullable=True)
    Role = Column(String(50), nullable=False, default="Company Manager")  # Company Manager, Proposal Staff, Reviewer, Admin
    Company = Column(String(150), nullable=True, default="Enterprise Corporate")
    AuthProvider = Column(String(50), nullable=False, default="local")  # 'local', 'google'
    AvatarUrl = Column(String(500), nullable=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    rfps_created = relationship("RFP", back_populates="creator", foreign_keys="RFP.CreatedBy")
    responses_updated = relationship("RFPResponse", back_populates="updater", foreign_keys="RFPResponse.UpdatedBy")
    responses_approved = relationship("RFPResponse", back_populates="approver", foreign_keys="RFPResponse.ApprovedBy")
    audit_logs = relationship("AuditLog", back_populates="user")
    notifications = relationship("Notification", back_populates="user")


class RFP(Base):
    __tablename__ = "rfps"

    RfpId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    Title = Column(String(255), nullable=False, index=True)
    CustomerName = Column(String(255), nullable=False, index=True)
    Description = Column(Text, nullable=True)
    DueDate = Column(DateTime, nullable=True)
    EstimatedValue = Column(Float, nullable=True)
    Status = Column(String(50), nullable=False, default=RfpStatus.DRAFT.value)
    CreatedBy = Column(Integer, ForeignKey("application_users.UserId"), nullable=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)
    UpdatedDate = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    # Relationships
    creator = relationship("ApplicationUser", back_populates="rfps_created", foreign_keys=[CreatedBy])
    questions = relationship("RFPQuestion", back_populates="rfp", cascade="all, delete-orphan", order_by="RFPQuestion.Sequence")
    library_entries = relationship("ResponseLibrary", back_populates="source_rfp")
    compliance_items = relationship("ComplianceAssessment", back_populates="rfp", cascade="all, delete-orphan")
    risk_items = relationship("RiskAssessment", back_populates="rfp", cascade="all, delete-orphan")
    documents = relationship("DocumentKnowledge", back_populates="rfp", cascade="all, delete-orphan")
    source_documents = relationship("RFPSourceDocument", back_populates="rfp", cascade="all, delete-orphan", order_by="RFPSourceDocument.UploadedDate.desc()")
    workflow_runs = relationship("AIWorkflowRun", back_populates="rfp", cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_rfps_status_duedate", "Status", "DueDate"),
    )


class RFPQuestion(Base):
    __tablename__ = "rfp_questions"

    QuestionId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    RfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="CASCADE"), nullable=False, index=True)
    QuestionText = Column(Text, nullable=False)
    Category = Column(String(100), nullable=True, index=True)
    Sequence = Column(Integer, nullable=False, default=1)
    Status = Column(String(50), nullable=False, default=QuestionStatus.PENDING.value)
    AssignedTo = Column(Integer, ForeignKey("application_users.UserId", ondelete="SET NULL"), nullable=True, index=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    rfp = relationship("RFP", back_populates="questions")
    assigned_user = relationship("ApplicationUser", foreign_keys=[AssignedTo])
    responses = relationship("RFPResponse", back_populates="question", cascade="all, delete-orphan")
    compliance_item = relationship("ComplianceAssessment", back_populates="question", uselist=False, cascade="all, delete-orphan")

    __table_args__ = (
        Index("ix_rfp_questions_rfpid_seq", "RfpId", "Sequence"),
    )


class RFPResponse(Base):
    __tablename__ = "rfp_responses"

    ResponseId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    QuestionId = Column(Integer, ForeignKey("rfp_questions.QuestionId", ondelete="CASCADE"), nullable=False, index=True)
    ResponseText = Column(Text, nullable=False)
    IsAIGenerated = Column(Boolean, nullable=False, default=False)
    Status = Column(String(50), nullable=False, default=ResponseStatus.DRAFT.value)
    UpdatedBy = Column(Integer, ForeignKey("application_users.UserId"), nullable=True)
    UpdatedDate = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)
    ApprovedBy = Column(Integer, ForeignKey("application_users.UserId"), nullable=True)
    ApprovedDate = Column(DateTime, nullable=True)

    # Enterprise 2.0 Evidence & Quality Fields
    EvidenceStatus = Column(String(50), nullable=False, default=EvidenceStatus.REQUIRES_HUMAN_REVIEW.value)
    ConfidenceScore = Column(Float, nullable=True, default=0.75)
    SourceCitations = Column(JSON, nullable=True)  # List of {document_id, document_name, page, excerpt, score}
    WhyThisAnswer = Column(Text, nullable=True)  # Explanation of reasoning and evidence used
    UnsupportedClaims = Column(JSON, nullable=True)  # Claims detected with insufficient proof
    MissingInformation = Column(JSON, nullable=True)  # Key gaps detected in enterprise knowledge
    QualityScore = Column(Float, nullable=True)  # 0 to 100 quality rating
    QualityAudit = Column(JSON, nullable=True)  # Breakdown of Relevance, Completeness, Clarity, Alignment

    # Relationships
    question = relationship("RFPQuestion", back_populates="responses")
    updater = relationship("ApplicationUser", back_populates="responses_updated", foreign_keys=[UpdatedBy])
    approver = relationship("ApplicationUser", back_populates="responses_approved", foreign_keys=[ApprovedBy])
    versions = relationship("ResponseVersion", back_populates="response", cascade="all, delete-orphan", order_by="ResponseVersion.VersionNumber.desc()")

    __table_args__ = (
        Index("ix_rfp_responses_question_status", "QuestionId", "Status"),
    )


class ResponseVersion(Base):
    __tablename__ = "response_versions"

    VersionId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    ResponseId = Column(Integer, ForeignKey("rfp_responses.ResponseId", ondelete="CASCADE"), nullable=False, index=True)
    ResponseText = Column(Text, nullable=False)
    VersionNumber = Column(Integer, nullable=False, default=1)
    UpdatedBy = Column(Integer, ForeignKey("application_users.UserId"), nullable=True)
    UpdatedDate = Column(DateTime, default=utcnow, nullable=False)
    ChangeDescription = Column(String(255), nullable=True)

    # Relationships
    response = relationship("RFPResponse", back_populates="versions")
    updater = relationship("ApplicationUser", foreign_keys=[UpdatedBy])

    __table_args__ = (
        Index("ix_response_versions_response_version", "ResponseId", "VersionNumber", unique=True),
    )


class ResponseLibrary(Base):
    __tablename__ = "response_library"

    LibraryId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    Question = Column(Text, nullable=False)
    Answer = Column(Text, nullable=False)
    Category = Column(String(100), nullable=True, index=True)
    Technology = Column(String(100), nullable=True, index=True)
    SourceRfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="SET NULL"), nullable=True, index=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    source_rfp = relationship("RFP", back_populates="library_entries")

    __table_args__ = (
        Index("ix_response_library_cat_tech", "Category", "Technology"),
    )


# =============================================================================
# RFP 2.0 Enterprise Intelligence Entities
# =============================================================================

class ComplianceAssessment(Base):
    """Compliance Matrix entity tracking contractual & technical compliance per requirement."""
    __tablename__ = "compliance_assessments"

    AssessmentId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    RfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="CASCADE"), nullable=False, index=True)
    QuestionId = Column(Integer, ForeignKey("rfp_questions.QuestionId", ondelete="CASCADE"), nullable=True, index=True)
    RequirementId = Column(String(50), nullable=False, default="REQ-001")
    RequirementDescription = Column(Text, nullable=False)
    Category = Column(String(100), nullable=True, index=True)
    ComplianceStatus = Column(String(50), nullable=False, default=ComplianceStatus.NEEDS_REVIEW.value)
    EvidenceSource = Column(String(255), nullable=True)
    Confidence = Column(Float, nullable=False, default=0.85)
    AssignedTeamMember = Column(String(100), nullable=True)
    Reviewer = Column(String(100), nullable=True)
    Notes = Column(Text, nullable=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)
    UpdatedDate = Column(DateTime, default=utcnow, onupdate=utcnow, nullable=False)

    # Relationships
    rfp = relationship("RFP", back_populates="compliance_items")
    question = relationship("RFPQuestion", back_populates="compliance_item")


class RiskAssessment(Base):
    """AI Risk Radar entity detecting legal, SLA, financial, and architectural liabilities."""
    __tablename__ = "risk_assessments"

    RiskId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    RfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="CASCADE"), nullable=False, index=True)
    RiskDescription = Column(Text, nullable=False)
    Severity = Column(String(20), nullable=False, default=RiskSeverity.MEDIUM.value)  # High, Medium, Low
    Category = Column(String(100), nullable=False)  # Legal, Financial, Security, SLA, Feasibility
    SupportingRfpText = Column(Text, nullable=True)
    SourceLocation = Column(String(100), nullable=True)  # Section / Page
    Explanation = Column(Text, nullable=False)
    RecommendedAction = Column(Text, nullable=False)
    Status = Column(String(50), nullable=False, default="Active")  # Active, Mitigated, Accepted
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    rfp = relationship("RFP", back_populates="risk_items")


class DocumentKnowledge(Base):
    """RAG 2.0 Document Store supporting PDFs, DOCX, XLSX, TXT with chunking and embeddings."""
    __tablename__ = "document_knowledge"

    DocumentId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    RfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="CASCADE"), nullable=True, index=True)
    TenantId = Column(String(100), nullable=False, default="default", index=True)
    FileName = Column(String(255), nullable=False)
    FileType = Column(String(20), nullable=False)  # pdf, docx, xlsx, txt
    Department = Column(String(100), nullable=True, default="Engineering")
    Status = Column(String(50), nullable=False, default="Uploaded")  # Uploaded, Processing, Indexed, Failed
    TotalChunks = Column(Integer, nullable=False, default=0)
    FileSizeBytes = Column(Integer, nullable=False, default=0)
    ContentHash = Column(String(64), nullable=True, index=True)
    ChromaCollection = Column(String(100), nullable=True)
    StoragePath = Column(String(500), nullable=True)
    UploadedBy = Column(Integer, ForeignKey("application_users.UserId"), nullable=True)
    UploadedDate = Column(DateTime, default=utcnow, nullable=False)
    LastIndexedDate = Column(DateTime, nullable=True)
    ExpiresDate = Column(DateTime, nullable=True)

    # Relationships
    rfp = relationship("RFP", back_populates="documents")
    uploader = relationship("ApplicationUser", foreign_keys=[UploadedBy])
    chunks = relationship("DocumentChunk", back_populates="document", cascade="all, delete-orphan")


class DocumentChunk(Base):
    """Semantic chunk with ChromaDB vector reference and metadata for RAG 2.0."""
    __tablename__ = "document_chunks"

    ChunkId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    DocumentId = Column(Integer, ForeignKey("document_knowledge.DocumentId", ondelete="CASCADE"), nullable=False, index=True)
    RfpId = Column(Integer, nullable=True, index=True)
    TenantId = Column(String(100), nullable=False, default="default", index=True)
    ChromaId = Column(String(128), nullable=True, unique=True, index=True)
    ChunkIndex = Column(Integer, nullable=False, default=0)
    Content = Column(Text, nullable=False)
    PageNumber = Column(Integer, nullable=True)
    SectionHeading = Column(String(255), nullable=True)
    EmbeddingJson = Column(Text, nullable=True)  # Optional fallback serialized vector representation
    TokenCount = Column(Integer, nullable=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    document = relationship("DocumentKnowledge", back_populates="chunks")


class RFPSourceDocument(Base):
    """Stores client RFP source files uploaded for viewing/parsing, kept strictly separate from Company Knowledge Base."""
    __tablename__ = "rfp_source_documents"

    SourceDocId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    RfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="CASCADE"), nullable=False, index=True)
    FileName = Column(String(255), nullable=False)
    FileType = Column(String(20), nullable=False)
    FileSizeBytes = Column(Integer, nullable=False, default=0)
    StoragePath = Column(String(500), nullable=True)
    UploadedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    rfp = relationship("RFP", back_populates="source_documents")


class AIWorkflowRun(Base):
    """Autonomous 11-Step Proposal Workflow Execution Engine."""
    __tablename__ = "ai_workflow_runs"

    RunId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    RfpId = Column(Integer, ForeignKey("rfps.RfpId", ondelete="CASCADE"), nullable=False, index=True)
    CurrentStep = Column(Integer, nullable=False, default=1)  # 1 to 11
    StepName = Column(String(100), nullable=False, default="Upload RFP")
    Status = Column(String(50), nullable=False, default="Running")  # Running, Completed, Failed, Waiting_Approval
    StepsData = Column(JSON, nullable=True)  # Dictionary of results per step
    ErrorMessage = Column(Text, nullable=True)
    StartedDate = Column(DateTime, default=utcnow, nullable=False)
    CompletedDate = Column(DateTime, nullable=True)

    # Relationships
    rfp = relationship("RFP", back_populates="workflow_runs")


class AuditLog(Base):
    """Enterprise Audit Trail recording every administrative and proposal action."""
    __tablename__ = "audit_logs"

    LogId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    UserId = Column(Integer, ForeignKey("application_users.UserId", ondelete="SET NULL"), nullable=True, index=True)
    Action = Column(String(100), nullable=False, index=True)  # RFP_CREATED, RESPONSE_APPROVED, EXPORT_PDF, etc.
    Resource = Column(String(100), nullable=False)  # RFP, Question, Response, Document
    ResourceId = Column(String(50), nullable=True)
    Details = Column(JSON, nullable=True)
    IpAddress = Column(String(45), nullable=True)
    Timestamp = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    user = relationship("ApplicationUser", back_populates="audit_logs")


class Notification(Base):
    """Real-time enterprise notification for approval alerts, deadlines, and AI finishes."""
    __tablename__ = "notifications"

    NotificationId = Column(Integer, primary_key=True, index=True, autoincrement=True)
    UserId = Column(Integer, ForeignKey("application_users.UserId", ondelete="CASCADE"), nullable=False, index=True)
    Title = Column(String(255), nullable=False)
    Message = Column(Text, nullable=False)
    Type = Column(String(50), nullable=False, default="info")  # info, warning, danger, success
    IsRead = Column(Boolean, nullable=False, default=False)
    Link = Column(String(255), nullable=True)
    CreatedDate = Column(DateTime, default=utcnow, nullable=False)

    # Relationships
    user = relationship("ApplicationUser", back_populates="notifications")
