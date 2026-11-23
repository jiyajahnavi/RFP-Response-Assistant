from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status, UploadFile, File, Form, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select, func

from app.core.database import get_db
from app.models.entities import (
    RFP,
    RFPQuestion,
    RFPResponse,
    ResponseVersion,
    ComplianceAssessment,
    RiskAssessment,
    DocumentKnowledge,
    AIWorkflowRun,
    AuditLog,
    Notification,
    ApplicationUser,
)
from app.schemas.rfp import (
    EvidenceAnalysisResponse,
    AnswerQualityAuditResponse,
    AnswerImprovementRequest,
    ComplianceAssessmentResponse,
    ComplianceAssessmentUpdate,
    RiskAssessmentResponse,
    RiskRadarOverview,
    DocumentKnowledgeResponse,
    CopilotChatRequest,
    CopilotChatResponse,
    WorkflowRunResponse,
    AuditLogResponse,
    NotificationResponse,
    ErrorDetail,
)
from app.services.ai_service import AIService
from app.services.enterprise_service import (
    EnterpriseWorkflowEngine,
    DocumentKnowledgeService,
    AuditNotificationService,
)

router = APIRouter()


# -----------------------------------------------------------------------------
# 1. Evidence Intelligence & Answer Quality Auditor (Section 4 & 7)
# -----------------------------------------------------------------------------
@router.get(
    "/questions/{question_id}/evidence",
    response_model=EvidenceAnalysisResponse,
    summary="Get Grounded Evidence Analysis for Question",
    description="Inspects source documents, page numbers, excerpts, and flags unsupported claims or missing info.",
)
def get_question_evidence_analysis(
    question_id: int,
    db: Session = Depends(get_db),
):
    q = db.get(RFPQuestion, question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    ai_service = AIService(db)
    analysis = ai_service.generate_grounded_response(
        question_text=q.QuestionText,
        category=q.Category,
        rfp_id=q.RfpId,
    )
    return EvidenceAnalysisResponse(
        evidence_status=analysis["evidence_status"],
        confidence_score=analysis["confidence_score"],
        sources=analysis["sources"],
        why_this_answer=analysis["why_this_answer"],
        unsupported_claims=analysis["unsupported_claims"],
        missing_information=analysis["missing_information"],
    )


@router.post(
    "/responses/{response_id}/audit-quality",
    response_model=AnswerQualityAuditResponse,
    summary="AI Answer Quality Auditor",
    description="Evaluates answer draft on Relevance, Completeness, Clarity, Alignment, and suggests rewrites.",
)
def audit_response_quality(
    response_id: int,
    db: Session = Depends(get_db),
):
    resp = db.get(RFPResponse, response_id)
    if not resp:
        raise HTTPException(status_code=404, detail="Response not found")

    q = resp.question
    ai_service = AIService(db)
    audit = ai_service.audit_answer_quality(
        question_text=q.QuestionText if q else "RFP Requirement",
        response_text=resp.ResponseText,
        category=q.Category if q else "General",
    )

    # Persist score to response
    resp.QualityScore = audit.get("overall_score", 85.0)
    resp.QualityAudit = audit
    db.commit()

    return AnswerQualityAuditResponse(
        overall_score=audit["overall_score"],
        relevance_score=audit["relevance_score"],
        completeness_score=audit["completeness_score"],
        clarity_score=audit["clarity_score"],
        evidence_coverage_score=audit["evidence_coverage_score"],
        alignment_score=audit["alignment_score"],
        unsupported_claims=audit.get("unsupported_claims", []),
        missing_keywords=audit.get("missing_keywords", []),
        suggestions=audit.get("suggestions", []),
        suggested_improved_text=audit.get("suggested_improved_text"),
    )


# -----------------------------------------------------------------------------
# 2. Compliance Matrix (Section 6)
# -----------------------------------------------------------------------------
@router.get(
    "/rfps/{rfp_id}/compliance-matrix",
    response_model=List[ComplianceAssessmentResponse],
    summary="Get RFP Compliance Matrix",
    description="Lists automated and manual compliance mappings for all requirements in the RFP.",
)
def get_rfp_compliance_matrix(
    rfp_id: int,
    db: Session = Depends(get_db),
):
    assessments = list(
        db.scalars(
            select(ComplianceAssessment)
            .where(ComplianceAssessment.RfpId == rfp_id)
            .order_by(ComplianceAssessment.RequirementId)
        ).all()
    )
    if not assessments:
        ai_service = AIService(db)
        assessments = ai_service.generate_compliance_matrix(rfp_id)
    return assessments


@router.put(
    "/compliance/{assessment_id}",
    response_model=ComplianceAssessmentResponse,
    summary="Update Compliance Assessment",
    description="Manually override compliance status, reviewer, or notes.",
)
def update_compliance_assessment(
    assessment_id: int,
    req: ComplianceAssessmentUpdate,
    db: Session = Depends(get_db),
):
    item = db.get(ComplianceAssessment, assessment_id)
    if not item:
        raise HTTPException(status_code=404, detail="Compliance item not found")

    if req.ComplianceStatus:
        item.ComplianceStatus = req.ComplianceStatus
    if req.AssignedTeamMember:
        item.AssignedTeamMember = req.AssignedTeamMember
    if req.Reviewer:
        item.Reviewer = req.Reviewer
    if req.Notes:
        item.Notes = req.Notes
    if req.EvidenceSource:
        item.EvidenceSource = req.EvidenceSource

    db.commit()
    db.refresh(item)
    return item


# -----------------------------------------------------------------------------
# 3. AI Risk Radar (Section 5)
# -----------------------------------------------------------------------------
@router.get(
    "/rfps/{rfp_id}/risk-radar",
    response_model=RiskRadarOverview,
    summary="Get AI Risk Radar Dashboard Data",
    description="Analyzes SLA, contractual, legal, financial, and technical delivery liabilities.",
)
def get_rfp_risk_radar(
    rfp_id: int,
    db: Session = Depends(get_db),
):
    risks = list(db.scalars(select(RiskAssessment).where(RiskAssessment.RfpId == rfp_id)).all())
    if not risks:
        ai_service = AIService(db)
        risks = ai_service.analyze_rfp_risks(rfp_id)

    high = sum(1 for r in risks if r.Severity == "High")
    med = sum(1 for r in risks if r.Severity == "Medium")
    low = sum(1 for r in risks if r.Severity == "Low")

    # Overall risk score formula: (High * 25 + Med * 10 + Low * 4) capped at 100
    calc_score = min(100.0, float(high * 28 + med * 12 + low * 4))

    categories = {}
    for r in risks:
        categories[r.Category] = categories.get(r.Category, 0) + 1

    return RiskRadarOverview(
        rfp_id=rfp_id,
        overall_risk_score=calc_score if risks else 15.0,
        high_risk_count=high,
        medium_risk_count=med,
        low_risk_count=low,
        category_breakdown=categories,
        risks=risks,
    )


# -----------------------------------------------------------------------------
# 4. RAG 2.0 Document Store (Section 8)
# -----------------------------------------------------------------------------
@router.get(
    "/documents",
    response_model=List[DocumentKnowledgeResponse],
    summary="List Enterprise Knowledge Documents",
    description="Returns all indexed knowledge documents across departments.",
)
def list_knowledge_documents(
    rfp_id: Optional[int] = Query(None),
    department: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    stmt = select(DocumentKnowledge)
    if rfp_id:
        stmt = stmt.where(DocumentKnowledge.RfpId == rfp_id)
    if department:
        stmt = stmt.where(DocumentKnowledge.Department == department)
    return list(db.scalars(stmt.order_by(DocumentKnowledge.UploadedDate.desc())).all())


@router.post(
    "/documents/upload",
    response_model=DocumentKnowledgeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload & Index Document into RAG 2.0",
    description="Uploads and generates semantic embeddings for PDF, DOCX, XLSX, or TXT enterprise documents.",
)
async def upload_knowledge_document(
    file: UploadFile = File(...),
    department: str = Form("Corporate Engineering"),
    rfp_id: Optional[int] = Form(None),
    db: Session = Depends(get_db),
):
    contents = await file.read()
    service = DocumentKnowledgeService(db)
    doc = service.ingest_knowledge_document(
        filename=file.filename or "uploaded_doc.txt",
        file_bytes=contents,
        department=department,
        rfp_id=rfp_id,
    )

    # Log audit
    audit = AuditNotificationService(db)
    audit.log("DOCUMENT_INDEXED", "DocumentKnowledge", str(doc.DocumentId), details={"filename": doc.FileName, "chunks": doc.TotalChunks})

    return doc


# -----------------------------------------------------------------------------
# 5. AI Proposal Copilot (Section 9)
# -----------------------------------------------------------------------------
@router.post(
    "/rfps/{rfp_id}/copilot",
    response_model=CopilotChatResponse,
    summary="Context-Aware AI Proposal Copilot",
    description="Ask natural-language questions about requirements, risks, compliance, and gap analysis for an RFP.",
)
def chat_with_copilot(
    rfp_id: int,
    req: CopilotChatRequest,
    db: Session = Depends(get_db),
):
    ai = AIService(db)
    res = ai.query_copilot(
        rfp_id=rfp_id,
        user_message=req.message,
        conversation_history=req.conversation_history,
    )
    return CopilotChatResponse(
        reply=res.get("reply", "No insights returned."),
        suggested_followups=res.get("suggested_followups", []),
        references=res.get("references", []),
    )


# -----------------------------------------------------------------------------
# 6. Autonomous Proposal Workflow Engine (Section 10)
# -----------------------------------------------------------------------------
@router.post(
    "/rfps/{rfp_id}/workflow/start",
    response_model=WorkflowRunResponse,
    summary="Launch 11-Step Autonomous Proposal Workflow",
    description="Runs automated document extraction, requirements mapping, risk radar, and draft response generation.",
)
def run_autonomous_workflow(
    rfp_id: int,
    db: Session = Depends(get_db),
):
    engine = EnterpriseWorkflowEngine(db)
    run = engine.start_or_resume_workflow(rfp_id)
    return run


@router.get(
    "/rfps/{rfp_id}/workflow",
    response_model=Optional[WorkflowRunResponse],
    summary="Get Autonomous Workflow Status",
    description="Returns real-time progress and logs across the 11 pipeline stages.",
)
def get_workflow_status(
    rfp_id: int,
    db: Session = Depends(get_db),
):
    run = db.scalars(
        select(AIWorkflowRun)
        .where(AIWorkflowRun.RfpId == rfp_id)
        .order_by(AIWorkflowRun.RunId.desc())
    ).first()
    return run


# -----------------------------------------------------------------------------
# 7. Enterprise Audit Logs & Notifications (Section 13)
# -----------------------------------------------------------------------------
@router.get(
    "/audit-logs",
    response_model=List[AuditLogResponse],
    summary="Get Enterprise Audit Logs",
    description="Retrieves chronological operational audit trail.",
)
def get_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    logs = list(db.scalars(select(AuditLog).order_by(AuditLog.Timestamp.desc()).limit(limit)).all())
    results = []
    for l in logs:
        results.append(
            AuditLogResponse(
                LogId=l.LogId,
                UserId=l.UserId,
                Action=l.Action,
                Resource=l.Resource,
                ResourceId=l.ResourceId,
                Details=l.Details,
                IpAddress=l.IpAddress,
                Timestamp=l.Timestamp,
                user_display_name=l.user.DisplayName if l.user else "System",
            )
        )
    return results


@router.get(
    "/notifications",
    response_model=List[NotificationResponse],
    summary="Get User Notifications",
    description="Returns pending alerts, risk triggers, and approval requests.",
)
def get_notifications(
    db: Session = Depends(get_db),
):
    notifs = list(db.scalars(select(Notification).order_by(Notification.CreatedDate.desc()).limit(30)).all())
    return notifs
