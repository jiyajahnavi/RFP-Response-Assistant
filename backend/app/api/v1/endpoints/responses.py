from typing import List, Optional
from fastapi import APIRouter, status
from app.core.dependencies import (
    AIServiceDep,
    AuditNotificationServiceDep,
    DBSessionDep,
    RFPServiceDep,
    ResponseRepositoryDep,
    WorkflowServiceDep,
)
from app.schemas.rfp import (
    RFPResponseDetail,
    ResponseCreateRequest,
    ResponseUpdateRequest,
    ResponseStatusUpdateRequest,
    ResponseVersionResponse,
    AIGenerateDraftRequest,
    AIGenerateDraftResponse,
    PromoteToLibraryRequest,
    ResponseLibraryItem,
)

router = APIRouter()


@router.post(
    "/questions/{question_id}/generate-draft",
    response_model=AIGenerateDraftResponse,
    summary="AI Generate Draft Response",
    description="Generates an enterprise-ready RFP answer draft using ChromaDB + Gemini 2.5 Flash with RAG citations. Enforces IsAIGenerated=True and Status='Draft'.",
)
def generate_ai_draft_response(
    question_id: int,
    rfp_service: RFPServiceDep,
    ai_service: AIServiceDep,
    workflow_service: WorkflowServiceDep,
    response_repo: ResponseRepositoryDep,
    audit_service: AuditNotificationServiceDep,
    db: DBSessionDep,
    request: AIGenerateDraftRequest = AIGenerateDraftRequest(),
):
    question = rfp_service.get_question_by_id(question_id)

    ai_result = ai_service.generate_grounded_response(
        question_text=question.QuestionText,
        category=question.Category,
        rfp_id=question.RfpId,
        context_notes=request.ContextNotes,
        tenant_id=request.TenantId,
        top_k=request.TopK,
    )

    existing_resp = response_repo.get_response_by_question_id(question_id)
    if existing_resp:
        resp = workflow_service.update_response_text(
            response_id=existing_resp.ResponseId,
            new_text=ai_result["draft_text"],
        )
        resp.IsAIGenerated = True
        resp.Status = "Draft"
    else:
        resp = workflow_service.get_or_create_response(
            question_id=question_id,
            initial_text=ai_result["draft_text"],
            is_ai_generated=True,
        )

    # Persist RAG evidence, citations, and quality metrics in MySQL
    resp.EvidenceStatus = ai_result.get("evidence_status", "Partially Supported")
    resp.ConfidenceScore = ai_result.get("confidence_score", 0.0)
    resp.SourceCitations = ai_result.get("citations", [])
    resp.WhyThisAnswer = ai_result.get("why_this_answer", "")
    resp.UnsupportedClaims = ai_result.get("unsupported_claims", [])
    resp.MissingInformation = ai_result.get("missing_information", [])

    if request.IncludeQualityAudit and not ai_result.get("insufficient_evidence"):
        audit = ai_service.audit_answer_quality(
            question_text=question.QuestionText,
            response_text=resp.ResponseText,
            category=question.Category,
        )
        resp.QualityScore = audit.get("overall_score")
        resp.QualityAudit = audit

    db.commit()
    db.refresh(resp)

    rfp_title = question.rfp.Title if question.rfp else None
    audit_service.log(
        action="AI_DRAFT_GENERATED",
        resource="RFPResponse",
        resource_id=str(resp.ResponseId),
        details={
            "question_id": question_id,
            "question_sequence": question.Sequence,
            "rfp_id": question.RfpId,
            "rfp_title": rfp_title,
            "evidence_status": resp.EvidenceStatus,
            "confidence_score": resp.ConfidenceScore,
            "citations_count": len(resp.SourceCitations or []),
        },
    )

    return AIGenerateDraftResponse(
        draft_text=ai_result["draft_text"],
        confidence_score=ai_result["confidence_score"],
        evidence_status=ai_result.get("evidence_status", "Partially Supported"),
        insufficient_evidence=ai_result.get("insufficient_evidence", False),
        sources=ai_result.get("sources", []),
        retrieved_chunks=ai_result.get("retrieved_chunks", []),
        why_this_answer=ai_result.get("why_this_answer", ""),
        unsupported_claims=ai_result.get("unsupported_claims", []),
        missing_information=ai_result.get("missing_information", []),
        citations=ai_result.get("citations", []),
        status=resp.Status,
        is_ai_generated=resp.IsAIGenerated,
        saved_response=resp,
    )


@router.get(
    "/questions/{question_id}/response",
    response_model=Optional[RFPResponseDetail],
    summary="Get Response for Question",
    description="Fetches current response with its version history.",
)
def get_response_for_question(
    question_id: int,
    workflow_service: WorkflowServiceDep,
):
    return workflow_service.get_response_for_question(question_id)


@router.post(
    "/questions/{question_id}/response",
    response_model=RFPResponseDetail,
    status_code=status.HTTP_201_CREATED,
    summary="Create or Save Response",
    description="Creates a manual draft response for a question and records version 1.",
)
def create_response_for_question(
    question_id: int,
    req: ResponseCreateRequest,
    workflow_service: WorkflowServiceDep,
    audit_service: AuditNotificationServiceDep,
):
    resp = workflow_service.get_or_create_response(
        question_id=question_id,
        initial_text=req.ResponseText,
        is_ai_generated=False,
        user_id=req.UpdatedBy,
    )
    q = resp.question
    audit_service.log(
        action="RESPONSE_CREATED",
        resource="RFPResponse",
        resource_id=str(resp.ResponseId),
        user_id=req.UpdatedBy,
        details={
            "question_id": question_id,
            "question_sequence": q.Sequence if q else None,
            "rfp_id": q.RfpId if q else None,
            "rfp_title": q.rfp.Title if q and q.rfp else None,
            "status": resp.Status,
        },
    )
    return resp


@router.put(
    "/responses/{response_id}",
    response_model=RFPResponseDetail,
    summary="Update Response Text (Audit Versioned)",
    description="Edits response text and records an immutable audit version in ResponseVersion.",
)
def update_response_text(
    response_id: int,
    req: ResponseUpdateRequest,
    workflow_service: WorkflowServiceDep,
    audit_service: AuditNotificationServiceDep,
):
    resp = workflow_service.update_response_text(
        response_id=response_id,
        new_text=req.ResponseText,
        user_id=req.UpdatedBy,
    )
    q = resp.question
    audit_service.log(
        action="RESPONSE_UPDATED",
        resource="RFPResponse",
        resource_id=str(response_id),
        user_id=req.UpdatedBy,
        details={
            "question_id": resp.QuestionId,
            "question_sequence": q.Sequence if q else None,
            "rfp_id": q.RfpId if q else None,
            "rfp_title": q.rfp.Title if q and q.rfp else None,
            "status": resp.Status,
        },
    )
    return resp


@router.patch(
    "/responses/{response_id}/status",
    response_model=RFPResponseDetail,
    summary="Advance Response Approval Workflow State",
    description="State machine transition: Draft -> In Review -> Approved -> Rejected.",
)
def update_response_status(
    response_id: int,
    req: ResponseStatusUpdateRequest,
    workflow_service: WorkflowServiceDep,
    audit_service: AuditNotificationServiceDep,
):
    resp = workflow_service.transition_response_status(
        response_id=response_id,
        target_status=req.Status,
        reviewer_id=req.ReviewerId,
    )
    q = resp.question
    action_map = {
        "Approved": "RESPONSE_APPROVED",
        "Rejected": "RESPONSE_REJECTED",
        "In Review": "RESPONSE_SUBMITTED_FOR_REVIEW",
        "Draft": "RESPONSE_MOVED_TO_DRAFT",
    }
    audit_service.log(
        action=action_map.get(resp.Status, "RESPONSE_STATUS_UPDATED"),
        resource="RFPResponse",
        resource_id=str(response_id),
        user_id=req.ReviewerId,
        details={
            "question_id": resp.QuestionId,
            "question_sequence": q.Sequence if q else None,
            "rfp_id": q.RfpId if q else None,
            "rfp_title": q.rfp.Title if q and q.rfp else None,
            "status": resp.Status,
        },
    )
    return resp


@router.get(
    "/responses/{response_id}/versions",
    response_model=List[ResponseVersionResponse],
    summary="Get Response Audit Versions",
    description="Returns complete version history and audit log for a given response.",
)
def get_response_versions(
    response_id: int,
    workflow_service: WorkflowServiceDep,
):
    return workflow_service.get_audit_trail(response_id)


@router.post(
    "/responses/{response_id}/promote",
    response_model=ResponseLibraryItem,
    status_code=status.HTTP_201_CREATED,
    summary="Promote Approved Response to Knowledge Library",
    description="Promotion Gate: Only approved responses can be ingested into ResponseLibrary.",
)
def promote_response_to_library(
    response_id: int,
    workflow_service: WorkflowServiceDep,
    req: PromoteToLibraryRequest = PromoteToLibraryRequest(),
):
    return workflow_service.promote_to_library(
        response_id=response_id,
        category=req.Category,
        technology=req.Technology,
    )
