from typing import List, Optional
from fastapi import APIRouter, status
from app.core.dependencies import (
    AIServiceDep,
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
    description="Generates an enterprise-ready RFP answer draft using Gemini with RAG citation. Enforces IsAIGenerated=True and Status='Draft'.",
)
def generate_ai_draft_response(
    question_id: int,
    rfp_service: RFPServiceDep,
    ai_service: AIServiceDep,
    workflow_service: WorkflowServiceDep,
    response_repo: ResponseRepositoryDep,
    db: DBSessionDep,
    request: AIGenerateDraftRequest = AIGenerateDraftRequest(),
):
    question = rfp_service.get_question_by_id(question_id)

    ai_result = ai_service.generate_draft_response(
        question_text=question.QuestionText,
        category=question.Category,
        context_notes=request.ContextNotes,
    )

    existing_resp = response_repo.get_response_by_question_id(question_id)
    if existing_resp:
        resp = workflow_service.update_response_text(
            response_id=existing_resp.ResponseId,
            new_text=ai_result["draft_text"],
        )
        resp.IsAIGenerated = True
        resp.Status = "Draft"
        db.commit()
        db.refresh(resp)
    else:
        resp = workflow_service.get_or_create_response(
            question_id=question_id,
            initial_text=ai_result["draft_text"],
            is_ai_generated=True,
        )

    return AIGenerateDraftResponse(
        draft_text=ai_result["draft_text"],
        confidence_score=ai_result["confidence_score"],
        evidence_status=ai_result.get("evidence_status", "Partially Supported"),
        sources=ai_result.get("sources", []),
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
):
    return workflow_service.get_or_create_response(
        question_id=question_id,
        initial_text=req.ResponseText,
        is_ai_generated=False,
        user_id=req.UpdatedBy,
    )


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
):
    return workflow_service.update_response_text(
        response_id=response_id,
        new_text=req.ResponseText,
        user_id=req.UpdatedBy,
    )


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
):
    return workflow_service.transition_response_status(
        response_id=response_id,
        target_status=req.Status,
        reviewer_id=req.ReviewerId,
    )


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
