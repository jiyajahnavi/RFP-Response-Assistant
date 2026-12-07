import io
import json
from types import SimpleNamespace
from unittest.mock import MagicMock

import docx
import openpyxl
from fastapi import status
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.dependencies import get_ai_client
from app.main import app
from app.models.entities import (
    AuditLog,
    DocumentChunk,
    DocumentKnowledge,
    RFP,
    RFPQuestion,
    RFPResponse,
    ResponseLibrary,
)
from app.services.ai_service import AIService
from app.services.enterprise_service import DocumentKnowledgeService
import app.services.vector_store as vector_store_module


def _make_docx_bytes(paragraphs, table_rows=None) -> bytes:
    d = docx.Document()
    for p in paragraphs:
        d.add_paragraph(p)
    if table_rows:
        t = d.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        for r_idx, row in enumerate(table_rows):
            for c_idx, val in enumerate(row):
                t.cell(r_idx, c_idx).text = val
    buf = io.BytesIO()
    d.save(buf)
    return buf.getvalue()


def _make_xlsx_bytes(sheets: dict) -> bytes:
    wb = openpyxl.Workbook()
    first = True
    for name, rows in sheets.items():
        ws = wb.active if first else wb.create_sheet(title=name)
        ws.title = name
        first = False
        for row in rows:
            ws.append(row)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _make_pdf_bytes(lines) -> bytes:
    from reportlab.lib.pagesizes import letter
    from reportlab.pdfgen import canvas

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=letter)
    y = 750
    for idx, page_lines in enumerate(lines):
        if idx > 0:
            c.showPage()
            y = 750
        for line in page_lines:
            c.drawString(72, y, line)
            y -= 20
    c.save()
    return buf.getvalue()


def test_ingest_pdf_docx_xlsx_and_chroma_metadata(client: TestClient, db_session: Session):
    """Verify PDF, DOCX, and XLSX ingestion stores chunks in MySQL and ChromaDB with full metadata."""
    rfp = RFP(Title="Cloud Security Procurement", CustomerName="FinBank", Status="Draft")
    db_session.add(rfp)
    db_session.commit()
    db_session.refresh(rfp)

    # 1. PDF upload (multi-page)
    pdf_bytes = _make_pdf_bytes([
        ["SOC 2 Type II Compliance Report", "We maintain annual SOC 2 Type II and ISO 27001 certification."],
        ["Encryption Policy", "All customer data is encrypted with AES-256 at rest and TLS 1.3 in transit."],
    ])
    res_pdf = client.post(
        "/api/v1/documents/upload",
        files={"file": ("soc2_report.pdf", pdf_bytes, "application/pdf")},
        data={"department": "Security", "rfp_id": str(rfp.RfpId), "tenant_id": "finbank"},
    )
    assert res_pdf.status_code == status.HTTP_201_CREATED
    pdf_doc = res_pdf.json()
    assert pdf_doc["Status"] == "Indexed"
    assert pdf_doc["TenantId"] == "finbank"
    assert pdf_doc["RfpId"] == rfp.RfpId
    assert pdf_doc["TotalChunks"] >= 2
    assert pdf_doc["ContentHash"]

    # 2. DOCX upload (paragraphs + table)
    docx_bytes = _make_docx_bytes(
        ["Enterprise Disaster Recovery Runbook: Automated multi-region failover achieves RTO under 30 minutes."],
        table_rows=[["Metric", "Target"], ["RPO", "15 minutes"]],
    )
    res_docx = client.post(
        "/api/v1/documents/upload",
        files={"file": ("dr_runbook.docx", docx_bytes, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
        data={"department": "SRE", "tenant_id": "finbank"},
    )
    assert res_docx.status_code == status.HTTP_201_CREATED
    docx_doc = res_docx.json()
    assert docx_doc["Status"] == "Indexed"
    assert docx_doc["TotalChunks"] >= 1

    # 3. XLSX upload
    xlsx_bytes = _make_xlsx_bytes({
        "SLA": [["Tier", "Uptime"], ["Enterprise", "99.99% uptime SLA with 24/7 support"]],
    })
    res_xlsx = client.post(
        "/api/v1/documents/upload",
        files={"file": ("sla_matrix.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        data={"department": "Operations", "tenant_id": "finbank"},
    )
    assert res_xlsx.status_code == status.HTTP_201_CREATED
    assert res_xlsx.json()["Status"] == "Indexed"

    # Verify ChromaDB metadata directly
    vector_store = vector_store_module.get_chroma_vector_store()
    raw = vector_store.documents_collection.get(
        where={"document_id": pdf_doc["DocumentId"]},
        include=["metadatas", "embeddings"],
    )
    assert len(raw["ids"]) == pdf_doc["TotalChunks"]
    first_meta = raw["metadatas"][0]
    assert first_meta["tenant_id"] == "finbank"
    assert first_meta["rfp_id"] == rfp.RfpId
    assert first_meta["document_id"] == pdf_doc["DocumentId"]
    assert first_meta["source_filename"] == "soc2_report.pdf"
    assert first_meta["page_number"] == 1
    assert first_meta["chunk_index"] == 1
    # all-MiniLM-L6-v2 produces 384-dimensional embeddings
    assert len(raw["embeddings"][0]) == 384


def test_semantic_search_top_k_and_isolation(client: TestClient, db_session: Session):
    """Verify semantic ranking, configurable top_k, and strict tenant/RFP isolation."""
    rfp1 = RFP(Title="RFP One", CustomerName="Alpha", Status="Draft")
    rfp2 = RFP(Title="RFP Two", CustomerName="Beta", Status="Draft")
    db_session.add_all([rfp1, rfp2])
    db_session.commit()
    db_session.refresh(rfp1)
    db_session.refresh(rfp2)

    # Tenant Alpha, RFP 1
    client.post(
        "/api/v1/documents/upload",
        files={"file": ("alpha_security.txt", b"Alpha Corp uses AES-256 encryption and hardware security modules (HSM) for key management.", "text/plain")},
        data={"department": "Security", "rfp_id": str(rfp1.RfpId), "tenant_id": "tenant_alpha"},
    )
    # Tenant Alpha, RFP 2
    client.post(
        "/api/v1/documents/upload",
        files={"file": ("alpha_pricing.txt", b"Alpha Corp RFP2 commercial licensing fee is $50,000 per year.", "text/plain")},
        data={"department": "Finance", "rfp_id": str(rfp2.RfpId), "tenant_id": "tenant_alpha"},
    )
    # Tenant Alpha, Global
    client.post(
        "/api/v1/documents/upload",
        files={"file": ("alpha_global_sla.txt", b"Alpha Corp global SLA provides 99.95% uptime and 15-minute P1 incident response.", "text/plain")},
        data={"department": "Support", "tenant_id": "tenant_alpha"},
    )
    # Tenant Beta (must NEVER leak to Tenant Alpha)
    client.post(
        "/api/v1/documents/upload",
        files={"file": ("beta_secret.txt", b"Beta Corp confidential AES-256 encryption key vault secret.", "text/plain")},
        data={"department": "Security", "rfp_id": str(rfp1.RfpId), "tenant_id": "tenant_beta"},
    )

    # 1. Tenant isolation check
    res_alpha = client.post(
        "/api/v1/documents/search",
        json={"query": "AES-256 encryption key management", "top_k": 5, "tenant_id": "tenant_alpha"},
    )
    assert res_alpha.status_code == 200
    results = res_alpha.json()["results"]
    assert len(results) >= 1
    assert all(r["tenant_id"] == "tenant_alpha" for r in results)
    assert all(r["document_name"] != "beta_secret.txt" for r in results)
    assert results[0]["document_name"] == "alpha_security.txt"

    # 2. RFP isolation (include_global=False excludes global + RFP 2)
    res_rfp1_strict = client.post(
        "/api/v1/documents/search",
        json={
            "query": "uptime SLA or encryption",
            "top_k": 5,
            "tenant_id": "tenant_alpha",
            "rfp_id": rfp1.RfpId,
            "include_global": False,
        },
    )
    assert res_rfp1_strict.status_code == 200
    strict_names = {r["document_name"] for r in res_rfp1_strict.json()["results"]}
    assert "alpha_security.txt" in strict_names
    assert "alpha_global_sla.txt" not in strict_names
    assert "alpha_pricing.txt" not in strict_names

    # 3. RFP with include_global=True includes RFP 1 + global, excludes RFP 2
    res_rfp1_global = client.post(
        "/api/v1/documents/search",
        json={
            "query": "SLA uptime and commercial licensing",
            "top_k": 5,
            "tenant_id": "tenant_alpha",
            "rfp_id": rfp1.RfpId,
            "include_global": True,
        },
    )
    global_names = {r["document_name"] for r in res_rfp1_global.json()["results"]}
    assert "alpha_global_sla.txt" in global_names
    assert "alpha_pricing.txt" not in global_names

    # 4. Configurable top_k limit
    res_top1 = client.get(
        "/api/v1/documents/search",
        params={"q": "Alpha Corp encryption SLA", "top_k": 1, "tenant_id": "tenant_alpha"},
    )
    assert res_top1.status_code == 200
    assert res_top1.json()["total_results"] == 1


def test_grounded_generation_citations_insufficient_evidence_and_mysql_persistence(
    client: TestClient,
    db_session: Session,
):
    """Verify Gemini grounded generation, citations, MySQL persistence, and insufficient-evidence gating."""
    rfp = RFP(Title="Zero Trust RFP", CustomerName="GovCloud", Status="Draft")
    db_session.add(rfp)
    db_session.commit()
    db_session.refresh(rfp)

    q_supported = RFPQuestion(
        RfpId=rfp.RfpId,
        QuestionText="What encryption standards and compliance certifications do you maintain?",
        Category="Security & Compliance",
        Sequence=1,
    )
    q_unsupported = RFPQuestion(
        RfpId=rfp.RfpId,
        QuestionText="Provide your submarine nuclear propulsion maintenance schedule in Antarctica.",
        Category="General",
        Sequence=2,
    )
    db_session.add_all([q_supported, q_unsupported])
    db_session.commit()
    db_session.refresh(q_supported)
    db_session.refresh(q_unsupported)

    # Index supporting knowledge document
    client.post(
        "/api/v1/documents/upload",
        files={"file": ("security_policy.txt", b"We maintain SOC 2 Type II and ISO 27001 certifications. All data uses AES-256 encryption at rest and TLS 1.3 in transit.", "text/plain")},
        data={"department": "Security", "rfp_id": str(rfp.RfpId), "tenant_id": "gov_tenant"},
    )

    mock_models = MagicMock()
    mock_models.generate_content.side_effect = [
        # 1st call: grounded draft synthesis
        SimpleNamespace(
            text=json.dumps({
                "draft_text": "We maintain SOC 2 Type II and ISO 27001 certifications with AES-256 encryption at rest and TLS 1.3 in transit [security_policy.txt, p. 1].",
                "evidence_status": "Fully Supported",
                "confidence_score": 0.94,
                "why_this_answer": "Directly grounded in security_policy.txt chunk #1.",
                "unsupported_claims": [],
                "missing_information": [],
            })
        ),
        # 2nd call: quality audit
        SimpleNamespace(
            text=json.dumps({
                "overall_score": 93.0,
                "relevance_score": 95.0,
                "completeness_score": 92.0,
                "clarity_score": 94.0,
                "evidence_coverage_score": 91.0,
                "alignment_score": 93.0,
                "unsupported_claims": [],
                "missing_keywords": [],
                "suggestions": [],
                "suggested_improved_text": "We maintain SOC 2 Type II and ISO 27001 certifications.",
            })
        ),
    ]
    mock_ai_client = SimpleNamespace(models=mock_models)
    app.dependency_overrides[get_ai_client] = lambda: mock_ai_client
    try:
        # 1. Supported question -> grounded generation + citations + MySQL persistence
        gen_res = client.post(
            f"/api/v1/questions/{q_supported.QuestionId}/generate-draft",
            json={"TopK": 3, "TenantId": "gov_tenant", "IncludeQualityAudit": True},
        )
        assert gen_res.status_code == 200
        body = gen_res.json()
        assert body["status"] == "Draft"
        assert body["is_ai_generated"] is True
        assert body["evidence_status"] == "Fully Supported"
        assert body["insufficient_evidence"] is False
        assert len(body["citations"]) >= 1
        assert len(body["retrieved_chunks"]) >= 1
        assert body["citations"][0]["document_name"] == "security_policy.txt"
        assert body["citations"][0]["page"] == 1
        assert body["citations"][0]["chunk_index"] == 1

        # Verify persisted in MySQL RFPResponse table
        saved = db_session.query(RFPResponse).filter_by(QuestionId=q_supported.QuestionId).first()
        assert saved is not None
        assert saved.EvidenceStatus == "Fully Supported"
        assert saved.ConfidenceScore == 0.94
        assert len(saved.SourceCitations) >= 1
        assert saved.QualityScore == 93.0
        assert saved.QualityAudit["overall_score"] == 93.0

        # Verify GET /questions/{id}/response exposes saved citations and quality metrics
        get_resp = client.get(f"/api/v1/questions/{q_supported.QuestionId}/response")
        assert get_resp.status_code == 200
        resp_json = get_resp.json()
        assert resp_json["EvidenceStatus"] == "Fully Supported"
        assert resp_json["QualityScore"] == 93.0
        assert len(resp_json["SourceCitations"]) >= 1

        # 2. Unsupported question -> insufficient-evidence gating WITHOUT calling Gemini LLM
        calls_before = mock_models.generate_content.call_count
        unsup_res = client.post(
            f"/api/v1/questions/{q_unsupported.QuestionId}/generate-draft",
            json={"TopK": 3, "TenantId": "gov_tenant"},
        )
        assert unsup_res.status_code == 200
        unsup_body = unsup_res.json()
        assert unsup_body["evidence_status"] == "Unsupported"
        assert unsup_body["insufficient_evidence"] is True
        assert unsup_body["sources"] == []
        assert unsup_body["retrieved_chunks"] == []
        assert "Insufficient evidence" in unsup_body["draft_text"]
        assert mock_models.generate_content.call_count == calls_before
    finally:
        app.dependency_overrides.pop(get_ai_client, None)


def test_duplicate_prevention_reindex_delete_and_mysql_chroma_sync(
    client: TestClient,
    db_session: Session,
):
    """Verify duplicate rejection, re-indexing, deletion, RFP cascade cleanup, and MySQL <-> Chroma sync."""
    content = b"Zero-trust network segmentation with mutual TLS (mTLS) across all microservices."

    # 1. Initial upload
    res1 = client.post(
        "/api/v1/documents/upload",
        files={"file": ("network_security.txt", content, "text/plain")},
        data={"department": "Security", "tenant_id": "acme"},
    )
    assert res1.status_code == 201
    doc_id = res1.json()["DocumentId"]

    # 2. Duplicate upload -> 409 Conflict
    res_dup = client.post(
        "/api/v1/documents/upload",
        files={"file": ("network_security_copy.txt", content, "text/plain")},
        data={"department": "Security", "tenant_id": "acme"},
    )
    assert res_dup.status_code == status.HTTP_409_CONFLICT
    assert res_dup.json()["details"]["existing_document_id"] == doc_id

    # 3. Re-index with replace_if_exists=True
    res_replace = client.post(
        "/api/v1/documents/upload",
        files={"file": ("network_security_v2.txt", content, "text/plain")},
        data={"department": "Security", "tenant_id": "acme", "replace_if_exists": "true"},
    )
    assert res_replace.status_code == 201
    assert res_replace.json()["DocumentId"] == doc_id
    assert res_replace.json()["FileName"] == "network_security_v2.txt"

    # 4. Explicit reindex endpoint
    res_reindex = client.post(f"/api/v1/documents/{doc_id}/reindex")
    assert res_reindex.status_code == 200
    assert res_reindex.json()["Status"] == "Indexed"

    # 5. Simulate drift: add an orphaned vector in ChromaDB and an unsynced MySQL doc + ResponseLibrary entry
    vector_store = vector_store_module.get_chroma_vector_store()
    vector_store.upsert_document_chunks([{
        "document_id": 99999,
        "chunk_index": 1,
        "content": "Orphan chunk that does not exist in MySQL.",
        "source_filename": "orphan.txt",
        "page_number": 1,
        "tenant_id": "acme",
        "rfp_id": None,
        "section": "General",
        "department": "Security",
        "content_hash": "deadbeef",
    }])

    unsynced_doc = DocumentKnowledge(
        TenantId="acme",
        FileName="legacy_mysql_only.txt",
        FileType="txt",
        Department="Compliance",
        Status="Indexed",
        TotalChunks=1,
        FileSizeBytes=100,
    )
    db_session.add(unsynced_doc)
    db_session.flush()
    db_session.add(DocumentChunk(
        DocumentId=unsynced_doc.DocumentId,
        TenantId="acme",
        ChunkIndex=1,
        Content="GDPR Article 28 Data Processing Addendum compliance controls.",
        PageNumber=1,
        SectionHeading="Privacy",
        TokenCount=8,
    ))
    db_session.add(ResponseLibrary(
        Question="Do you sign a GDPR DPA?",
        Answer="Yes, we execute a standard GDPR Article 28 DPA with all enterprise customers.",
        Category="Compliance",
        Technology="Privacy",
    ))
    db_session.commit()

    status_before = client.get("/api/v1/documents/rag-status").json()
    assert status_before["in_sync"] is False

    sync_res = client.post("/api/v1/documents/sync")
    assert sync_res.status_code == 200
    sync_body = sync_res.json()
    assert sync_body["documents_synced"] >= 1
    assert sync_body["orphans_removed"] >= 1
    assert sync_body["library_entries_synced"] >= 1

    status_after = client.get("/api/v1/documents/rag-status").json()
    assert status_after["in_sync"] is True
    assert vector_store.get_document_chunk_ids(99999) == []
    assert len(vector_store.get_document_chunk_ids(unsynced_doc.DocumentId)) == 1

    # 6. Delete document -> cleans both MySQL and ChromaDB + writes audit log
    del_res = client.delete(f"/api/v1/documents/{doc_id}")
    assert del_res.status_code == 200
    assert del_res.json()["chroma_chunks_deleted"] >= 1
    assert db_session.get(DocumentKnowledge, doc_id) is None
    assert vector_store.get_document_chunk_ids(doc_id) == []

    audit_actions = {a.Action for a in db_session.query(AuditLog).all()}
    assert "DOCUMENT_INDEXED" in audit_actions
    assert "DOCUMENT_REINDEXED" in audit_actions
    assert "VECTOR_STORE_SYNCED" in audit_actions
    assert "DOCUMENT_DELETED" in audit_actions


def test_rfp_ingest_stores_viewable_document_and_settings_update(client: TestClient, db_session: Session):
    """Verify ingested RFP questionnaires are stored for viewing/previewing and RFP settings update cleanly."""
    rfp = RFP(Title="Original RFP", CustomerName="Old Client", Status="Draft")
    db_session.add(rfp)
    db_session.commit()
    db_session.refresh(rfp)

    xlsx_bytes = _make_xlsx_bytes({
        "Questionnaire": [
            ["Question", "Category"],
            ["What is your SOC 2 compliance status?", "Security & Compliance"],
        ]
    })

    ingest_res = client.post(
        f"/api/v1/rfps/{rfp.RfpId}/ingest",
        files={"file": ("client_rfp.xlsx", xlsx_bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert ingest_res.status_code == status.HTTP_201_CREATED
    assert ingest_res.json()["questions_extracted"] == 1

    # Verify RFP source document is NOT stored in Company Knowledge Base (/documents)
    kb_docs_res = client.get("/api/v1/documents")
    assert kb_docs_res.status_code == 200
    assert all(d["FileName"] != "client_rfp.xlsx" for d in kb_docs_res.json())

    # Verify stored source document appears under /rfps/{id}/documents
    docs_res = client.get(f"/api/v1/rfps/{rfp.RfpId}/documents")
    assert docs_res.status_code == 200
    docs = docs_res.json()
    assert len(docs) == 1
    assert docs[0]["FileName"] == "client_rfp.xlsx"
    source_doc_id = docs[0]["SourceDocId"]

    # Verify /rfps/documents/{id}/file streams original bytes
    file_res = client.get(f"/api/v1/rfps/documents/{source_doc_id}/file")
    assert file_res.status_code == 200
    assert file_res.content == xlsx_bytes

    # Verify /rfps/documents/{id}/preview returns extracted sheet blocks
    prev_res = client.get(f"/api/v1/rfps/documents/{source_doc_id}/preview")
    assert prev_res.status_code == 200
    assert prev_res.json()["filename"] == "client_rfp.xlsx"
    assert len(prev_res.json()["blocks"]) >= 1
    assert "SOC 2 compliance status" in prev_res.json()["blocks"][0]["text"]

    # Verify RFP settings update (Title, CustomerName, DueDate, Status, Description, EstimatedValue)
    upd_res = client.put(
        f"/api/v1/rfps/{rfp.RfpId}",
        json={
            "Title": "Updated Enterprise RFP",
            "CustomerName": "New Client Corp",
            "DueDate": "2027-03-15T00:00:00",
            "EstimatedValue": 450000,
            "Status": "In Progress",
            "Description": "Updated scope",
        },
    )
    assert upd_res.status_code == 200
    assert upd_res.json()["Title"] == "Updated Enterprise RFP"
    assert upd_res.json()["CustomerName"] == "New Client Corp"
    assert upd_res.json()["EstimatedValue"] == 450000
    assert upd_res.json()["Status"] == "In Progress"


def test_estimated_project_value_and_readable_audit_logs(client: TestClient, db_session: Session):
    """Verify optional EstimatedValue on RFP create and human-readable AuditLog summaries with RFP context."""
    # 1. Create RFP with EstimatedValue
    res_with_val = client.post(
        "/api/v1/rfps",
        json={
            "Title": "Cloud Migration RFP",
            "CustomerName": "Acme Banking",
            "EstimatedValue": 750000,
            "Status": "Draft",
        },
    )
    assert res_with_val.status_code == status.HTTP_201_CREATED
    rfp_data = res_with_val.json()
    assert rfp_data["EstimatedValue"] == 750000
    rfp_id = rfp_data["RfpId"]

    # 2. Create RFP without EstimatedValue (optional)
    res_no_val = client.post(
        "/api/v1/rfps",
        json={"Title": "Minimal RFP", "CustomerName": "Beta Org"},
    )
    assert res_no_val.status_code == status.HTTP_201_CREATED
    assert res_no_val.json()["EstimatedValue"] is None

    # 3. Create question, save response, and approve it
    q_res = client.post(
        f"/api/v1/rfps/{rfp_id}/questions",
        json={"QuestionText": "How do you secure cloud workloads?"},
    )
    assert q_res.status_code == status.HTTP_201_CREATED
    q_id = q_res.json()["QuestionId"]

    resp_res = client.post(
        f"/api/v1/questions/{q_id}/response",
        json={"ResponseText": "Zero-trust network segmentation with AES-256 encryption."},
    )
    assert resp_res.status_code == status.HTTP_201_CREATED
    resp_id = resp_res.json()["ResponseId"]

    approve_res = client.patch(
        f"/api/v1/responses/{resp_id}/status",
        json={"Status": "Approved"},
    )
    assert approve_res.status_code == 200

    # 4. Fetch audit logs filtered by rfp_id and check readable summaries
    logs_res = client.get("/api/v1/audit-logs", params={"rfp_id": rfp_id})
    assert logs_res.status_code == 200
    logs = logs_res.json()
    actions = {l["Action"]: l for l in logs}
    assert "RFP_CREATED" in actions
    assert "RESPONSE_CREATED" in actions
    assert "RESPONSE_APPROVED" in actions
    assert actions["RFP_CREATED"]["rfp_id"] == rfp_id
    assert actions["RFP_CREATED"]["rfp_title"] == "Cloud Migration RFP"
    assert "Cloud Migration RFP" in actions["RFP_CREATED"]["summary"]
    assert "approved" in actions["RESPONSE_APPROVED"]["summary"].lower()
    assert "Cloud Migration RFP" in actions["RESPONSE_APPROVED"]["summary"]

