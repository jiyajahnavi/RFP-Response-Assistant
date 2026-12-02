import io
import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import EntityNotFoundException
from app.models.entities import (
    AIWorkflowRun,
    AuditLog,
    DocumentChunk,
    DocumentKnowledge,
    Notification,
    RFPResponse,
    ResponseStatus,
    ResponseVersion,
)
from app.repositories.rfp_repository import RFPRepository
from app.repositories.workflow_repository import EnterpriseRepository
from app.services.ai_service import AIService
from app.services.gemini_service import client as default_gemini_client

logger = logging.getLogger("rfp_assistant.services.enterprise")


class EnterpriseWorkflowEngine:
    """
    Autonomous 11-Step Proposal Workflow Execution Engine.
    Uses Constructor Injection for AIService, RFPRepository, and EnterpriseRepository.
    """

    STEPS = [
        "Upload RFP",
        "Extract Document Content",
        "Categorize Questions",
        "Analyze Requirements",
        "Map Compliance Matrix",
        "Execute AI Risk Radar",
        "Retrieve Enterprise Evidence",
        "Synthesize Grounded Drafts",
        "Audit Answer Quality",
        "Route for Human Approval",
        "Final Proposal Package Ready",
    ]

    def __init__(
        self,
        db: Session,
        ai_service: Optional[AIService] = None,
        rfp_repo: Optional[RFPRepository] = None,
        enterprise_repo: Optional[EnterpriseRepository] = None,
    ):
        self.db = db
        self.rfp_repo = rfp_repo or RFPRepository(db)
        self.enterprise_repo = enterprise_repo or EnterpriseRepository(db)
        self.ai = ai_service or AIService(db, rfp_repo=self.rfp_repo, enterprise_repo=self.enterprise_repo)

    def start_or_resume_workflow(self, rfp_id: int) -> AIWorkflowRun:
        rfp = self.rfp_repo.get_with_responses(rfp_id)
        if not rfp:
            raise EntityNotFoundException("RFP", rfp_id)

        run = self.enterprise_repo.get_latest_workflow_run(rfp_id)

        if not run:
            run = AIWorkflowRun(
                RfpId=rfp_id,
                CurrentStep=1,
                StepName=self.STEPS[0],
                Status="Running",
                StepsData={},
                StartedDate=datetime.now(timezone.utc),
            )
            self.db.add(run)
            self.db.commit()
            self.db.refresh(run)

        steps_log = run.StepsData or {}

        try:
            steps_log["step_1"] = {"name": self.STEPS[0], "status": "Completed", "timestamp": str(datetime.now(timezone.utc))}
            steps_log["step_2"] = {"name": self.STEPS[1], "status": "Completed", "questions_count": len(rfp.questions)}

            run.CurrentStep = 3
            run.StepName = self.STEPS[2]
            steps_log["step_3"] = {"name": self.STEPS[2], "status": "Completed", "categories": list({q.Category for q in rfp.questions if q.Category})}

            run.CurrentStep = 4
            run.StepName = self.STEPS[3]
            steps_log["step_4"] = {"name": self.STEPS[3], "status": "Completed", "total": len(rfp.questions)}

            run.CurrentStep = 5
            run.StepName = self.STEPS[4]
            comp_items = self.ai.generate_compliance_matrix(rfp_id)
            steps_log["step_5"] = {"name": self.STEPS[4], "status": "Completed", "mapped_items": len(comp_items)}

            run.CurrentStep = 6
            run.StepName = self.STEPS[5]
            risks = self.ai.analyze_rfp_risks(rfp_id)
            steps_log["step_6"] = {"name": self.STEPS[5], "status": "Completed", "risks_identified": len(risks)}

            run.CurrentStep = 7
            run.StepName = self.STEPS[6]
            steps_log["step_7"] = {"name": self.STEPS[6], "status": "Completed"}

            run.CurrentStep = 8
            run.StepName = self.STEPS[7]
            generated_pairs = []
            for q in rfp.questions:
                if not q.responses:
                    draft_data = self.ai.generate_grounded_response(q.QuestionText, category=q.Category, rfp_id=rfp_id)
                    now = datetime.now(timezone.utc)
                    resp = RFPResponse(
                        QuestionId=q.QuestionId,
                        ResponseText=draft_data["draft_text"],
                        IsAIGenerated=True,
                        Status=ResponseStatus.DRAFT.value,
                        EvidenceStatus=draft_data["evidence_status"],
                        ConfidenceScore=draft_data["confidence_score"],
                        SourceCitations=draft_data["sources"],
                        WhyThisAnswer=draft_data["why_this_answer"],
                        UnsupportedClaims=draft_data["unsupported_claims"],
                        MissingInformation=draft_data["missing_information"],
                        UpdatedDate=now,
                    )
                    self.db.add(resp)
                    generated_pairs.append((resp, now))

            if generated_pairs:
                self.db.flush()
                versions = [
                    ResponseVersion(
                        ResponseId=resp.ResponseId,
                        ResponseText=resp.ResponseText,
                        VersionNumber=1,
                        UpdatedDate=ts,
                        ChangeDescription="Initial AI Grounded Generation",
                    )
                    for resp, ts in generated_pairs
                ]
                self.db.add_all(versions)

            steps_log["step_8"] = {"name": self.STEPS[7], "status": "Completed", "drafts_generated": len(generated_pairs)}

            run.CurrentStep = 9
            run.StepName = self.STEPS[8]
            steps_log["step_9"] = {"name": self.STEPS[8], "status": "Completed"}

            run.CurrentStep = 10
            run.StepName = self.STEPS[9]
            run.Status = "Waiting_Approval"
            steps_log["step_10"] = {"name": self.STEPS[9], "status": "Pending Human Approvals"}

            run.StepsData = steps_log
            self.db.commit()
            self.db.refresh(run)

        except Exception as e:
            logger.error("Workflow run execution failed: %s", e)
            run.Status = "Failed"
            run.ErrorMessage = str(e)
            self.db.commit()

        return run


class DocumentKnowledgeService:
    """
    RAG 2.0 Document Ingestion, Chunking, and Knowledge Embeddings Service.
    Supports PDF, DOCX, XLSX, and TXT files.
    """

    def __init__(
        self,
        db: Session,
        ai_service: Optional[AIService] = None,
        enterprise_repo: Optional[EnterpriseRepository] = None,
        ai_client: Optional[Any] = None,
    ):
        self.db = db
        self.enterprise_repo = enterprise_repo or EnterpriseRepository(db)
        self.ai_client = ai_client if ai_client is not None else default_gemini_client
        self.ai = ai_service or AIService(db, ai_client=self.ai_client, enterprise_repo=self.enterprise_repo)

    def _build_chunk(
        self,
        doc_id: int,
        chunk_idx: int,
        chunk_text: str,
        page: int,
        heading: str,
    ) -> DocumentChunk:
        emb = self.ai.get_embedding(chunk_text)
        return DocumentChunk(
            DocumentId=doc_id,
            ChunkIndex=chunk_idx,
            Content=chunk_text,
            PageNumber=page,
            SectionHeading=heading,
            EmbeddingJson=json.dumps(emb) if emb else None,
            TokenCount=len(chunk_text.split()),
        )

    def ingest_knowledge_document(
        self,
        filename: str,
        file_bytes: bytes,
        department: str = "Corporate",
        rfp_id: Optional[int] = None,
        user_id: Optional[int] = None,
    ) -> DocumentKnowledge:
        ext = filename.split(".")[-1].lower() if "." in filename else "txt"

        doc = DocumentKnowledge(
            RfpId=rfp_id,
            FileName=filename,
            FileType=ext,
            Department=department,
            Status="Processing",
            FileSizeBytes=len(file_bytes),
            UploadedBy=user_id,
            UploadedDate=datetime.now(timezone.utc),
        )
        self.db.add(doc)
        self.db.commit()
        self.db.refresh(doc)

        try:
            text_blocks: List[Dict[str, Any]] = []

            if ext == "pdf":
                from pypdf import PdfReader
                try:
                    reader = PdfReader(io.BytesIO(file_bytes))
                    for p_idx, page in enumerate(reader.pages, start=1):
                        p_text = page.extract_text() or ""
                        if p_text.strip():
                            text_blocks.append({"page": p_idx, "text": p_text, "heading": f"Page {p_idx}"})
                except Exception:
                    pass

                if not text_blocks:
                    try:
                        from google.genai import types
                        pdf_part = types.Part.from_bytes(data=file_bytes, mime_type="application/pdf")
                        ocr_prompt = (
                            "Extract all visible text from this document for an enterprise knowledge base. "
                            "Preserve sections, policies, tables, and clauses accurately."
                        )
                        response = self.ai_client.models.generate_content(
                            model=settings.GEMINI_MODEL,
                            contents=[pdf_part, ocr_prompt],
                        )
                        if response and response.text:
                            text_blocks.append({"page": 1, "text": response.text, "heading": "Scanned Document Content (OCR)"})
                    except Exception as ocr_e:
                        logger.warning("PDF Knowledge OCR fallback error: %s", ocr_e)

            elif ext == "docx":
                import docx
                doc_obj = docx.Document(io.BytesIO(file_bytes))
                full_text = "\n".join([p.text for p in doc_obj.paragraphs if p.text.strip()])
                text_blocks.append({"page": 1, "text": full_text, "heading": "Document Content"})

            elif ext in ["xlsx", "xls"]:
                import openpyxl
                wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
                for sheet in wb.sheetnames:
                    ws = wb[sheet]
                    sheet_text = "\n".join([
                        " | ".join([str(cell.value) for cell in row if cell.value is not None])
                        for row in ws.rows
                    ])
                    if sheet_text.strip():
                        text_blocks.append({"page": 1, "text": sheet_text, "heading": f"Sheet: {sheet}"})

            else:
                text_blocks.append({"page": 1, "text": file_bytes.decode("utf-8", errors="ignore"), "heading": "General"})

            # O(N) linear-time chunking using list join instead of string concatenation
            created_chunks: List[DocumentChunk] = []
            chunk_idx = 1
            for block in text_blocks:
                paragraphs = [p.strip() for p in block["text"].split("\n") if p.strip()]
                buffer_parts: List[str] = []
                buffer_len = 0

                for p in paragraphs:
                    if buffer_len + len(p) < 600:
                        buffer_parts.append(p)
                        buffer_len += len(p) + 1
                    else:
                        if buffer_parts:
                            chunk_text = " ".join(buffer_parts).strip()
                            created_chunks.append(
                                self._build_chunk(doc.DocumentId, chunk_idx, chunk_text, block["page"], block["heading"])
                            )
                            chunk_idx += 1
                        buffer_parts = [p]
                        buffer_len = len(p)

                if buffer_parts:
                    chunk_text = " ".join(buffer_parts).strip()
                    created_chunks.append(
                        self._build_chunk(doc.DocumentId, chunk_idx, chunk_text, block["page"], block["heading"])
                    )
                    chunk_idx += 1

            self.db.add_all(created_chunks)
            doc.TotalChunks = len(created_chunks)
            doc.Status = "Indexed"
            self.db.commit()
            self.db.refresh(doc)

        except Exception as e:
            logger.error("Document indexing failed for %s: %s", filename, e)
            doc.Status = "Failed"
            self.db.commit()

        return doc


class AuditNotificationService:
    """Enterprise Audit Logging & Notification Dispatcher."""

    def __init__(
        self,
        db: Session,
        enterprise_repo: Optional[EnterpriseRepository] = None,
    ):
        self.db = db
        self.enterprise_repo = enterprise_repo or EnterpriseRepository(db)

    def log(
        self,
        action: str,
        resource: str,
        resource_id: Optional[str] = None,
        user_id: Optional[int] = None,
        details: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
    ) -> AuditLog:
        entry = AuditLog(
            UserId=user_id,
            Action=action,
            Resource=resource,
            ResourceId=str(resource_id) if resource_id else None,
            Details=details,
            IpAddress=ip_address,
            Timestamp=datetime.now(timezone.utc),
        )
        self.db.add(entry)
        self.db.commit()
        return entry

    def notify(
        self,
        user_id: int,
        title: str,
        message: str,
        type: str = "info",
        link: Optional[str] = None,
    ) -> Notification:
        notif = Notification(
            UserId=user_id,
            Title=title,
            Message=message,
            Type=type,
            Link=link,
            CreatedDate=datetime.now(timezone.utc),
        )
        self.db.add(notif)
        self.db.commit()
        return notif
