from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    status: str
    environment: str
    database_connected: bool
    timestamp: datetime
    version: str = "v1"


# User Schemas
class ApplicationUserResponse(BaseModel):
    UserId: int
    DisplayName: str
    Email: str
    Role: str

    model_config = ConfigDict(from_attributes=True)


class ApplicationUserCreate(BaseModel):
    DisplayName: str = Field(..., min_length=1, max_length=100)
    Email: str = Field(..., max_length=255)
    Role: str = Field(default="Contributor", max_length=50)


# Question Schemas
class QuestionBase(BaseModel):
    QuestionText: str = Field(..., min_length=3, description="The content of the RFP question")
    Category: Optional[str] = Field(default=None, max_length=100)
    Sequence: Optional[int] = Field(default=None, ge=1)
    Status: str = Field(default="Pending", max_length=50)
    AssignedTo: Optional[int] = Field(default=None, description="UserId of SME assigned")


class QuestionCreate(QuestionBase):
    pass


class QuestionUpdate(BaseModel):
    QuestionText: Optional[str] = None
    Category: Optional[str] = None
    Sequence: Optional[int] = None
    Status: Optional[str] = None
    AssignedTo: Optional[int] = None


class QuestionAssignRequest(BaseModel):
    AssignedTo: Optional[int] = Field(..., description="UserId of the Subject Matter Expert (SME)")


class RFPQuestionBrief(BaseModel):
    QuestionId: int
    RfpId: int
    QuestionText: str
    Category: Optional[str] = None
    Sequence: int
    Status: str
    AssignedTo: Optional[int] = None
    assigned_user: Optional[ApplicationUserResponse] = None
    CreatedDate: datetime

    model_config = ConfigDict(from_attributes=True)


# RFP Schemas
class RFPBase(BaseModel):
    Title: str = Field(..., min_length=1, max_length=255, description="Title of the RFP")
    CustomerName: str = Field(..., min_length=1, max_length=255, description="Client or Customer organization name")
    Description: Optional[str] = None
    DueDate: Optional[datetime] = None
    Status: str = Field(default="Draft", max_length=50)


class RFPCreate(RFPBase):
    CreatedBy: Optional[int] = None


class RFPUpdate(BaseModel):
    Title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    CustomerName: Optional[str] = Field(default=None, min_length=1, max_length=255)
    Description: Optional[str] = None
    DueDate: Optional[datetime] = None
    Status: Optional[str] = Field(default=None, max_length=50)


class RFPResponseSchema(RFPBase):
    RfpId: int
    CreatedBy: Optional[int] = None
    CreatedDate: datetime
    UpdatedDate: datetime

    model_config = ConfigDict(from_attributes=True)


class RFPDetailResponse(RFPResponseSchema):
    questions: List[RFPQuestionBrief] = []

    model_config = ConfigDict(from_attributes=True)


# Document Ingestion Schema
class DocumentIngestionResponse(BaseModel):
    filename: str
    rfp_id: int
    questions_extracted: int
    questions: List[RFPQuestionBrief]


class ErrorDetail(BaseModel):
    message: str
    details: Optional[dict] = None


# Phase 3 & 4 Schemas: Responses, Versions, Library, and Approvals
class ResponseVersionResponse(BaseModel):
    VersionId: int
    ResponseId: int
    ResponseText: str
    VersionNumber: int
    UpdatedBy: Optional[int] = None
    UpdatedDate: datetime

    model_config = ConfigDict(from_attributes=True)


class RFPResponseDetail(BaseModel):
    ResponseId: int
    QuestionId: int
    ResponseText: str
    IsAIGenerated: bool
    Status: str
    UpdatedBy: Optional[int] = None
    UpdatedDate: datetime
    ApprovedBy: Optional[int] = None
    ApprovedDate: Optional[datetime] = None
    approver: Optional[ApplicationUserResponse] = None
    versions: List[ResponseVersionResponse] = []

    model_config = ConfigDict(from_attributes=True)


class ResponseCreateRequest(BaseModel):
    ResponseText: str = Field(..., min_length=1)
    UpdatedBy: Optional[int] = None


class ResponseUpdateRequest(BaseModel):
    ResponseText: str = Field(..., min_length=1)
    UpdatedBy: Optional[int] = None


class ResponseStatusUpdateRequest(BaseModel):
    Status: str = Field(..., description="Target status: 'Draft', 'In Review', 'Approved', 'Rejected'")
    ReviewerId: Optional[int] = Field(default=None, description="UserId of reviewer")


class ResponseLibraryItem(BaseModel):
    LibraryId: int
    Question: str
    Answer: str
    Category: Optional[str] = None
    Technology: Optional[str] = None
    SourceRfpId: Optional[int] = None
    CreatedDate: datetime

    model_config = ConfigDict(from_attributes=True)


class ResponseLibraryCreate(BaseModel):
    Question: str = Field(..., min_length=3)
    Answer: str = Field(..., min_length=3)
    Category: Optional[str] = None
    Technology: Optional[str] = None
    SourceRfpId: Optional[int] = None


class ResponseLibraryUpdate(BaseModel):
    Question: Optional[str] = Field(default=None, min_length=3)
    Answer: Optional[str] = Field(default=None, min_length=3)
    Category: Optional[str] = None
    Technology: Optional[str] = None


class LibrarySearchResponse(BaseModel):
    library_id: int
    question: str
    answer: str
    category: Optional[str] = None
    technology: Optional[str] = None
    confidence_score: float


class AIGenerateDraftRequest(BaseModel):
    ContextNotes: Optional[str] = None


class AIGenerateDraftResponse(BaseModel):
    draft_text: str
    confidence_score: float
    evidence_status: Optional[str] = "Partially Supported"
    sources: List[dict] = []
    why_this_answer: Optional[str] = ""
    unsupported_claims: List[str] = []
    missing_information: List[str] = []
    citations: List[dict] = []
    status: str
    is_ai_generated: bool
    saved_response: Optional[RFPResponseDetail] = None


class PromoteToLibraryRequest(BaseModel):
    Category: Optional[str] = None
    Technology: Optional[str] = None


class AnalyticsResponse(BaseModel):
    rfp_id: Optional[int] = None
    title: Optional[str] = None
    customer_name: Optional[str] = None
    total_questions: Optional[int] = None
    answered_questions: Optional[int] = None
    approved_questions: Optional[int] = None
    completion_percentage: Optional[float] = None
    status_distribution: Optional[dict] = None
    category_distribution: Optional[dict] = None
    due_date: Optional[str] = None
    days_remaining: Optional[int] = None
    is_overdue: Optional[bool] = None
    # System wide metrics
    total_rfps: Optional[int] = None
    total_responses: Optional[int] = None
    total_approved_responses: Optional[int] = None
    total_library_entries: Optional[int] = None
    overall_approval_rate: Optional[float] = None


# =============================================================================
# RFP 2.0 Schemas: Evidence, Risk, Compliance, Quality, Copilot, Workflows
# =============================================================================

class EvidenceSourceItem(BaseModel):
    document_id: Optional[int] = None
    document_name: str
    page: Optional[int] = None
    section: Optional[str] = None
    excerpt: str
    confidence_score: float


class EvidenceAnalysisResponse(BaseModel):
    evidence_status: str  # Fully Supported, Partially Supported, Unsupported, Requires Human Review
    confidence_score: float
    sources: List[EvidenceSourceItem] = []
    why_this_answer: str
    unsupported_claims: List[str] = []
    missing_information: List[str] = []


class AnswerImprovementRequest(BaseModel):
    instructions: Optional[str] = None


class AnswerQualityAuditResponse(BaseModel):
    overall_score: float  # 0 to 100
    relevance_score: float
    completeness_score: float
    clarity_score: float
    evidence_coverage_score: float
    alignment_score: float
    unsupported_claims: List[str] = []
    missing_keywords: List[str] = []
    suggestions: List[str] = []
    suggested_improved_text: Optional[str] = None


class ComplianceAssessmentResponse(BaseModel):
    AssessmentId: int
    RfpId: int
    QuestionId: Optional[int] = None
    RequirementId: str
    RequirementDescription: str
    Category: Optional[str] = None
    ComplianceStatus: str
    EvidenceSource: Optional[str] = None
    Confidence: float
    AssignedTeamMember: Optional[str] = None
    Reviewer: Optional[str] = None
    Notes: Optional[str] = None
    CreatedDate: datetime
    UpdatedDate: datetime

    model_config = ConfigDict(from_attributes=True)


class ComplianceAssessmentUpdate(BaseModel):
    ComplianceStatus: Optional[str] = None
    AssignedTeamMember: Optional[str] = None
    Reviewer: Optional[str] = None
    Notes: Optional[str] = None
    EvidenceSource: Optional[str] = None


class RiskAssessmentResponse(BaseModel):
    RiskId: int
    RfpId: int
    RiskDescription: str
    Severity: str
    Category: str
    SupportingRfpText: Optional[str] = None
    SourceLocation: Optional[str] = None
    Explanation: str
    RecommendedAction: str
    Status: str
    CreatedDate: datetime

    model_config = ConfigDict(from_attributes=True)


class RiskRadarOverview(BaseModel):
    rfp_id: int
    overall_risk_score: float  # 0-100 (lower is safer)
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    category_breakdown: dict = {}
    risks: List[RiskAssessmentResponse] = []


class DocumentKnowledgeResponse(BaseModel):
    DocumentId: int
    RfpId: Optional[int] = None
    FileName: str
    FileType: str
    Department: Optional[str] = None
    Status: str
    TotalChunks: int
    FileSizeBytes: int
    UploadedDate: datetime
    ExpiresDate: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class CopilotChatRequest(BaseModel):
    message: str
    conversation_history: List[dict] = []  # [{role: "user"|"assistant", content: str}]


class CopilotChatResponse(BaseModel):
    reply: str
    suggested_followups: List[str] = []
    references: List[dict] = []


class WorkflowRunResponse(BaseModel):
    RunId: int
    RfpId: int
    CurrentStep: int
    StepName: str
    Status: str
    StepsData: Optional[dict] = None
    ErrorMessage: Optional[str] = None
    StartedDate: datetime
    CompletedDate: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class AuditLogResponse(BaseModel):
    LogId: int
    UserId: Optional[int] = None
    Action: str
    Resource: str
    ResourceId: Optional[str] = None
    Details: Optional[dict] = None
    IpAddress: Optional[str] = None
    Timestamp: datetime
    user_display_name: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class NotificationResponse(BaseModel):
    NotificationId: int
    UserId: int
    Title: str
    Message: str
    Type: str
    IsRead: bool
    Link: Optional[str] = None
    CreatedDate: datetime

    model_config = ConfigDict(from_attributes=True)
