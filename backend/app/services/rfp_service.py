import logging
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, List, Optional, Union
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.repositories.rfp_repository import RFPRepository
from app.models.entities import RFP, RFPQuestion, ApplicationUser, RFPSourceDocument
from app.schemas.rfp import (
    RFPCreate,
    RFPUpdate,
    QuestionCreate,
    QuestionUpdate,
)
from app.core.config import settings
from app.core.exceptions import EntityNotFoundException, DomainValidationException
from app.utils.classifier import classify_question
from app.utils.document_parser import parse_document

logger = logging.getLogger("rfp_assistant.services.rfp")


class RFPService:
    """Service layer handling RFP and Question business logic via injected RFPRepository."""

    def __init__(self, repository: Union[RFPRepository, Session], vector_store: Optional[Any] = None):
        # Supports injected RFPRepository (preferred DI) and Session fallback for direct unit tests
        if isinstance(repository, Session):
            self.repository = RFPRepository(repository)
        else:
            self.repository = repository
        self.vector_store = vector_store

    # --- RFP Operations ---
    def list_rfps(self, skip: int = 0, limit: int = 100) -> List[RFP]:
        logger.info("Listing RFPs: skip=%d, limit=%d", skip, limit)
        return self.repository.get_all(skip=skip, limit=limit)

    def get_rfp_by_id(self, rfp_id: int) -> RFP:
        logger.info("Fetching RFP with id: %d", rfp_id)
        rfp = self.repository.get_by_id(rfp_id)
        if not rfp:
            logger.warning("RFP with id %d not found", rfp_id)
            raise EntityNotFoundException("RFP", rfp_id)
        return rfp

    def create_rfp(self, rfp_in: RFPCreate) -> RFP:
        logger.info("Creating new RFP for customer: %s", rfp_in.CustomerName)
        if rfp_in.CreatedBy is not None:
            user = self.repository.get_user_by_id(rfp_in.CreatedBy)
            if not user:
                raise EntityNotFoundException("ApplicationUser", rfp_in.CreatedBy)

        rfp = RFP(
            Title=rfp_in.Title,
            CustomerName=rfp_in.CustomerName,
            Description=rfp_in.Description,
            DueDate=rfp_in.DueDate,
            EstimatedValue=rfp_in.EstimatedValue,
            Status=rfp_in.Status,
            CreatedBy=rfp_in.CreatedBy,
        )
        return self.repository.create(rfp)

    def update_rfp(self, rfp_id: int, rfp_in: RFPUpdate) -> RFP:
        logger.info("Updating RFP with id: %d", rfp_id)
        rfp = self.get_rfp_by_id(rfp_id)

        update_data = rfp_in.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(rfp, field, value)

        return self.repository.update(rfp)

    def delete_rfp(self, rfp_id: int) -> None:
        logger.info("Deleting RFP with id: %d", rfp_id)
        rfp = self.get_rfp_by_id(rfp_id)
        db = getattr(self.repository, "db", None)
        stored_paths = []
        if db is not None:
            source_docs = list(
                db.scalars(select(RFPSourceDocument).where(RFPSourceDocument.RfpId == rfp_id)).all()
            )
            stored_paths = [d.StoragePath for d in source_docs if d.StoragePath]
        self.repository.delete(rfp)
        for path_str in stored_paths:
            try:
                p = Path(path_str)
                if p.is_file():
                    p.unlink()
            except Exception as exc:
                logger.warning("Failed to remove stored RFP source file %s: %s", path_str, exc)
        if self.vector_store is not None:
            try:
                self.vector_store.delete_rfp_documents(rfp_id)
            except Exception as exc:
                logger.warning("Failed to clean ChromaDB vectors for deleted rfp_id=%d: %s", rfp_id, exc)

    # --- Question Operations ---
    def list_questions(self, rfp_id: int) -> List[RFPQuestion]:
        self.get_rfp_by_id(rfp_id)
        return self.repository.get_questions_by_rfp(rfp_id)

    def get_question_by_id(self, question_id: int) -> RFPQuestion:
        q = self.repository.get_question_by_id(question_id)
        if not q:
            raise EntityNotFoundException("RFPQuestion", question_id)
        return q

    def create_question(self, rfp_id: int, q_in: QuestionCreate) -> RFPQuestion:
        self.get_rfp_by_id(rfp_id)

        if q_in.AssignedTo is not None:
            self.validate_sme_user(q_in.AssignedTo)

        sequence = q_in.Sequence
        if sequence is None:
            sequence = self.repository.get_max_sequence(rfp_id) + 1

        category = q_in.Category or classify_question(q_in.QuestionText)

        question = RFPQuestion(
            RfpId=rfp_id,
            QuestionText=q_in.QuestionText,
            Category=category,
            Sequence=sequence,
            Status=q_in.Status,
            AssignedTo=q_in.AssignedTo,
        )
        return self.repository.create_question(question)

    def update_question(self, question_id: int, q_in: QuestionUpdate) -> RFPQuestion:
        question = self.get_question_by_id(question_id)

        update_data = q_in.model_dump(exclude_unset=True)
        if "AssignedTo" in update_data and update_data["AssignedTo"] is not None:
            self.validate_sme_user(update_data["AssignedTo"])

        if "QuestionText" in update_data and "Category" not in update_data:
            question.Category = classify_question(update_data["QuestionText"])

        for field, value in update_data.items():
            setattr(question, field, value)

        return self.repository.update_question(question)

    def delete_question(self, question_id: int) -> None:
        question = self.get_question_by_id(question_id)
        self.repository.delete_question(question)

    def assign_question(self, question_id: int, user_id: Optional[int]) -> RFPQuestion:
        question = self.get_question_by_id(question_id)
        if user_id is not None:
            self.validate_sme_user(user_id)
        question.AssignedTo = user_id
        return self.repository.update_question(question)

    def validate_sme_user(self, user_id: int) -> ApplicationUser:
        user = self.repository.get_user_by_id(user_id)
        if not user:
            raise EntityNotFoundException("ApplicationUser", user_id)
        return user

    # --- Document Ingestion ---
    def _save_rfp_source_document(self, rfp_id: int, filename: str, file_bytes: bytes) -> None:
        """Persist uploaded RFP questionnaire file on disk and in rfp_source_documents (separate from Company Knowledge Base)."""
        db = getattr(self.repository, "db", None)
        if db is None:
            return
        try:
            ext = filename.split(".")[-1].lower() if "." in filename else "bin"
            safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(filename or "rfp_document"))
            storage_dir = Path(settings.UPLOAD_STORAGE_DIR).resolve() / "rfp_sources"
            storage_dir.mkdir(parents=True, exist_ok=True)
            timestamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
            target_path = storage_dir / f"rfp_{rfp_id}_{timestamp}_{safe_name}"
            target_path.write_bytes(file_bytes)

            doc_record = RFPSourceDocument(
                RfpId=rfp_id,
                FileName=filename,
                FileType=ext,
                FileSizeBytes=len(file_bytes),
                StoragePath=str(target_path),
                UploadedDate=datetime.now(timezone.utc),
            )
            db.add(doc_record)
            db.commit()
        except Exception as exc:
            logger.warning("Failed to save uploaded RFP source document metadata: %s", exc)

    def list_source_documents(self, rfp_id: int) -> List[RFPSourceDocument]:
        self.get_rfp_by_id(rfp_id)
        db = getattr(self.repository, "db", None)
        if db is None:
            return []
        stmt = (
            select(RFPSourceDocument)
            .where(RFPSourceDocument.RfpId == rfp_id)
            .order_by(RFPSourceDocument.UploadedDate.desc())
        )
        return list(db.scalars(stmt).all())

    def get_source_document(self, source_doc_id: int) -> RFPSourceDocument:
        db = getattr(self.repository, "db", None)
        doc = db.get(RFPSourceDocument, source_doc_id) if db is not None else None
        if not doc:
            raise EntityNotFoundException("RFPSourceDocument", source_doc_id)
        return doc

    def ingest_document(self, rfp_id: int, filename: str, file_bytes: bytes) -> List[RFPQuestion]:
        """
        Parses questions from uploaded PDF, DOCX, or XLSX file,
        stores the uploaded source document for viewing in the workbench,
        applies classification, automatically numbers sequences, and saves in batch.
        """
        self.get_rfp_by_id(rfp_id)
        parsed_items = parse_document(filename, file_bytes)

        if not parsed_items:
            raise DomainValidationException("No questions could be extracted from the uploaded document.")

        self._save_rfp_source_document(rfp_id, filename, file_bytes)

        current_max_seq = self.repository.get_max_sequence(rfp_id)
        questions_to_create = [
            RFPQuestion(
                RfpId=rfp_id,
                QuestionText=item["QuestionText"],
                Category=item["Category"],
                Sequence=current_max_seq + idx,
                Status="Pending",
            )
            for idx, item in enumerate(parsed_items, start=1)
        ]

        return self.repository.create_questions_batch(questions_to_create)
