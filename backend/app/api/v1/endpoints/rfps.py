from typing import List
from fastapi import APIRouter, Query, status, UploadFile, File
from app.core.dependencies import AuditNotificationServiceDep, RFPServiceDep
from app.schemas.rfp import (
    RFPResponseSchema,
    RFPDetailResponse,
    RFPCreate,
    RFPUpdate,
    RFPQuestionBrief,
    QuestionCreate,
    DocumentIngestionResponse,
    ErrorDetail,
)

router = APIRouter()


@router.get(
    "",
    response_model=List[RFPResponseSchema],
    summary="List RFPs",
    description="Retrieves a list of RFPs from the database with pagination.",
)
def list_rfps(
    service: RFPServiceDep,
    skip: int = Query(0, ge=0, description="Offset items"),
    limit: int = Query(20, ge=1, le=100, description="Page limit"),
):
    return service.list_rfps(skip=skip, limit=limit)


@router.post(
    "",
    response_model=RFPResponseSchema,
    status_code=status.HTTP_201_CREATED,
    summary="Create RFP",
    description="Creates a new RFP record.",
)
def create_rfp(
    rfp_in: RFPCreate,
    service: RFPServiceDep,
    audit_service: AuditNotificationServiceDep,
):
    created = service.create_rfp(rfp_in)
    audit_service.log(
        action="RFP_CREATED",
        resource="RFP",
        resource_id=str(created.RfpId),
        user_id=created.CreatedBy,
        details={
            "rfp_id": created.RfpId,
            "rfp_title": created.Title,
            "customer_name": created.CustomerName,
            "estimated_value": created.EstimatedValue,
        },
    )
    return created


@router.get(
    "/{rfp_id}",
    response_model=RFPDetailResponse,
    responses={
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetail, "description": "RFP not found"}
    },
    summary="Get RFP by ID",
    description="Retrieves an RFP along with its associated questions by its unique ID.",
)
def get_rfp_by_id(
    rfp_id: int,
    service: RFPServiceDep,
):
    return service.get_rfp_by_id(rfp_id)


@router.put(
    "/{rfp_id}",
    response_model=RFPResponseSchema,
    responses={
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetail, "description": "RFP not found"}
    },
    summary="Update RFP",
    description="Updates existing RFP details.",
)
def update_rfp(
    rfp_id: int,
    rfp_in: RFPUpdate,
    service: RFPServiceDep,
    audit_service: AuditNotificationServiceDep,
):
    updated = service.update_rfp(rfp_id, rfp_in)
    audit_service.log(
        action="RFP_UPDATED",
        resource="RFP",
        resource_id=str(rfp_id),
        details={
            "rfp_id": rfp_id,
            "rfp_title": updated.Title,
            "customer_name": updated.CustomerName,
            "updated_fields": list(rfp_in.model_dump(exclude_unset=True).keys()),
        },
    )
    return updated


@router.delete(
    "/{rfp_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetail, "description": "RFP not found"}
    },
    summary="Delete RFP",
    description="Deletes an RFP and cascades delete to associated questions.",
)
def delete_rfp(
    rfp_id: int,
    service: RFPServiceDep,
    audit_service: AuditNotificationServiceDep,
):
    existing = service.get_rfp_by_id(rfp_id)
    rfp_title = existing.Title
    service.delete_rfp(rfp_id)
    audit_service.log(
        action="RFP_DELETED",
        resource="RFP",
        resource_id=str(rfp_id),
        details={"rfp_id": rfp_id, "rfp_title": rfp_title},
    )
    return None


@router.get(
    "/{rfp_id}/questions",
    response_model=List[RFPQuestionBrief],
    responses={
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetail, "description": "RFP not found"}
    },
    summary="List Questions for an RFP",
    description="Lists all questions for a given RFP in sequence.",
)
def list_questions(
    rfp_id: int,
    service: RFPServiceDep,
):
    return service.list_questions(rfp_id)


@router.post(
    "/{rfp_id}/questions",
    response_model=RFPQuestionBrief,
    status_code=status.HTTP_201_CREATED,
    responses={
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetail, "description": "RFP or User not found"}
    },
    summary="Add Question to RFP",
    description="Adds a new question to the specified RFP with automatic sequence and category detection if omitted.",
)
def create_question(
    rfp_id: int,
    question_in: QuestionCreate,
    service: RFPServiceDep,
):
    return service.create_question(rfp_id, question_in)


@router.post(
    "/{rfp_id}/ingest",
    response_model=DocumentIngestionResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        status.HTTP_404_NOT_FOUND: {"model": ErrorDetail, "description": "RFP not found"},
        status.HTTP_400_BAD_REQUEST: {"model": ErrorDetail, "description": "Invalid file or parsing error"},
    },
    summary="Ingest RFP Questionnaire Document",
    description="Uploads and extracts questions from PDF, DOCX, or XLSX questionnaire documents with automatic sequence numbering and category classification.",
)
async def ingest_rfp_document(
    rfp_id: int,
    service: RFPServiceDep,
    audit_service: AuditNotificationServiceDep,
    file: UploadFile = File(..., description="PDF, DOCX, or XLSX questionnaire file"),
):
    contents = await file.read()
    created_questions = service.ingest_document(rfp_id, file.filename or "unknown", contents)
    rfp = service.get_rfp_by_id(rfp_id)
    audit_service.log(
        action="RFP_DOCUMENT_INGESTED",
        resource="RFP",
        resource_id=str(rfp_id),
        details={
            "rfp_id": rfp_id,
            "rfp_title": rfp.Title,
            "filename": file.filename or "unknown",
            "questions_extracted": len(created_questions),
        },
    )
    return DocumentIngestionResponse(
        filename=file.filename or "unknown",
        rfp_id=rfp_id,
        questions_extracted=len(created_questions),
        questions=[RFPQuestionBrief.model_validate(q) for q in created_questions],
    )
