from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Query, status, UploadFile, File, Form, HTTPException
from fastapi.responses import FileResponse
from app.core.dependencies import (
    AIServiceDep,
    AuditNotificationServiceDep,
    DBSessionDep,
    DocumentKnowledgeServiceDep,
    EnterpriseRepositoryDep,
    EnterpriseWorkflowEngineDep,
    RFPRepositoryDep,
    ResponseRepositoryDep,
    VectorStoreDep,
)
from app.schemas.rfp import (
    EvidenceAnalysisResponse,
    AnswerQualityAuditResponse,
    ComplianceAssessmentResponse,
    ComplianceAssessmentUpdate,
    RiskRadarOverview,
    DocumentKnowledgeResponse,
    DocumentDetailResponse,
    DocumentSearchRequest,
    DocumentSearchResponse,
    DocumentDeleteResponse,
    DocumentSyncResponse,
    RagStatusResponse,
    CopilotChatRequest,
    CopilotChatResponse,
    WorkflowRunResponse,
    AuditLogResponse,
    NotificationResponse,
)

router = APIRouter()


# -----------------------------------------------------------------------------
# 1. Evidence Intelligence & Answer Quality Auditor (Section 4 & 7)
# -----------------------------------------------------------------------------
@router.get(
    "/questions/{question_id}/evidence",
    response_model=EvidenceAnalysisResponse,
    summary="Get Grounded Evidence Analysis for Question",
    description="Inspects ChromaDB source documents, page numbers, chunk indices, excerpts, and flags unsupported claims or missing info.",
)
def get_question_evidence_analysis(
    question_id: int,
    rfp_repo: RFPRepositoryDep,
    ai_service: AIServiceDep,
    top_k: Optional[int] = Query(None, ge=1, le=20),
    tenant_id: Optional[str] = Query(None),
):
    q = rfp_repo.get_question_by_id(question_id)
    if not q:
        raise HTTPException(status_code=404, detail="Question not found")

    analysis = ai_service.generate_grounded_response(
        question_text=q.QuestionText,
        category=q.Category,
        rfp_id=q.RfpId,
        tenant_id=tenant_id,
        top_k=top_k,
    )
    return EvidenceAnalysisResponse(
        evidence_status=analysis["evidence_status"],
        insufficient_evidence=analysis.get("insufficient_evidence", False),
        confidence_score=analysis["confidence_score"],
        sources=analysis["sources"],
        retrieved_chunks=analysis.get("retrieved_chunks", analysis["sources"]),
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
    response_repo: ResponseRepositoryDep,
    ai_service: AIServiceDep,
    db: DBSessionDep,
):
    resp = response_repo.get_response_by_id(response_id)
    if not resp:
        raise HTTPException(status_code=404, detail="Response not found")

    q = resp.question
    audit = ai_service.audit_answer_quality(
        question_text=q.QuestionText if q else "RFP Requirement",
        response_text=resp.ResponseText,
        category=q.Category if q else "General",
    )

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
    enterprise_repo: EnterpriseRepositoryDep,
    ai_service: AIServiceDep,
):
    assessments = enterprise_repo.get_compliance_by_rfp(rfp_id)
    if not assessments:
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
    enterprise_repo: EnterpriseRepositoryDep,
    db: DBSessionDep,
):
    item = enterprise_repo.get_compliance_by_id(assessment_id)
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
    enterprise_repo: EnterpriseRepositoryDep,
    ai_service: AIServiceDep,
):
    risks = enterprise_repo.get_risks_by_rfp(rfp_id)
    if not risks:
        risks = ai_service.analyze_rfp_risks(rfp_id)

    high = sum(1 for r in risks if r.Severity == "High")
    med = sum(1 for r in risks if r.Severity == "Medium")
    low = sum(1 for r in risks if r.Severity == "Low")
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
# 4. RAG 2.0 Document Store & ChromaDB Vector Operations (Section 8)
# -----------------------------------------------------------------------------
@router.get(
    "/documents",
    response_model=List[DocumentKnowledgeResponse],
    summary="List Enterprise Knowledge Documents",
    description="Returns all indexed knowledge documents across departments and tenants.",
)
def list_knowledge_documents(
    enterprise_repo: EnterpriseRepositoryDep,
    rfp_id: Optional[int] = Query(None),
    department: Optional[str] = Query(None),
    tenant_id: Optional[str] = Query(None),
    doc_status: Optional[str] = Query(None, alias="status"),
):
    return enterprise_repo.list_documents(
        rfp_id=rfp_id,
        department=department,
        tenant_id=tenant_id,
        status=doc_status,
    )


@router.post(
    "/documents/upload",
    response_model=DocumentKnowledgeResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload & Index Document into ChromaDB RAG",
    description="Uploads, chunks, embeds with all-MiniLM-L6-v2, and indexes PDF, DOCX, XLSX, or TXT documents into MySQL and ChromaDB.",
)
async def upload_knowledge_document(
    doc_service: DocumentKnowledgeServiceDep,
    audit_service: AuditNotificationServiceDep,
    file: UploadFile = File(...),
    department: str = Form("Corporate Engineering"),
    rfp_id: Optional[int] = Form(None),
    tenant_id: Optional[str] = Form(None),
    replace_if_exists: bool = Form(False),
):
    if (department or "").strip().lower() == "rfp source document":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Client RFP PDFs should be uploaded inside an RFP project, not the Company Knowledge Base.",
        )
    contents = await file.read()
    doc = doc_service.ingest_knowledge_document(
        filename=file.filename or "uploaded_doc.txt",
        file_bytes=contents,
        department=department,
        rfp_id=rfp_id,
        tenant_id=tenant_id,
        replace_if_exists=replace_if_exists,
    )

    audit_service.log(
        "DOCUMENT_INDEXED",
        "DocumentKnowledge",
        str(doc.DocumentId),
        details={
            "filename": doc.FileName,
            "chunks": doc.TotalChunks,
            "tenant_id": doc.TenantId,
            "rfp_id": doc.RfpId,
            "chroma_collection": doc.ChromaCollection,
        },
    )
    return doc


@router.post(
    "/documents/search",
    response_model=DocumentSearchResponse,
    summary="Semantic Similarity Search over ChromaDB Document Chunks",
    description="Performs semantic search with metadata filtering (tenant_id, rfp_id, document_id, department) and configurable top_k.",
)
def search_knowledge_documents_post(
    req: DocumentSearchRequest,
    ai_service: AIServiceDep,
):
    results = ai_service.search_documents_semantic(
        query=req.query,
        top_k=req.top_k,
        tenant_id=req.tenant_id,
        rfp_id=req.rfp_id,
        document_id=req.document_id,
        department=req.department,
        include_global=req.include_global,
        min_score=req.min_score,
    )
    return DocumentSearchResponse(
        query=req.query,
        top_k=req.top_k,
        total_results=len(results),
        results=results,
    )


@router.get(
    "/documents/search",
    response_model=DocumentSearchResponse,
    summary="Semantic Search over ChromaDB Document Chunks (Query Params)",
    description="GET wrapper for semantic search over ChromaDB document chunks with metadata filtering.",
)
def search_knowledge_documents_get(
    ai_service: AIServiceDep,
    q: str = Query(..., min_length=2),
    top_k: int = Query(5, ge=1, le=25),
    tenant_id: Optional[str] = Query(None),
    rfp_id: Optional[int] = Query(None),
    document_id: Optional[int] = Query(None),
    department: Optional[str] = Query(None),
    include_global: bool = Query(True),
    min_score: float = Query(0.0, ge=0.0, le=1.0),
):
    results = ai_service.search_documents_semantic(
        query=q,
        top_k=top_k,
        tenant_id=tenant_id,
        rfp_id=rfp_id,
        document_id=document_id,
        department=department,
        include_global=include_global,
        min_score=min_score,
    )
    return DocumentSearchResponse(
        query=q,
        top_k=top_k,
        total_results=len(results),
        results=results,
    )


@router.post(
    "/documents/sync",
    response_model=DocumentSyncResponse,
    summary="Synchronize MySQL and ChromaDB Vector Store",
    description="Reconciles MySQL DocumentKnowledge/DocumentChunk and ResponseLibrary records with persistent ChromaDB collections.",
)
def sync_documents_vector_store(
    doc_service: DocumentKnowledgeServiceDep,
    audit_service: AuditNotificationServiceDep,
    tenant_id: Optional[str] = Query(None),
    rfp_id: Optional[int] = Query(None),
):
    summary = doc_service.sync_vector_store(tenant_id=tenant_id, rfp_id=rfp_id)
    audit_service.log(
        "VECTOR_STORE_SYNCED",
        "DocumentKnowledge",
        None,
        details=summary,
    )
    return DocumentSyncResponse(**summary)


@router.get(
    "/documents/rag-status",
    response_model=RagStatusResponse,
    summary="Get ChromaDB & RAG Pipeline Health Status",
    description="Returns ChromaDB persistence path, local embedding model, collection counts, and MySQL sync state.",
)
def get_rag_status(
    enterprise_repo: EnterpriseRepositoryDep,
    vector_store: VectorStoreDep,
):
    stats = vector_store.get_stats()
    indexed_docs = enterprise_repo.list_documents(status="Indexed")
    mysql_chunks = sum(d.TotalChunks for d in indexed_docs)
    mysql_doc_ids = {d.DocumentId for d in indexed_docs if d.TotalChunks > 0}
    chroma_doc_ids = set(vector_store.get_all_indexed_document_ids())
    in_sync = (
        stats["document_chunks_count"] == mysql_chunks
        and chroma_doc_ids == mysql_doc_ids
    )
    return RagStatusResponse(
        **stats,
        mysql_indexed_documents=len(indexed_docs),
        mysql_total_chunks=mysql_chunks,
        in_sync=in_sync,
    )


@router.get(
    "/documents/{document_id}",
    response_model=DocumentDetailResponse,
    summary="Get Knowledge Document Details & Chunks",
    description="Returns document metadata and stored chunks from MySQL.",
)
def get_knowledge_document(
    document_id: int,
    enterprise_repo: EnterpriseRepositoryDep,
):
    doc = enterprise_repo.get_document_with_chunks(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return doc


@router.get(
    "/documents/{document_id}/file",
    summary="View or Download Uploaded Document File",
    description="Streams the original uploaded file (PDF, DOCX, XLSX, TXT) inline or as an attachment.",
)
def download_or_view_document_file(
    document_id: int,
    enterprise_repo: EnterpriseRepositoryDep,
    inline: bool = Query(True, description="True to render inline (e.g. PDF preview), False to download"),
):
    doc = enterprise_repo.get_document_by_id(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not doc.StoragePath or not Path(doc.StoragePath).is_file():
        raise HTTPException(status_code=404, detail="Stored source file not found on disk")

    media_types = {
        "pdf": "application/pdf",
        "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "xls": "application/vnd.ms-excel",
        "txt": "text/plain; charset=utf-8",
        "csv": "text/csv; charset=utf-8",
        "md": "text/markdown; charset=utf-8",
    }
    media_type = media_types.get((doc.FileType or "").lower(), "application/octet-stream")
    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path=doc.StoragePath,
        media_type=media_type,
        headers={"Content-Disposition": f'{disposition}; filename="{doc.FileName}"'},
    )


@router.get(
    "/documents/{document_id}/preview",
    summary="Get Extracted Document Preview Blocks",
    description="Returns page/section text blocks extracted from the uploaded document for in-app viewing.",
)
def get_document_preview(
    document_id: int,
    enterprise_repo: EnterpriseRepositoryDep,
    doc_service: DocumentKnowledgeServiceDep,
):
    doc = enterprise_repo.get_document_with_chunks(document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if doc.StoragePath and Path(doc.StoragePath).is_file():
        file_bytes = Path(doc.StoragePath).read_bytes()
        blocks = doc_service._extract_text_blocks(doc.FileName, file_bytes)
        return {
            "document_id": doc.DocumentId,
            "filename": doc.FileName,
            "file_type": doc.FileType,
            "file_size_bytes": doc.FileSizeBytes,
            "uploaded_date": doc.UploadedDate,
            "blocks": blocks,
        }

    if doc.chunks:
        blocks = [
            {"page": c.PageNumber or 1, "heading": c.SectionHeading or f"Chunk {c.ChunkIndex}", "text": c.Content}
            for c in sorted(doc.chunks, key=lambda x: x.ChunkIndex)
        ]
        return {
            "document_id": doc.DocumentId,
            "filename": doc.FileName,
            "file_type": doc.FileType,
            "file_size_bytes": doc.FileSizeBytes,
            "uploaded_date": doc.UploadedDate,
            "blocks": blocks,
        }

    return {
        "document_id": doc.DocumentId,
        "filename": doc.FileName,
        "file_type": doc.FileType,
        "file_size_bytes": doc.FileSizeBytes,
        "uploaded_date": doc.UploadedDate,
        "blocks": [],
    }


@router.post(
    "/documents/{document_id}/reindex",
    response_model=DocumentKnowledgeResponse,
    summary="Re-index Knowledge Document",
    description="Re-chunks and re-embeds an existing document (or replacement upload) into MySQL and ChromaDB.",
)
async def reindex_knowledge_document(
    document_id: int,
    doc_service: DocumentKnowledgeServiceDep,
    audit_service: AuditNotificationServiceDep,
    file: Optional[UploadFile] = File(None),
    department: Optional[str] = Form(None),
    tenant_id: Optional[str] = Query(None),
):
    file_bytes = await file.read() if file is not None else None
    filename = file.filename if file is not None else None
    doc = doc_service.reindex_knowledge_document(
        document_id=document_id,
        file_bytes=file_bytes,
        filename=filename,
        department=department,
        tenant_id=tenant_id,
    )
    audit_service.log(
        "DOCUMENT_REINDEXED",
        "DocumentKnowledge",
        str(doc.DocumentId),
        details={"filename": doc.FileName, "chunks": doc.TotalChunks, "tenant_id": doc.TenantId},
    )
    return doc


@router.delete(
    "/documents/{document_id}",
    response_model=DocumentDeleteResponse,
    summary="Delete Knowledge Document",
    description="Deletes a document from MySQL, removes its vectors from ChromaDB, and records an audit log entry.",
)
def delete_knowledge_document(
    document_id: int,
    doc_service: DocumentKnowledgeServiceDep,
    audit_service: AuditNotificationServiceDep,
    tenant_id: Optional[str] = Query(None),
):
    result = doc_service.delete_knowledge_document(document_id=document_id, tenant_id=tenant_id)
    audit_service.log(
        "DOCUMENT_DELETED",
        "DocumentKnowledge",
        str(document_id),
        details=result,
    )
    return DocumentDeleteResponse(**result)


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
    ai_service: AIServiceDep,
):
    res = ai_service.query_copilot(
        rfp_id=rfp_id,
        user_message=req.message,
        conversation_history=req.conversation_history,
        tenant_id=req.tenant_id,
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
    workflow_engine: EnterpriseWorkflowEngineDep,
):
    return workflow_engine.start_or_resume_workflow(rfp_id)


@router.get(
    "/rfps/{rfp_id}/workflow",
    response_model=Optional[WorkflowRunResponse],
    summary="Get Autonomous Workflow Status",
    description="Returns real-time progress and logs across the 11 pipeline stages.",
)
def get_workflow_status(
    rfp_id: int,
    enterprise_repo: EnterpriseRepositoryDep,
):
    return enterprise_repo.get_latest_workflow_run(rfp_id)


# -----------------------------------------------------------------------------
# 7. Enterprise Audit Logs & Notifications (Section 13)
# -----------------------------------------------------------------------------
def _build_audit_summary(
    actor: str,
    action: str,
    resource: str,
    resource_id: Optional[str],
    rfp_id: Optional[int],
    rfp_title: Optional[str],
    details: Optional[dict],
) -> str:
    d = details if isinstance(details, dict) else {}
    rfp_label = f"RFP #{rfp_id} ('{rfp_title}')" if rfp_id and rfp_title else (f"RFP #{rfp_id}" if rfp_id else None)
    q_label = f"Question #{d['question_sequence']}" if d.get("question_sequence") else (f"Question #{d['question_id']}" if d.get("question_id") else None)
    doc_name = d.get("filename")

    if action == "RFP_CREATED":
        client = d.get("customer_name")
        return f"{actor} created {rfp_label or 'a new RFP'}" + (f" for {client}" if client else "") + "."
    if action == "RFP_UPDATED":
        fields = ", ".join(d.get("updated_fields") or [])
        return f"{actor} updated {rfp_label or 'RFP'}" + (f" ({fields})" if fields else "") + "."
    if action == "RFP_DELETED":
        return f"{actor} deleted {rfp_label or 'an RFP'}."
    if action == "RFP_DOCUMENT_INGESTED":
        cnt = d.get("questions_extracted", 0)
        return f"{actor} ingested '{doc_name or 'document'}' ({cnt} questions) into {rfp_label or 'RFP'}."
    if action == "AI_DRAFT_GENERATED":
        ev = d.get("evidence_status")
        return f"{actor} generated AI grounded draft for {q_label or 'a question'} on {rfp_label or 'RFP'}" + (f" ({ev})" if ev else "") + "."
    if action == "RESPONSE_CREATED":
        return f"{actor} saved a response for {q_label or 'a question'} on {rfp_label or 'RFP'}."
    if action == "RESPONSE_UPDATED":
        return f"{actor} edited the response for {q_label or 'a question'} on {rfp_label or 'RFP'}."
    if action == "RESPONSE_APPROVED":
        return f"{actor} approved the response for {q_label or 'a question'} on {rfp_label or 'RFP'}."
    if action == "RESPONSE_REJECTED":
        return f"{actor} rejected the response for {q_label or 'a question'} on {rfp_label or 'RFP'}."
    if action in ("RESPONSE_SUBMITTED_FOR_REVIEW", "RESPONSE_MOVED_TO_DRAFT", "RESPONSE_STATUS_UPDATED"):
        st = d.get("status", "updated")
        return f"{actor} changed {q_label or 'response'} status to '{st}' on {rfp_label or 'RFP'}."
    if action == "PROPOSAL_EXPORTED":
        fmt = d.get("format", "document")
        return f"{actor} exported {fmt} proposal package for {rfp_label or 'RFP'}."
    if action == "DOCUMENT_INDEXED":
        chunks = d.get("chunks", 0)
        target = rfp_label or "Global Knowledge Base"
        return f"{actor} indexed '{doc_name or 'document'}' ({chunks} chunks) into {target}."
    if action == "DOCUMENT_REINDEXED":
        target = rfp_label or "Global Knowledge Base"
        return f"{actor} re-indexed '{doc_name or 'document'}' in {target}."
    if action == "DOCUMENT_DELETED":
        target = rfp_label or "Global Knowledge Base"
        return f"{actor} deleted '{doc_name or f'Document #{resource_id}'}' from {target}."
    if action == "VECTOR_STORE_SYNCED":
        return f"{actor} synchronized MySQL records with ChromaDB vector store."

    target_part = f" on {rfp_label}" if rfp_label else (f" on {resource} #{resource_id}" if resource_id else "")
    return f"{actor} performed {action.replace('_', ' ').lower()}{target_part}."


@router.get(
    "/audit-logs",
    response_model=List[AuditLogResponse],
    summary="Get Enterprise Audit Logs",
    description="Retrieves chronological operational audit trail with human-readable summaries and RFP context.",
)
def get_audit_logs(
    enterprise_repo: EnterpriseRepositoryDep,
    db: DBSessionDep,
    limit: int = Query(50, ge=1, le=200),
    rfp_id: Optional[int] = Query(None, description="Optional filter by RFP ID"),
):
    from sqlalchemy import select as sa_select
    from app.models.entities import RFP

    logs = enterprise_repo.list_audit_logs(limit=limit)

    extracted_rfp_ids = set()
    for l in logs:
        d = l.Details if isinstance(l.Details, dict) else {}
        if d.get("rfp_id"):
            try:
                extracted_rfp_ids.add(int(d["rfp_id"]))
            except (TypeError, ValueError):
                pass
        elif l.Resource == "RFP" and l.ResourceId:
            try:
                extracted_rfp_ids.add(int(l.ResourceId))
            except (TypeError, ValueError):
                pass

    rfp_titles: dict[int, str] = {}
    if extracted_rfp_ids:
        rows = db.execute(sa_select(RFP.RfpId, RFP.Title).where(RFP.RfpId.in_(extracted_rfp_ids))).all()
        rfp_titles = {row[0]: row[1] for row in rows}

    results: List[AuditLogResponse] = []
    for l in logs:
        d = l.Details if isinstance(l.Details, dict) else {}
        resolved_rfp_id: Optional[int] = None
        if d.get("rfp_id"):
            try:
                resolved_rfp_id = int(d["rfp_id"])
            except (TypeError, ValueError):
                resolved_rfp_id = None
        elif l.Resource == "RFP" and l.ResourceId:
            try:
                resolved_rfp_id = int(l.ResourceId)
            except (TypeError, ValueError):
                resolved_rfp_id = None

        if rfp_id is not None and resolved_rfp_id != rfp_id:
            continue

        resolved_rfp_title = d.get("rfp_title") or (rfp_titles.get(resolved_rfp_id) if resolved_rfp_id else None)
        actor = l.user.DisplayName if l.user else "System"
        summary = _build_audit_summary(
            actor=actor,
            action=l.Action,
            resource=l.Resource,
            resource_id=l.ResourceId,
            rfp_id=resolved_rfp_id,
            rfp_title=resolved_rfp_title,
            details=d,
        )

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
                user_display_name=actor,
                rfp_id=resolved_rfp_id,
                rfp_title=resolved_rfp_title,
                summary=summary,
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
    enterprise_repo: EnterpriseRepositoryDep,
):
    return enterprise_repo.list_notifications(limit=30)
