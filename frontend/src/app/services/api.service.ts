import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  RFP,
  RFPQuestion,
  RFPResponse,
  ResponseVersion,
  ResponseLibraryItem,
  LibrarySearchResult,
  AIGenerateResponse,
  AnalyticsData,
  EvidenceAnalysisResponse,
  AnswerQualityAudit,
  ComplianceAssessment,
  RiskRadarOverview,
  DocumentKnowledgeItem,
  RfpSourceDocument,
  DocumentSearchResponse,
  DocumentSyncResponse,
  RagStatusResponse,
  DocumentDeleteResponse,
  CopilotChatResponse,
  WorkflowRunStatus,
  AuditLogItem,
  NotificationItem,
} from '../models/rfp.model';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private http = inject(HttpClient);
  private apiHost =
    typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'localhost' : '127.0.0.1';
  private baseUrl = `http://${this.apiHost}:8000/api/v1`;

  // --- Health ---
  checkHealth(): Observable<any> {
    return this.http.get(`${this.baseUrl}/health`);
  }

  // --- RFPs ---
  getRFPs(skip = 0, limit = 100): Observable<RFP[]> {
    return this.http.get<RFP[]>(`${this.baseUrl}/rfps?skip=${skip}&limit=${limit}`);
  }

  getRFPById(rfpId: number): Observable<RFP & { questions: RFPQuestion[] }> {
    return this.http.get<RFP & { questions: RFPQuestion[] }>(`${this.baseUrl}/rfps/${rfpId}`);
  }

  createRFP(data: Partial<RFP>): Observable<RFP> {
    return this.http.post<RFP>(`${this.baseUrl}/rfps`, data);
  }

  updateRFP(rfpId: number, data: Partial<RFP>): Observable<RFP> {
    return this.http.put<RFP>(`${this.baseUrl}/rfps/${rfpId}`, data);
  }

  deleteRFP(rfpId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/rfps/${rfpId}`);
  }

  // --- Document Ingestion ---
  ingestDocument(rfpId: number, file: File): Observable<any> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post(`${this.baseUrl}/rfps/${rfpId}/ingest`, formData);
  }

  // --- Questions ---
  createQuestion(rfpId: number, question: Partial<RFPQuestion>): Observable<RFPQuestion> {
    return this.http.post<RFPQuestion>(`${this.baseUrl}/rfps/${rfpId}/questions`, question);
  }

  updateQuestion(questionId: number, question: Partial<RFPQuestion>): Observable<RFPQuestion> {
    return this.http.put<RFPQuestion>(`${this.baseUrl}/questions/${questionId}`, question);
  }

  deleteQuestion(questionId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/questions/${questionId}`);
  }

  assignQuestion(questionId: number, assignedTo: number | null): Observable<RFPQuestion> {
    return this.http.patch<RFPQuestion>(`${this.baseUrl}/questions/${questionId}/assign`, {
      AssignedTo: assignedTo,
    });
  }

  // --- AI Drafting ---
  generateAIDraft(
    questionId: number,
    contextNotes?: string,
    topK?: number,
    tenantId?: string
  ): Observable<AIGenerateResponse> {
    const payload: Record<string, any> = { ContextNotes: contextNotes || '' };
    if (topK) payload['TopK'] = topK;
    if (tenantId) payload['TenantId'] = tenantId;
    return this.http.post<AIGenerateResponse>(
      `${this.baseUrl}/questions/${questionId}/generate-draft`,
      payload
    );
  }

  // --- Responses & Workflow ---
  getResponseForQuestion(questionId: number): Observable<RFPResponse> {
    return this.http.get<RFPResponse>(`${this.baseUrl}/questions/${questionId}/response`);
  }

  saveManualResponse(questionId: number, text: string, userId?: number): Observable<RFPResponse> {
    return this.http.post<RFPResponse>(`${this.baseUrl}/questions/${questionId}/response`, {
      ResponseText: text,
      UpdatedBy: userId,
    });
  }

  updateResponseText(responseId: number, text: string, userId?: number): Observable<RFPResponse> {
    return this.http.put<RFPResponse>(`${this.baseUrl}/responses/${responseId}`, {
      ResponseText: text,
      UpdatedBy: userId,
    });
  }

  updateResponseStatus(
    responseId: number,
    status: 'Draft' | 'In Review' | 'Approved' | 'Rejected',
    reviewerId?: number
  ): Observable<RFPResponse> {
    return this.http.patch<RFPResponse>(`${this.baseUrl}/responses/${responseId}/status`, {
      Status: status,
      ReviewerId: reviewerId,
    });
  }

  getResponseVersions(responseId: number): Observable<ResponseVersion[]> {
    return this.http.get<ResponseVersion[]>(`${this.baseUrl}/responses/${responseId}/versions`);
  }

  promoteToLibrary(responseId: number, category?: string, technology?: string): Observable<ResponseLibraryItem> {
    return this.http.post<ResponseLibraryItem>(`${this.baseUrl}/responses/${responseId}/promote`, {
      Category: category,
      Technology: technology,
    });
  }

  // --- Response Library (RAG Knowledge Base) ---
  getLibraryEntries(category?: string): Observable<ResponseLibraryItem[]> {
    const url = category ? `${this.baseUrl}/library?category=${encodeURIComponent(category)}` : `${this.baseUrl}/library`;
    return this.http.get<ResponseLibraryItem[]>(url);
  }

  searchLibrary(query: string, category?: string): Observable<LibrarySearchResult[]> {
    let url = `${this.baseUrl}/library/search?q=${encodeURIComponent(query)}`;
    if (category) {
      url += `&category=${encodeURIComponent(category)}`;
    }
    return this.http.get<LibrarySearchResult[]>(url);
  }

  createLibraryEntry(entry: Partial<ResponseLibraryItem>): Observable<ResponseLibraryItem> {
    return this.http.post<ResponseLibraryItem>(`${this.baseUrl}/library`, entry);
  }

  updateLibraryEntry(libraryId: number, entry: Partial<ResponseLibraryItem>): Observable<ResponseLibraryItem> {
    return this.http.put<ResponseLibraryItem>(`${this.baseUrl}/library/${libraryId}`, entry);
  }

  deleteLibraryEntry(libraryId: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/library/${libraryId}`);
  }

  // --- Analytics & Export ---
  getAnalytics(rfpId?: number): Observable<AnalyticsData> {
    const url = rfpId ? `${this.baseUrl}/analytics?rfp_id=${rfpId}` : `${this.baseUrl}/analytics`;
    return this.http.get<AnalyticsData>(url);
  }

  getExportDocxUrl(rfpId: number): string {
    return `${this.baseUrl}/export/${rfpId}/docx`;
  }

  getExportXlsxUrl(rfpId: number): string {
    return `${this.baseUrl}/export/${rfpId}/xlsx`;
  }

  getExportPdfUrl(rfpId: number): string {
    return `${this.baseUrl}/export/${rfpId}/pdf`;
  }

  // =========================================================================
  // 2.0 ENTERPRISE INTELLIGENCE ENDPOINTS
  // =========================================================================

  getEvidenceAnalysis(questionId: number, topK?: number, tenantId?: string): Observable<EvidenceAnalysisResponse> {
    const params: string[] = [];
    if (topK) params.push(`top_k=${topK}`);
    if (tenantId) params.push(`tenant_id=${encodeURIComponent(tenantId)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get<EvidenceAnalysisResponse>(`${this.baseUrl}/questions/${questionId}/evidence${qs}`);
  }

  auditAnswerQuality(responseId: number): Observable<AnswerQualityAudit> {
    return this.http.post<AnswerQualityAudit>(`${this.baseUrl}/responses/${responseId}/audit-quality`, {});
  }

  getComplianceMatrix(rfpId: number): Observable<ComplianceAssessment[]> {
    return this.http.get<ComplianceAssessment[]>(`${this.baseUrl}/rfps/${rfpId}/compliance-matrix`);
  }

  updateComplianceItem(assessmentId: number, data: Partial<ComplianceAssessment>): Observable<ComplianceAssessment> {
    return this.http.put<ComplianceAssessment>(`${this.baseUrl}/compliance/${assessmentId}`, data);
  }

  getRiskRadar(rfpId: number): Observable<RiskRadarOverview> {
    return this.http.get<RiskRadarOverview>(`${this.baseUrl}/rfps/${rfpId}/risk-radar`);
  }

  getKnowledgeDocuments(rfpId?: number, tenantId?: string): Observable<DocumentKnowledgeItem[]> {
    const params: string[] = [];
    if (rfpId) params.push(`rfp_id=${rfpId}`);
    if (tenantId) params.push(`tenant_id=${encodeURIComponent(tenantId)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get<DocumentKnowledgeItem[]>(`${this.baseUrl}/documents${qs}`);
  }

  uploadKnowledgeDocument(
    file: File,
    rfpId?: number,
    department?: string,
    tenantId?: string,
    replaceIfExists = false
  ): Observable<DocumentKnowledgeItem> {
    const formData = new FormData();
    formData.append('file', file);
    if (rfpId) formData.append('rfp_id', rfpId.toString());
    if (department) formData.append('department', department);
    if (tenantId) formData.append('tenant_id', tenantId);
    if (replaceIfExists) formData.append('replace_if_exists', 'true');
    return this.http.post<DocumentKnowledgeItem>(`${this.baseUrl}/documents/upload`, formData);
  }

  deleteKnowledgeDocument(documentId: number, tenantId?: string): Observable<DocumentDeleteResponse> {
    const qs = tenantId ? `?tenant_id=${encodeURIComponent(tenantId)}` : '';
    return this.http.delete<DocumentDeleteResponse>(`${this.baseUrl}/documents/${documentId}${qs}`);
  }

  reindexKnowledgeDocument(documentId: number, file?: File): Observable<DocumentKnowledgeItem> {
    const formData = new FormData();
    if (file) {
      formData.append('file', file);
    }
    return this.http.post<DocumentKnowledgeItem>(`${this.baseUrl}/documents/${documentId}/reindex`, formData);
  }

  searchKnowledgeDocuments(params: {
    query: string;
    top_k?: number;
    tenant_id?: string;
    rfp_id?: number;
    document_id?: number;
    department?: string;
    include_global?: boolean;
  }): Observable<DocumentSearchResponse> {
    return this.http.post<DocumentSearchResponse>(`${this.baseUrl}/documents/search`, params);
  }

  syncVectorStore(tenantId?: string, rfpId?: number): Observable<DocumentSyncResponse> {
    const params: string[] = [];
    if (tenantId) params.push(`tenant_id=${encodeURIComponent(tenantId)}`);
    if (rfpId) params.push(`rfp_id=${rfpId}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.post<DocumentSyncResponse>(`${this.baseUrl}/documents/sync${qs}`, {});
  }

  getRagStatus(): Observable<RagStatusResponse> {
    return this.http.get<RagStatusResponse>(`${this.baseUrl}/documents/rag-status`);
  }

  getDocumentFileUrl(documentId: number, inline = true): string {
    return `${this.baseUrl}/documents/${documentId}/file?inline=${inline}`;
  }

  getDocumentPreview(documentId: number): Observable<{
    document_id: number;
    filename: string;
    file_type: string;
    file_size_bytes: number;
    uploaded_date: string;
    blocks: Array<{ page: number; heading: string; text: string }>;
  }> {
    return this.http.get<any>(`${this.baseUrl}/documents/${documentId}/preview`);
  }

  getRfpSourceDocuments(rfpId: number): Observable<RfpSourceDocument[]> {
    return this.http.get<RfpSourceDocument[]>(`${this.baseUrl}/rfps/${rfpId}/documents`);
  }

  getRfpSourceFileUrl(sourceDocId: number, inline = true): string {
    return `${this.baseUrl}/rfps/documents/${sourceDocId}/file?inline=${inline}`;
  }

  getRfpSourcePreview(sourceDocId: number): Observable<{
    source_doc_id: number;
    rfp_id: number;
    filename: string;
    file_type: string;
    file_size_bytes: number;
    uploaded_date: string;
    blocks: Array<{ page: number; heading: string; text: string }>;
  }> {
    return this.http.get<any>(`${this.baseUrl}/rfps/documents/${sourceDocId}/preview`);
  }

  chatCopilot(rfpId: number, message: string, history: Array<{ role: string; content: string }> = []): Observable<CopilotChatResponse> {
    return this.http.post<CopilotChatResponse>(`${this.baseUrl}/rfps/${rfpId}/copilot`, {
      message,
      conversation_history: history,
    });
  }

  startWorkflow(rfpId: number): Observable<WorkflowRunStatus> {
    return this.http.post<WorkflowRunStatus>(`${this.baseUrl}/rfps/${rfpId}/workflow/start`, {});
  }

  getWorkflowStatus(rfpId: number): Observable<WorkflowRunStatus> {
    return this.http.get<WorkflowRunStatus>(`${this.baseUrl}/rfps/${rfpId}/workflow`);
  }

  getAuditLogs(rfpId?: number): Observable<AuditLogItem[]> {
    const url = rfpId ? `${this.baseUrl}/audit-logs?rfp_id=${rfpId}` : `${this.baseUrl}/audit-logs`;
    return this.http.get<AuditLogItem[]>(url);
  }

  getNotifications(): Observable<NotificationItem[]> {
    return this.http.get<NotificationItem[]>(`${this.baseUrl}/notifications`);
  }
}
