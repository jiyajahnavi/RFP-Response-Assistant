from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.core.database import get_db
from app.models.entities import ResponseLibrary
from app.schemas.rfp import (
    ResponseLibraryItem,
    ResponseLibraryCreate,
    ResponseLibraryUpdate,
    LibrarySearchResponse,
    ErrorDetail,
)
from app.services.ai_service import AIService

router = APIRouter()


@router.get(
    "",
    response_model=List[ResponseLibraryItem],
    summary="List Response Library Entries",
    description="Returns verified historical Q&A responses in the library.",
)
def list_library_entries(
    category: Optional[str] = Query(None, description="Filter by category"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
):
    stmt = select(ResponseLibrary)
    if category:
        stmt = stmt.where(ResponseLibrary.Category == category)
    stmt = stmt.offset(skip).limit(limit).order_by(ResponseLibrary.CreatedDate.desc())
    return list(db.scalars(stmt).all())


@router.post(
    "",
    response_model=ResponseLibraryItem,
    status_code=status.HTTP_201_CREATED,
    summary="Add Response to Library",
    description="Manually registers an approved standard response into the historical library.",
)
def add_library_entry(
    entry_in: ResponseLibraryCreate,
    db: Session = Depends(get_db),
):
    entry = ResponseLibrary(
        Question=entry_in.Question,
        Answer=entry_in.Answer,
        Category=entry_in.Category or "General",
        Technology=entry_in.Technology or "Standard",
        SourceRfpId=entry_in.SourceRfpId,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@router.get(
    "/search",
    response_model=List[LibrarySearchResponse],
    summary="Semantic Search in Response Library",
    description="Searches the response library using semantic vector similarity and keyword ranking.",
)
def search_library(
    q: str = Query(..., min_length=2, description="Search query string"),
    category: Optional[str] = Query(None, description="Category filter"),
    top_k: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
):
    ai_service = AIService(db)
    return ai_service.search_response_library(query=q, category=category, top_k=top_k)


@router.put(
    "/{library_id}",
    response_model=ResponseLibraryItem,
    summary="Update Response Library Entry",
    description="Updates an existing verified Q&A entry in the knowledge library.",
)
def update_library_entry(
    library_id: int,
    entry_in: ResponseLibraryUpdate,
    db: Session = Depends(get_db),
):
    entry = db.get(ResponseLibrary, library_id)
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Response library entry with ID {library_id} not found",
        )
    if entry_in.Question is not None:
        entry.Question = entry_in.Question
    if entry_in.Answer is not None:
        entry.Answer = entry_in.Answer
    if entry_in.Category is not None:
        entry.Category = entry_in.Category
    if entry_in.Technology is not None:
        entry.Technology = entry_in.Technology

    db.commit()
    db.refresh(entry)
    return entry


@router.delete(
    "/{library_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete Response Library Entry",
    description="Deletes a verified Q&A entry from the knowledge library.",
)
def delete_library_entry(
    library_id: int,
    db: Session = Depends(get_db),
):
    entry = db.get(ResponseLibrary, library_id)
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Response library entry with ID {library_id} not found",
        )
    db.delete(entry)
    db.commit()
    return None
