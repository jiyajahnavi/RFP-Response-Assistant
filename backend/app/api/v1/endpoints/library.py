from typing import List, Optional
from fastapi import APIRouter, Query, status, HTTPException
from app.core.dependencies import AIServiceDep, ResponseRepositoryDep, VectorStoreDep
from app.models.entities import ResponseLibrary
from app.schemas.rfp import (
    ResponseLibraryItem,
    ResponseLibraryCreate,
    ResponseLibraryUpdate,
    LibrarySearchResponse,
)

router = APIRouter()


@router.get(
    "",
    response_model=List[ResponseLibraryItem],
    summary="List Response Library Entries",
    description="Returns verified historical Q&A responses in the library.",
)
def list_library_entries(
    response_repo: ResponseRepositoryDep,
    category: Optional[str] = Query(None, description="Filter by category"),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
):
    return response_repo.list_library_entries(category=category, skip=skip, limit=limit)


@router.post(
    "",
    response_model=ResponseLibraryItem,
    status_code=status.HTTP_201_CREATED,
    summary="Add Response to Library",
    description="Manually registers an approved standard response into the historical library and syncs to ChromaDB.",
)
def add_library_entry(
    entry_in: ResponseLibraryCreate,
    response_repo: ResponseRepositoryDep,
    vector_store: VectorStoreDep,
):
    entry = ResponseLibrary(
        Question=entry_in.Question,
        Answer=entry_in.Answer,
        Category=entry_in.Category or "General",
        Technology=entry_in.Technology or "Standard",
        SourceRfpId=entry_in.SourceRfpId,
    )
    created = response_repo.create_library_entry(entry)
    vector_store.upsert_library_entry(
        library_id=created.LibraryId,
        question=created.Question,
        answer=created.Answer,
        category=created.Category,
        technology=created.Technology,
        source_rfp_id=created.SourceRfpId,
    )
    return created


@router.get(
    "/search",
    response_model=List[LibrarySearchResponse],
    summary="Semantic Search in Response Library",
    description="Searches the response library using semantic vector similarity and keyword ranking.",
)
def search_library(
    ai_service: AIServiceDep,
    q: str = Query(..., min_length=2, description="Search query string"),
    category: Optional[str] = Query(None, description="Category filter"),
    tenant_id: Optional[str] = Query(None, description="Optional tenant scope"),
    top_k: int = Query(5, ge=1, le=20),
):
    return ai_service.search_response_library(query=q, category=category, top_k=top_k, tenant_id=tenant_id)


@router.put(
    "/{library_id}",
    response_model=ResponseLibraryItem,
    summary="Update Response Library Entry",
    description="Updates an existing verified Q&A entry in the knowledge library and ChromaDB.",
)
def update_library_entry(
    library_id: int,
    entry_in: ResponseLibraryUpdate,
    response_repo: ResponseRepositoryDep,
    vector_store: VectorStoreDep,
):
    entry = response_repo.get_library_entry_by_id(library_id)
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

    updated = response_repo.update_library_entry(entry)
    vector_store.upsert_library_entry(
        library_id=updated.LibraryId,
        question=updated.Question,
        answer=updated.Answer,
        category=updated.Category,
        technology=updated.Technology,
        source_rfp_id=updated.SourceRfpId,
    )
    return updated


@router.delete(
    "/{library_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete Response Library Entry",
    description="Deletes a verified Q&A entry from the knowledge library and ChromaDB.",
)
def delete_library_entry(
    library_id: int,
    response_repo: ResponseRepositoryDep,
    vector_store: VectorStoreDep,
):
    entry = response_repo.get_library_entry_by_id(library_id)
    if not entry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Response library entry with ID {library_id} not found",
        )
    vector_store.delete_library_entry(library_id)
    response_repo.delete_library_entry(entry)
    return None
