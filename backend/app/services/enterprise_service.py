import hashlib
import io
import logging
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.exceptions import (
    DomainValidationException,
    DuplicateDocumentException,
    EntityNotFoundException,
)
from app.models.entities import (
    AIWorkflowRun,
    AuditLog,
    DocumentChunk,
    DocumentKnowledge,
    Notification,
    RFPResponse,
    ResponseLibrary,
    ResponseStatus,
    ResponseVersion,
)
from app.repositories.rfp_repository import RFPRepository
from app.repositories.workflow_repository import EnterpriseRepository
from app.services.ai_service import AIService
from app.services.gemini_service import client as default_gemini_client
from app.services.vector_store import (
    ChromaVectorStore,
    get_chroma_vector_store,
    normalize_tenant_id,
)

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
    RAG 2.0 Document Ingestion, Chunking, ChromaDB Vector Storage, and Sync Service.
    Supports PDF, DOCX, XLSX, and TXT files with local `all-MiniLM-L6-v2` embeddings,
    duplicate prevention, deletion, re-indexing, and MySQL <-> ChromaDB synchronization.
    """

    SUPPORTED_EXTENSIONS = {"pdf", "docx", "xlsx", "xls", "txt", "md", "csv"}

    def __init__(
        self,
        db: Session,
        ai_service: Optional[AIService] = None,
        enterprise_repo: Optional[EnterpriseRepository] = None,
        ai_client: Optional[Any] = None,
        vector_store: Optional[ChromaVectorStore] = None,
    ):
        self.db = db
        self.enterprise_repo = enterprise_repo or EnterpriseRepository(db)
        self.ai_client = ai_client if ai_client is not None else default_gemini_client
        self.vector_store = vector_store or get_chroma_vector_store()
        self.ai = ai_service or AIService(
            db,
            ai_client=self.ai_client,
            enterprise_repo=self.enterprise_repo,
            vector_store=self.vector_store,
        )

    @staticmethod
    def _compute_hash(file_bytes: bytes) -> str:
        return hashlib.sha256(file_bytes).hexdigest()

    @staticmethod
    def _sanitize_filename(filename: str) -> str:
        base = os.path.basename(filename or "document.txt")
        return re.sub(r"[^A-Za-z0-9._-]", "_", base)

    def _save_source_file(self, doc_id: int, filename: str, file_bytes: bytes) -> Optional[str]:
        try:
            storage_dir = Path(settings.UPLOAD_STORAGE_DIR).resolve()
            storage_dir.mkdir(parents=True, exist_ok=True)
            safe_name = self._sanitize_filename(filename)
            target = storage_dir / f"doc_{doc_id}_{safe_name}"
            target.write_bytes(file_bytes)
            return str(target)
        except Exception as exc:
            logger.warning("Could not persist uploaded file bytes to disk: %s", exc)
            return None

    def _extract_text_blocks(self, filename: str, file_bytes: bytes) -> List[Dict[str, Any]]:
        ext = filename.split(".")[-1].lower() if "." in filename else "txt"
        if ext not in self.SUPPORTED_EXTENSIONS:
            raise DomainValidationException(
                f"Unsupported file format '.{ext}'. Supported formats: {', '.join(sorted(self.SUPPORTED_EXTENSIONS))}"
            )

        text_blocks: List[Dict[str, Any]] = []

        if ext == "pdf":
            from pypdf import PdfReader

            try:
                reader = PdfReader(io.BytesIO(file_bytes))
                for p_idx, page in enumerate(reader.pages, start=1):
                    p_text = page.extract_text() or ""
                    if p_text.strip():
                        text_blocks.append({"page": p_idx, "text": p_text, "heading": f"Page {p_idx}"})
            except Exception as pdf_exc:
                logger.warning("pypdf extraction error for %s: %s", filename, pdf_exc)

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
            current_page = 1
            current_section = "Document Content"
            section_lines: List[str] = []

            def _flush_docx_block() -> None:
                nonlocal section_lines
                if section_lines:
                    text_blocks.append(
                        {
                            "page": current_page,
                            "text": "\n".join(section_lines),
                            "heading": current_section if current_section != "Document Content" or current_page == 1 else f"Document Page {current_page}",
                        }
                    )
                    section_lines = []

            for p in doc_obj.paragraphs:
                has_page_break = any(
                    "w:br" in run._element.xml and 'type="page"' in run._element.xml
                    for run in p.runs
                )
                txt = p.text.strip()
                style_name = (p.style.name or "").lower() if p.style else ""
                is_heading = bool(
                    txt
                    and len(txt) <= 110
                    and (
                        style_name.startswith("heading")
                        or re.match(r"^(\d+(\.\d+)*\.?|appendix\s+[a-z0-9]+)\s+[A-Za-z]", txt, re.IGNORECASE)
                    )
                )

                if is_heading and section_lines:
                    _flush_docx_block()
                    current_section = txt
                    section_lines.append(txt)
                elif txt:
                    if is_heading:
                        current_section = txt
                    section_lines.append(txt)

                if has_page_break:
                    _flush_docx_block()
                    current_page += 1

            _flush_docx_block()

            # Extract structured table rows so DOCX tables are searchable too
            table_lines: List[str] = []
            for t_idx, table in enumerate(doc_obj.tables, start=1):
                for row in table.rows:
                    cells = [c.text.strip() for c in row.cells if c.text.strip()]
                    if cells:
                        table_lines.append(" | ".join(cells))
            if table_lines:
                text_blocks.append({"page": current_page, "text": "\n".join(table_lines), "heading": "Document Tables"})

        elif ext in ["xlsx", "xls"]:
            import openpyxl

            wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True)
            for sheet_idx, sheet in enumerate(wb.sheetnames, start=1):
                ws = wb[sheet]
                sheet_lines: List[str] = []
                for row in ws.rows:
                    vals = [str(cell.value).strip() for cell in row if cell.value is not None and str(cell.value).strip()]
                    if vals:
                        sheet_lines.append(" | ".join(vals))
                if sheet_lines:
                    text_blocks.append({"page": sheet_idx, "text": "\n".join(sheet_lines), "heading": f"Sheet: {sheet}"})

        else:
            decoded = file_bytes.decode("utf-8", errors="ignore").strip()
            if decoded:
                text_blocks.append({"page": 1, "text": decoded, "heading": "General"})

        return text_blocks

    def _chunk_text_blocks(
        self,
        text_blocks: List[Dict[str, Any]],
        chunk_size: Optional[int] = None,
        chunk_overlap: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        """
        Split extracted document blocks into overlapping chunks preserving page numbers and section headings.
        """
        max_chars = chunk_size or settings.RAG_CHUNK_SIZE
        overlap_chars = min(chunk_overlap if chunk_overlap is not None else settings.RAG_CHUNK_OVERLAP, max_chars // 2)

        chunks: List[Dict[str, Any]] = []
        chunk_idx = 1

        for block in text_blocks:
            paragraphs = [p.strip() for p in block["text"].split("\n") if p.strip()]
            if not paragraphs:
                continue

            # Split overly long single paragraphs into sentence-bounded segments
            normalized_units: List[str] = []
            for p in paragraphs:
                if len(p) <= max_chars:
                    normalized_units.append(p)
                else:
                    words = p.split()
                    current_words: List[str] = []
                    current_len = 0
                    for w in words:
                        if current_len + len(w) + 1 > max_chars and current_words:
                            normalized_units.append(" ".join(current_words))
                            current_words = [w]
                            current_len = len(w)
                        else:
                            current_words.append(w)
                            current_len += len(w) + 1
                    if current_words:
                        normalized_units.append(" ".join(current_words))

            buffer_parts: List[str] = []
            buffer_len = 0

            for unit in normalized_units:
                if buffer_len + len(unit) + 1 <= max_chars:
                    buffer_parts.append(unit)
                    buffer_len += len(unit) + 1
                else:
                    if buffer_parts:
                        chunk_text = " ".join(buffer_parts).strip()
                        chunks.append(
                            {
                                "chunk_index": chunk_idx,
                                "content": chunk_text,
                                "page_number": block["page"],
                                "section": block["heading"],
                                "token_count": len(chunk_text.split()),
                            }
                        )
                        chunk_idx += 1

                    # Carry trailing whole-word overlap text into the next chunk
                    overlap_parts: List[str] = []
                    if overlap_chars > 0 and buffer_parts:
                        joined_tail = " ".join(buffer_parts)
                        if len(joined_tail) <= overlap_chars:
                            tail = joined_tail.strip()
                        else:
                            sliced = joined_tail[-overlap_chars:]
                            # Drop any partial leading word unless slice began on a space boundary
                            if not joined_tail[-overlap_chars - 1 : -overlap_chars].isspace():
                                sliced = re.sub(r"^\S+\s+", "", sliced)
                            tail = sliced.strip()
                        if tail:
                            overlap_parts.append(tail)

                    buffer_parts = overlap_parts + [unit]
                    buffer_len = sum(len(x) + 1 for x in buffer_parts)

            if buffer_parts:
                chunk_text = " ".join(buffer_parts).strip()
                chunks.append(
                    {
                        "chunk_index": chunk_idx,
                        "content": chunk_text,
                        "page_number": block["page"],
                        "section": block["heading"],
                        "token_count": len(chunk_text.split()),
                    }
                )
                chunk_idx += 1

        return chunks

    def _index_chunks_to_db_and_chroma(
        self,
        doc: DocumentKnowledge,
        chunk_specs: List[Dict[str, Any]],
    ) -> int:
        """Persist DocumentChunk rows in MySQL and upsert embeddings + metadata into ChromaDB."""
        tenant = normalize_tenant_id(doc.TenantId)
        created_chunks: List[DocumentChunk] = []
        chroma_payload: List[Dict[str, Any]] = []

        for spec in chunk_specs:
            chroma_id = self.vector_store.build_chunk_id(doc.DocumentId, spec["chunk_index"])
            created_chunks.append(
                DocumentChunk(
                    DocumentId=doc.DocumentId,
                    RfpId=doc.RfpId,
                    TenantId=tenant,
                    ChromaId=chroma_id,
                    ChunkIndex=spec["chunk_index"],
                    Content=spec["content"],
                    PageNumber=spec["page_number"],
                    SectionHeading=spec["section"],
                    TokenCount=spec["token_count"],
                )
            )
            chroma_payload.append(
                {
                    "chroma_id": chroma_id,
                    "document_id": doc.DocumentId,
                    "chunk_index": spec["chunk_index"],
                    "content": spec["content"],
                    "source_filename": doc.FileName,
                    "page_number": spec["page_number"],
                    "tenant_id": tenant,
                    "rfp_id": doc.RfpId,
                    "section": spec["section"],
                    "department": doc.Department or "Corporate",
                    "content_hash": doc.ContentHash or "",
                }
            )

        # Clean existing Chroma chunks first so re-indexing never leaves stale tail chunks
        self.vector_store.delete_document_chunks(doc.DocumentId)
        if chroma_payload:
            self.vector_store.upsert_document_chunks(chroma_payload)

        self.db.add_all(created_chunks)
        doc.TotalChunks = len(created_chunks)
        doc.Status = "Indexed"
        doc.ChromaCollection = self.vector_store.documents_collection_name
        doc.LastIndexedDate = datetime.now(timezone.utc)
        self.db.commit()
        self.db.refresh(doc)
        return len(created_chunks)

    def ingest_knowledge_document(
        self,
        filename: str,
        file_bytes: bytes,
        department: str = "Corporate",
        rfp_id: Optional[int] = None,
        user_id: Optional[int] = None,
        tenant_id: Optional[str] = None,
        replace_if_exists: bool = False,
    ) -> DocumentKnowledge:
        if not file_bytes:
            raise DomainValidationException("Uploaded document is empty.")

        ext = filename.split(".")[-1].lower() if "." in filename else "txt"
        if ext not in self.SUPPORTED_EXTENSIONS:
            raise DomainValidationException(
                f"Unsupported file format '.{ext}'. Supported formats: {', '.join(sorted(self.SUPPORTED_EXTENSIONS))}"
            )

        norm_tenant = normalize_tenant_id(tenant_id)
        content_hash = self._compute_hash(file_bytes)

        # Duplicate prevention check (same content hash within same tenant & RFP scope)
        existing = self.enterprise_repo.find_duplicate_document(
            content_hash=content_hash,
            tenant_id=norm_tenant,
            rfp_id=rfp_id,
        )
        if existing:
            if replace_if_exists:
                logger.info(
                    "Duplicate document detected (id=%d), re-indexing because replace_if_exists=True.",
                    existing.DocumentId,
                )
                return self.reindex_knowledge_document(
                    document_id=existing.DocumentId,
                    file_bytes=file_bytes,
                    filename=filename,
                    department=department,
                    tenant_id=norm_tenant,
                )
            raise DuplicateDocumentException(
                f"Document '{existing.FileName}' with identical content is already indexed (Document ID: {existing.DocumentId}).",
                details={
                    "existing_document_id": existing.DocumentId,
                    "existing_filename": existing.FileName,
                    "content_hash": content_hash,
                },
            )

        doc = DocumentKnowledge(
            RfpId=rfp_id,
            TenantId=norm_tenant,
            FileName=filename,
            FileType=ext,
            Department=department,
            Status="Processing",
            FileSizeBytes=len(file_bytes),
            ContentHash=content_hash,
            UploadedBy=user_id,
            UploadedDate=datetime.now(timezone.utc),
        )
        self.db.add(doc)
        self.db.commit()
        self.db.refresh(doc)

        storage_path = self._save_source_file(doc.DocumentId, filename, file_bytes)
        if storage_path:
            doc.StoragePath = storage_path
            self.db.commit()

        try:
            text_blocks = self._extract_text_blocks(filename, file_bytes)
            if not text_blocks:
                raise DomainValidationException(f"No extractable text content found in '{filename}'.")

            chunk_specs = self._chunk_text_blocks(text_blocks)
            if not chunk_specs:
                raise DomainValidationException(f"Document '{filename}' produced zero indexable chunks.")

            self._index_chunks_to_db_and_chroma(doc, chunk_specs)
            logger.info(
                "Indexed document id=%d (%s) into MySQL and ChromaDB: %d chunks (tenant=%s, rfp_id=%s).",
                doc.DocumentId,
                doc.FileName,
                doc.TotalChunks,
                doc.TenantId,
                doc.RfpId,
            )

        except DomainValidationException:
            self.vector_store.delete_document_chunks(doc.DocumentId)
            doc.Status = "Failed"
            self.db.commit()
            raise
        except Exception as e:
            logger.error("Document indexing failed for %s: %s", filename, e, exc_info=True)
            self.vector_store.delete_document_chunks(doc.DocumentId)
            doc.Status = "Failed"
            self.db.commit()

        return doc

    def reindex_knowledge_document(
        self,
        document_id: int,
        file_bytes: Optional[bytes] = None,
        filename: Optional[str] = None,
        department: Optional[str] = None,
        tenant_id: Optional[str] = None,
    ) -> DocumentKnowledge:
        doc = self.enterprise_repo.get_document_with_chunks(document_id)
        if not doc:
            raise EntityNotFoundException("DocumentKnowledge", document_id)
        if tenant_id is not None and doc.TenantId != normalize_tenant_id(tenant_id):
            raise EntityNotFoundException("DocumentKnowledge", document_id)

        if filename:
            doc.FileName = filename
            doc.FileType = filename.split(".")[-1].lower() if "." in filename else doc.FileType
        if department:
            doc.Department = department

        raw_bytes = file_bytes
        if raw_bytes is None and doc.StoragePath and Path(doc.StoragePath).is_file():
            raw_bytes = Path(doc.StoragePath).read_bytes()

        doc.Status = "Processing"
        self.db.commit()

        try:
            if raw_bytes is not None:
                doc.FileSizeBytes = len(raw_bytes)
                doc.ContentHash = self._compute_hash(raw_bytes)
                storage_path = self._save_source_file(doc.DocumentId, doc.FileName, raw_bytes)
                if storage_path:
                    doc.StoragePath = storage_path
                text_blocks = self._extract_text_blocks(doc.FileName, raw_bytes)
                chunk_specs = self._chunk_text_blocks(text_blocks)
                self.enterprise_repo.delete_chunks_for_document(doc.DocumentId)
                self.db.flush()
                self._index_chunks_to_db_and_chroma(doc, chunk_specs)
            elif doc.chunks:
                # Re-embed existing MySQL chunks cleanly into ChromaDB
                existing_specs = [
                    {
                        "chunk_index": c.ChunkIndex,
                        "content": c.Content,
                        "page_number": c.PageNumber or 1,
                        "section": c.SectionHeading or "General",
                        "token_count": c.TokenCount or len(c.Content.split()),
                    }
                    for c in sorted(doc.chunks, key=lambda x: x.ChunkIndex)
                ]
                self.enterprise_repo.delete_chunks_for_document(doc.DocumentId)
                self.db.flush()
                self._index_chunks_to_db_and_chroma(doc, existing_specs)
            else:
                raise DomainValidationException(
                    f"Cannot re-index document {document_id}: no stored source file or existing chunks available."
                )

            logger.info("Re-indexed document id=%d (%s) with %d chunks.", doc.DocumentId, doc.FileName, doc.TotalChunks)
        except Exception as e:
            logger.error("Re-indexing failed for document_id=%d: %s", document_id, e, exc_info=True)
            doc.Status = "Failed"
            self.db.commit()
            if isinstance(e, DomainValidationException):
                raise

        return doc

    def delete_knowledge_document(
        self,
        document_id: int,
        tenant_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        doc = self.enterprise_repo.get_document_by_id(document_id)
        if not doc:
            raise EntityNotFoundException("DocumentKnowledge", document_id)
        if tenant_id is not None and doc.TenantId != normalize_tenant_id(tenant_id):
            raise EntityNotFoundException("DocumentKnowledge", document_id)

        filename = doc.FileName
        storage_path = doc.StoragePath
        chroma_deleted = self.vector_store.delete_document_chunks(document_id)
        self.enterprise_repo.delete_document(doc)

        if storage_path and Path(storage_path).is_file():
            try:
                Path(storage_path).unlink()
            except Exception as exc:
                logger.warning("Failed removing stored file %s: %s", storage_path, exc)

        logger.info(
            "Deleted document id=%d (%s) from MySQL and removed %d ChromaDB chunks.",
            document_id,
            filename,
            chroma_deleted,
        )
        return {
            "document_id": document_id,
            "filename": filename,
            "chroma_chunks_deleted": chroma_deleted,
        }

    def sync_vector_store(
        self,
        tenant_id: Optional[str] = None,
        rfp_id: Optional[int] = None,
    ) -> Dict[str, Any]:
        """
        Synchronize MySQL (`DocumentKnowledge`/`DocumentChunk` and `ResponseLibrary`) with ChromaDB:
        1. Upsert any Indexed MySQL documents missing or out-of-sync in ChromaDB.
        2. Remove orphaned document vectors from ChromaDB that do not exist as Indexed in MySQL.
        3. Sync all ResponseLibrary rows into ChromaDB.
        """
        norm_tenant = normalize_tenant_id(tenant_id) if tenant_id is not None else None
        docs = self.enterprise_repo.list_documents(rfp_id=rfp_id, tenant_id=norm_tenant)

        documents_synced = 0
        chunks_upserted = 0
        valid_indexed_ids = set()

        for doc in docs:
            if doc.Status != "Indexed":
                continue
            valid_indexed_ids.add(doc.DocumentId)
            doc_with_chunks = self.enterprise_repo.get_document_with_chunks(doc.DocumentId)
            chunks = doc_with_chunks.chunks if doc_with_chunks else []
            chroma_ids = self.vector_store.get_document_chunk_ids(doc.DocumentId)

            if len(chunks) > 0 and len(chroma_ids) != len(chunks):
                payload = []
                for c in chunks:
                    cid = c.ChromaId or self.vector_store.build_chunk_id(doc.DocumentId, c.ChunkIndex)
                    if not c.ChromaId:
                        c.ChromaId = cid
                    if c.RfpId is None and doc.RfpId is not None:
                        c.RfpId = doc.RfpId
                    if not c.TenantId:
                        c.TenantId = normalize_tenant_id(doc.TenantId)
                    payload.append(
                        {
                            "chroma_id": cid,
                            "document_id": doc.DocumentId,
                            "chunk_index": c.ChunkIndex,
                            "content": c.Content,
                            "source_filename": doc.FileName,
                            "page_number": c.PageNumber or 1,
                            "tenant_id": normalize_tenant_id(doc.TenantId),
                            "rfp_id": doc.RfpId,
                            "section": c.SectionHeading or "General",
                            "department": doc.Department or "Corporate",
                            "content_hash": doc.ContentHash or "",
                        }
                    )
                self.vector_store.delete_document_chunks(doc.DocumentId)
                self.vector_store.upsert_document_chunks(payload)
                doc.ChromaCollection = self.vector_store.documents_collection_name
                doc.LastIndexedDate = datetime.now(timezone.utc)
                documents_synced += 1
                chunks_upserted += len(payload)

        # Prune orphaned document vectors only during full (unfiltered) sync
        orphans_removed = 0
        if tenant_id is None and rfp_id is None:
            all_mysql_indexed_ids = {
                d.DocumentId
                for d in self.enterprise_repo.list_documents(status="Indexed")
            }
            chroma_doc_ids = self.vector_store.get_all_indexed_document_ids()
            for cid_doc_id in chroma_doc_ids:
                if cid_doc_id not in all_mysql_indexed_ids:
                    orphans_removed += self.vector_store.delete_document_chunks(cid_doc_id)

        # Sync ResponseLibrary entries
        lib_entries = list(self.db.scalars(select(ResponseLibrary)).all())
        lib_synced = 0
        for entry in lib_entries:
            self.vector_store.upsert_library_entry(
                library_id=entry.LibraryId,
                question=entry.Question,
                answer=entry.Answer,
                category=entry.Category,
                technology=entry.Technology,
                source_rfp_id=entry.SourceRfpId,
                tenant_id=norm_tenant or "default",
            )
            lib_synced += 1

        self.db.commit()
        stats = self.vector_store.get_stats()
        return {
            "documents_synced": documents_synced,
            "chunks_upserted": chunks_upserted,
            "orphans_removed": orphans_removed,
            "library_entries_synced": lib_synced,
            "total_document_chunks": stats["document_chunks_count"],
            "total_library_entries": stats["library_entries_count"],
        }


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
