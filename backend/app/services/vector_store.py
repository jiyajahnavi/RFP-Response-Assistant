import logging
import os
import threading
from collections import OrderedDict
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional, Protocol, runtime_checkable

import chromadb
from chromadb.config import Settings as ChromaSettings

from app.core.config import settings

logger = logging.getLogger("rfp_assistant.services.vector_store")

# Prevent HuggingFace xet protocol stalls on macOS/local environments
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")


@runtime_checkable
class EmbeddingProviderProtocol(Protocol):
    """Protocol for injectable local or custom embedding providers."""

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        ...

    def embed_query(self, text: str) -> List[float]:
        ...


class LocalEmbeddingService:
    """
    Local embedding generator backed by SentenceTransformers (`all-MiniLM-L6-v2`).
    Requires no external API keys or Chroma Cloud credentials.
    Uses lazy initialization and a bounded LRU cache for repeated query embeddings.
    """

    def __init__(
        self,
        model_name: Optional[str] = None,
        cache_size: int = 1024,
    ):
        self.model_name = model_name or settings.EMBEDDING_MODEL_NAME
        self._model: Optional[Any] = None
        self._lock = threading.Lock()
        self._cache_size = cache_size
        self._query_cache: "OrderedDict[str, List[float]]" = OrderedDict()

    def _get_model(self) -> Any:
        if self._model is not None:
            return self._model
        with self._lock:
            if self._model is None:
                from sentence_transformers import SentenceTransformer

                logger.info("Loading local embedding model '%s'...", self.model_name)
                try:
                    self._model = SentenceTransformer(self.model_name, local_files_only=True)
                except Exception:
                    self._model = SentenceTransformer(self.model_name)
                logger.info("Local embedding model '%s' loaded.", self.model_name)
        return self._model

    def clear_cache(self) -> None:
        self._query_cache.clear()

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        if not texts:
            return []
        cleaned = [t.strip()[:4000] if t and t.strip() else " " for t in texts]
        model = self._get_model()
        vectors = model.encode(
            cleaned,
            normalize_embeddings=True,
            convert_to_numpy=True,
            show_progress_bar=False,
        )
        return [vec.tolist() for vec in vectors]

    def embed_query(self, text: str) -> List[float]:
        normalized = (text or "").strip()[:2000]
        if not normalized:
            return []
        if normalized in self._query_cache:
            self._query_cache.move_to_end(normalized)
            return self._query_cache[normalized]

        vec = self.embed_documents([normalized])[0]
        self._query_cache[normalized] = vec
        if len(self._query_cache) > self._cache_size:
            self._query_cache.popitem(last=False)
        return vec


@lru_cache(maxsize=1)
def get_local_embedding_service() -> LocalEmbeddingService:
    """Singleton provider for local `all-MiniLM-L6-v2` embeddings."""
    return LocalEmbeddingService(model_name=settings.EMBEDDING_MODEL_NAME)


def normalize_tenant_id(tenant_id: Optional[str]) -> str:
    """Normalize tenant identifier with 'default' fallback."""
    if not tenant_id or not str(tenant_id).strip():
        return "default"
    return str(tenant_id).strip()


class ChromaVectorStore:
    """
    Persistent local ChromaDB vector store for document chunks and response library entries.
    Supports metadata filtering (tenant_id, rfp_id, document_id, department, category),
    deterministic IDs, duplicate-safe upserts, deletion, and MySQL synchronization.
    """

    def __init__(
        self,
        persist_directory: Optional[str] = None,
        documents_collection_name: Optional[str] = None,
        library_collection_name: Optional[str] = None,
        embedding_service: Optional[EmbeddingProviderProtocol] = None,
        client: Optional[Any] = None,
    ):
        self.persist_directory = persist_directory or settings.CHROMA_PERSIST_DIRECTORY
        self.documents_collection_name = documents_collection_name or settings.CHROMA_COLLECTION_DOCUMENTS
        self.library_collection_name = library_collection_name or settings.CHROMA_COLLECTION_LIBRARY
        self.embedding_service: EmbeddingProviderProtocol = embedding_service or get_local_embedding_service()
        self._client = client
        self._doc_collection: Optional[Any] = None
        self._lib_collection: Optional[Any] = None
        self._lock = threading.Lock()

    def _get_client(self) -> Any:
        if self._client is not None:
            return self._client
        with self._lock:
            if self._client is None:
                persist_path = Path(self.persist_directory).resolve()
                persist_path.mkdir(parents=True, exist_ok=True)
                chroma_settings = ChromaSettings(
                    anonymized_telemetry=settings.CHROMA_ANONYMIZED_TELEMETRY,
                    allow_reset=True,
                )
                self._client = chromadb.PersistentClient(
                    path=str(persist_path),
                    settings=chroma_settings,
                )
                logger.info("Initialized persistent ChromaDB client at %s", persist_path)
        return self._client

    @property
    def documents_collection(self) -> Any:
        if self._doc_collection is None:
            client = self._get_client()
            self._doc_collection = client.get_or_create_collection(
                name=self.documents_collection_name,
                metadata={"hnsw:space": "cosine"},
            )
        return self._doc_collection

    @property
    def library_collection(self) -> Any:
        if self._lib_collection is None:
            client = self._get_client()
            self._lib_collection = client.get_or_create_collection(
                name=self.library_collection_name,
                metadata={"hnsw:space": "cosine"},
            )
        return self._lib_collection

    @staticmethod
    def build_chunk_id(document_id: int, chunk_index: int) -> str:
        return f"doc_{document_id}_chunk_{chunk_index}"

    @staticmethod
    def build_library_id(library_id: int) -> str:
        return f"lib_{library_id}"

    @staticmethod
    def _build_where_clause(conditions: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        if not conditions:
            return None
        if len(conditions) == 1:
            return conditions[0]
        return {"$and": conditions}

    @staticmethod
    def _distance_to_score(distance: Optional[float]) -> float:
        if distance is None:
            return 0.0
        # Chroma cosine distance = 1 - cosine_similarity
        return round(max(0.0, min(1.0, 1.0 - float(distance))), 4)

    # -------------------------------------------------------------------------
    # Document Chunk Operations
    # -------------------------------------------------------------------------
    def upsert_document_chunks(self, chunks_data: List[Dict[str, Any]]) -> List[str]:
        """
        Upsert chunk texts, embeddings, and metadata into ChromaDB.
        Expected keys per item:
          document_id, chunk_index, content, source_filename, page_number,
          tenant_id, rfp_id (or None), section, department, content_hash
        """
        if not chunks_data:
            return []

        ids: List[str] = []
        documents: List[str] = []
        metadatas: List[Dict[str, Any]] = []

        for item in chunks_data:
            doc_id = int(item["document_id"])
            chunk_idx = int(item["chunk_index"])
            chunk_id = item.get("chroma_id") or self.build_chunk_id(doc_id, chunk_idx)
            rfp_id = item.get("rfp_id")
            ids.append(chunk_id)
            documents.append(item["content"])
            metadatas.append(
                {
                    "tenant_id": normalize_tenant_id(item.get("tenant_id")),
                    "rfp_id": int(rfp_id) if rfp_id is not None else 0,
                    "is_global": rfp_id is None,
                    "document_id": doc_id,
                    "source_filename": str(item.get("source_filename") or "Unknown"),
                    "page_number": int(item.get("page_number") or 1),
                    "chunk_index": chunk_idx,
                    "section": str(item.get("section") or "General"),
                    "department": str(item.get("department") or "Corporate"),
                    "content_hash": str(item.get("content_hash") or ""),
                }
            )

        embeddings = self.embedding_service.embed_documents(documents)
        self.documents_collection.upsert(
            ids=ids,
            documents=documents,
            embeddings=embeddings,
            metadatas=metadatas,
        )
        logger.info("Upserted %d chunks into ChromaDB collection '%s'.", len(ids), self.documents_collection_name)
        return ids

    def delete_document_chunks(self, document_id: int) -> int:
        """Delete all vector chunks belonging to a specific document_id."""
        collection = self.documents_collection
        existing = collection.get(where={"document_id": int(document_id)}, include=[])
        existing_ids = existing.get("ids") or []
        if existing_ids:
            collection.delete(ids=existing_ids)
            logger.info("Deleted %d ChromaDB chunks for document_id=%d.", len(existing_ids), document_id)
        return len(existing_ids)

    def delete_rfp_documents(self, rfp_id: int) -> int:
        """Delete all vector chunks scoped to an RFP when the RFP is deleted."""
        collection = self.documents_collection
        existing = collection.get(where={"rfp_id": int(rfp_id)}, include=[])
        existing_ids = existing.get("ids") or []
        if existing_ids:
            collection.delete(ids=existing_ids)
            logger.info("Deleted %d ChromaDB chunks for rfp_id=%d.", len(existing_ids), rfp_id)
        return len(existing_ids)

    def get_document_chunk_ids(self, document_id: int) -> List[str]:
        existing = self.documents_collection.get(where={"document_id": int(document_id)}, include=[])
        return list(existing.get("ids") or [])

    def get_all_indexed_document_ids(self) -> List[int]:
        data = self.documents_collection.get(include=["metadatas"])
        metadatas = data.get("metadatas") or []
        doc_ids = {int(m["document_id"]) for m in metadatas if m and "document_id" in m}
        return sorted(doc_ids)

    def query_documents(
        self,
        query_text: str,
        top_k: int = 5,
        tenant_id: Optional[str] = None,
        rfp_id: Optional[int] = None,
        document_id: Optional[int] = None,
        department: Optional[str] = None,
        include_global: bool = True,
    ) -> List[Dict[str, Any]]:
        """Semantic similarity search over ChromaDB document chunks with metadata filters."""
        if not query_text or not query_text.strip() or top_k <= 0:
            return []

        collection = self.documents_collection
        total_count = collection.count()
        if total_count == 0:
            return []

        conditions: List[Dict[str, Any]] = []
        if tenant_id is not None:
            conditions.append({"tenant_id": normalize_tenant_id(tenant_id)})

        if rfp_id is not None:
            if include_global:
                conditions.append({"$or": [{"rfp_id": int(rfp_id)}, {"is_global": True}]})
            else:
                conditions.append({"rfp_id": int(rfp_id)})
        elif not include_global:
            conditions.append({"is_global": False})

        if document_id is not None:
            conditions.append({"document_id": int(document_id)})

        if department:
            conditions.append({"department": department})

        where_clause = self._build_where_clause(conditions)

        # Determine eligible count when filtered to avoid Chroma n_results > available errors
        n_results = min(int(top_k), total_count)
        if where_clause is not None:
            matched = collection.get(where=where_clause, include=[])
            matched_count = len(matched.get("ids") or [])
            if matched_count == 0:
                return []
            n_results = min(int(top_k), matched_count)

        query_embedding = self.embedding_service.embed_query(query_text)
        if not query_embedding:
            return []

        query_kwargs: Dict[str, Any] = {
            "query_embeddings": [query_embedding],
            "n_results": n_results,
            "include": ["documents", "metadatas", "distances"],
        }
        if where_clause is not None:
            query_kwargs["where"] = where_clause

        results = collection.query(**query_kwargs)
        docs_list = (results.get("documents") or [[]])[0]
        metas_list = (results.get("metadatas") or [[]])[0]
        dists_list = (results.get("distances") or [[]])[0]
        ids_list = (results.get("ids") or [[]])[0]

        matches: List[Dict[str, Any]] = []
        for idx, doc_text in enumerate(docs_list):
            meta = metas_list[idx] if idx < len(metas_list) and metas_list[idx] else {}
            dist = dists_list[idx] if idx < len(dists_list) else None
            chroma_id = ids_list[idx] if idx < len(ids_list) else None
            score = self._distance_to_score(dist)
            raw_rfp_id = meta.get("rfp_id")
            is_global = bool(meta.get("is_global", False))

            matches.append(
                {
                    "source_type": "document",
                    "chroma_id": chroma_id,
                    "document_id": meta.get("document_id"),
                    "document_name": meta.get("source_filename", "Corporate Document"),
                    "page": int(meta.get("page_number", 1)),
                    "chunk_index": int(meta.get("chunk_index", 1)),
                    "section": meta.get("section", "General"),
                    "department": meta.get("department", "Corporate"),
                    "tenant_id": meta.get("tenant_id", "default"),
                    "rfp_id": None if is_global or raw_rfp_id == 0 else raw_rfp_id,
                    "excerpt": (doc_text or "")[:350],
                    "content": doc_text or "",
                    "confidence_score": round(score, 3),
                }
            )

        return matches

    # -------------------------------------------------------------------------
    # Response Library Operations
    # -------------------------------------------------------------------------
    def upsert_library_entry(
        self,
        library_id: int,
        question: str,
        answer: str,
        category: Optional[str] = None,
        technology: Optional[str] = None,
        source_rfp_id: Optional[int] = None,
        tenant_id: str = "default",
    ) -> str:
        chroma_id = self.build_library_id(library_id)
        combined = f"Question: {question}\nAnswer: {answer}"
        embedding = self.embedding_service.embed_documents([combined])[0]
        self.library_collection.upsert(
            ids=[chroma_id],
            documents=[combined],
            embeddings=[embedding],
            metadatas=[
                {
                    "tenant_id": normalize_tenant_id(tenant_id),
                    "library_id": int(library_id),
                    "question": (question or "")[:1000],
                    "answer": (answer or "")[:2000],
                    "category": str(category or "General"),
                    "technology": str(technology or "Standard"),
                    "source_rfp_id": int(source_rfp_id) if source_rfp_id is not None else 0,
                }
            ],
        )
        return chroma_id

    def delete_library_entry(self, library_id: int) -> None:
        chroma_id = self.build_library_id(library_id)
        existing = self.library_collection.get(ids=[chroma_id], include=[])
        if existing.get("ids"):
            self.library_collection.delete(ids=[chroma_id])

    def query_library(
        self,
        query_text: str,
        top_k: int = 5,
        tenant_id: Optional[str] = None,
        category: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        if not query_text or not query_text.strip() or top_k <= 0:
            return []

        collection = self.library_collection
        total_count = collection.count()
        if total_count == 0:
            return []

        conditions: List[Dict[str, Any]] = []
        if tenant_id is not None:
            conditions.append({"tenant_id": normalize_tenant_id(tenant_id)})
        if category:
            conditions.append({"category": category})

        where_clause = self._build_where_clause(conditions)
        n_results = min(int(top_k), total_count)

        if where_clause is not None:
            matched = collection.get(where=where_clause, include=[])
            matched_count = len(matched.get("ids") or [])
            if matched_count == 0:
                return []
            n_results = min(int(top_k), matched_count)

        query_embedding = self.embedding_service.embed_query(query_text)
        if not query_embedding:
            return []

        query_kwargs: Dict[str, Any] = {
            "query_embeddings": [query_embedding],
            "n_results": n_results,
            "include": ["documents", "metadatas", "distances"],
        }
        if where_clause is not None:
            query_kwargs["where"] = where_clause

        results = collection.query(**query_kwargs)
        docs_list = (results.get("documents") or [[]])[0]
        metas_list = (results.get("metadatas") or [[]])[0]
        dists_list = (results.get("distances") or [[]])[0]

        matches: List[Dict[str, Any]] = []
        for idx, doc_text in enumerate(docs_list):
            meta = metas_list[idx] if idx < len(metas_list) and metas_list[idx] else {}
            dist = dists_list[idx] if idx < len(dists_list) else None
            score = self._distance_to_score(dist)
            lib_id = meta.get("library_id")
            cat = meta.get("category", "General")
            ans = meta.get("answer") or doc_text
            matches.append(
                {
                    "source_type": "library",
                    "document_id": lib_id,
                    "document_name": f"Verified Response Library #{lib_id} ({cat})",
                    "page": 1,
                    "chunk_index": 0,
                    "section": meta.get("technology") or cat or "Standard",
                    "tenant_id": meta.get("tenant_id", "default"),
                    "rfp_id": None if meta.get("source_rfp_id", 0) == 0 else meta.get("source_rfp_id"),
                    "excerpt": ans[:350],
                    "content": ans,
                    "question": meta.get("question", ""),
                    "category": cat,
                    "technology": meta.get("technology", "Standard"),
                    "confidence_score": round(score, 3),
                }
            )
        return matches

    def get_stats(self) -> Dict[str, Any]:
        return {
            "persist_directory": str(Path(self.persist_directory).resolve()),
            "embedding_model": settings.EMBEDDING_MODEL_NAME,
            "embedding_provider": settings.EMBEDDING_PROVIDER,
            "documents_collection": self.documents_collection_name,
            "document_chunks_count": self.documents_collection.count(),
            "library_collection": self.library_collection_name,
            "library_entries_count": self.library_collection.count(),
        }


@lru_cache(maxsize=1)
def get_chroma_vector_store() -> ChromaVectorStore:
    """Singleton provider for persistent ChromaVectorStore."""
    return ChromaVectorStore()
