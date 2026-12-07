export interface RFP {
  RfpId: number;
  Title: string;
  CustomerName: string;
  Description?: string;
  DueDate?: string;
  EstimatedValue?: number | null;
  Status: string;
  CreatedBy?: number;
  CreatedDate: string;
  UpdatedDate: string;
}

export interface ApplicationUser {
  user_id?: number;
  UserId?: number;
  display_name?: string;
  DisplayName?: string;
  email: string;
  Email?: string;
  role: 'Company Manager' | 'Proposal Staff' | 'Reviewer' | 'Admin' | string;
  Role?: string;
  company?: string;
  Company?: string;
  auth_provider?: string;
  avatar_url?: string;
  is_new_user?: boolean;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: ApplicationUser;
}

export interface RFPQuestion {
  QuestionId: number;
  RfpId: number;
  QuestionText: string;
  Category?: string;
  Sequence: number;
  Status: string;
  AssignedTo?: number;
  assigned_user?: ApplicationUser;
  CreatedDate: string;
  response?: RFPResponse;
  responses?: RFPResponse[];
}

export interface EvidenceSourceItem {
  source_type: 'document' | 'library' | string;
  document_id?: number;
  document_name: string;
  page: number;
  chunk_index?: number;
  section: string;
  tenant_id?: string;
  rfp_id?: number;
  excerpt: string;
  content?: string;
  confidence_score: number;
}

export interface EvidenceAnalysisResponse {
  question_id?: number;
  rfp_id?: number;
  evidence_status: 'Fully Supported' | 'Partially Supported' | 'Unsupported' | 'Requires Human Review' | string;
  insufficient_evidence?: boolean;
  confidence_score: number;
  sources: EvidenceSourceItem[];
  retrieved_chunks?: EvidenceSourceItem[];
  why_this_answer: string;
  unsupported_claims: string[];
  missing_information: string[];
  suggested_draft?: string;
}

export interface AnswerQualityAudit {
  relevance_score: number;
  completeness_score: number;
  clarity_score: number;
  evidence_coverage_score: number;
  requirement_alignment_score: number;
  overall_score: number;
  score_breakdown: Record<string, number>;
  improvement_suggestions: string[];
  missing_keywords: string[];
  unsupported_statements: string[];
  suggested_rewritten_answer?: string;
}

export interface RFPResponse {
  ResponseId: number;
  QuestionId: number;
  ResponseText: string;
  IsAIGenerated: boolean;
  Status: 'Draft' | 'In Review' | 'Approved' | 'Rejected' | string;
  UpdatedBy?: number;
  UpdatedDate: string;
  ApprovedBy?: number;
  ApprovedDate?: string;
  approver?: ApplicationUser;
  versions?: ResponseVersion[];
  // 2.0 Enterprise Intelligence fields
  EvidenceStatus?: string;
  ConfidenceScore?: number;
  SourceCitations?: any[];
  WhyThisAnswer?: string;
  UnsupportedClaims?: string[];
  MissingInformation?: string[];
  QualityScore?: number;
  QualityAudit?: AnswerQualityAudit;
}

export interface ResponseVersion {
  VersionId: number;
  ResponseId: number;
  ResponseText: string;
  VersionNumber: number;
  UpdatedBy?: number;
  UpdatedDate: string;
}

export interface ResponseLibraryItem {
  LibraryId: number;
  Question: string;
  Answer: string;
  Category?: string;
  Technology?: string;
  SourceRfpId?: number;
  CreatedDate: string;
}

export interface LibrarySearchResult {
  library_id: number;
  question: string;
  answer: string;
  category?: string;
  technology?: string;
  confidence_score: number;
}

export interface AIGenerateResponse {
  draft_text: string;
  confidence_score: number;
  evidence_status?: string;
  insufficient_evidence?: boolean;
  sources?: EvidenceSourceItem[];
  retrieved_chunks?: EvidenceSourceItem[];
  why_this_answer?: string;
  unsupported_claims?: string[];
  missing_information?: string[];
  citations?: any[];
  status: string;
  is_ai_generated: boolean;
  saved_response?: RFPResponse;
}

export interface AnalyticsData {
  rfp_id?: number;
  title?: string;
  customer_name?: string;
  total_questions?: number;
  answered_questions?: number;
  approved_questions?: number;
  completion_percentage?: number;
  status_distribution?: Record<string, number>;
  category_distribution?: Record<string, number>;
  due_date?: string;
  days_remaining?: number;
  is_overdue?: boolean;
  total_rfps?: number;
  total_responses?: number;
  total_approved_responses?: number;
  total_library_entries?: number;
  overall_approval_rate?: number;
}

// ---------------------------------------------------------------------------
// Enterprise 2.0 Feature Models
// ---------------------------------------------------------------------------

export interface ComplianceAssessment {
  AssessmentId: number;
  RfpId: number;
  QuestionId?: number;
  RequirementIdStr?: string;
  RequirementId?: string;
  RequirementDescription: string;
  Category: string;
  ComplianceStatus: 'Compliant' | 'Partially Compliant' | 'Non-Compliant' | 'Needs Review' | string;
  ConfidenceScore?: number;
  Confidence?: number;
  EvidenceSource?: string;
  AssignedTo?: string;
  AssignedTeamMember?: string;
  Reviewer?: string;
  Notes?: string;
  LastUpdated?: string;
  CreatedDate?: string;
  UpdatedDate?: string;
}

export interface RiskAssessment {
  RiskId: number;
  RfpId: number;
  Category: string;
  Severity: 'High' | 'Medium' | 'Low' | string;
  RiskDescription: string;
  SupportingRfpText?: string;
  SourcePage?: number;
  Explanation?: string;
  RecommendedAction?: string;
}

export interface RiskRadarOverview {
  rfp_id: number;
  overall_risk_score: number;
  overall_risk_level: string;
  high_risk_count: number;
  medium_risk_count: number;
  low_risk_count: number;
  risks_by_category: Record<string, number>;
  risks: RiskAssessment[];
  recommended_mitigations: string[];
}

export interface DocumentKnowledgeItem {
  DocumentId: number;
  RfpId?: number;
  TenantId?: string;
  FileName: string;
  FileType: string;
  Department?: string;
  Status: 'Uploaded' | 'Processing' | 'Indexed' | 'Failed' | string;
  TotalChunks: number;
  ChunkCount?: number;
  FileSizeBytes?: number;
  ContentHash?: string;
  ChromaCollection?: string;
  UploadedDate: string;
  LastIndexedDate?: string;
  ExpirationDate?: string;
  ExpiresDate?: string;
}

export interface RfpSourceDocument {
  SourceDocId: number;
  RfpId: number;
  FileName: string;
  FileType: string;
  FileSizeBytes: number;
  UploadedDate: string;
}

export interface DocumentSearchResponse {
  query: string;
  top_k: number;
  total_results: number;
  results: EvidenceSourceItem[];
}

export interface DocumentSyncResponse {
  documents_synced: number;
  chunks_upserted: number;
  orphans_removed: number;
  library_entries_synced: number;
  total_document_chunks: number;
  total_library_entries: number;
}

export interface RagStatusResponse {
  persist_directory: string;
  embedding_model: string;
  embedding_provider: string;
  documents_collection: string;
  document_chunks_count: number;
  library_collection: string;
  library_entries_count: number;
  mysql_indexed_documents: number;
  mysql_total_chunks: number;
  in_sync: boolean;
}

export interface DocumentDeleteResponse {
  document_id: number;
  filename: string;
  chroma_chunks_deleted: number;
  status: string;
}

export interface CopilotChatResponse {
  reply: string;
  sources: Array<{ document_name: string; excerpt: string; page?: number }>;
  suggested_followups: string[];
}

export interface WorkflowRunStatus {
  RunId: number;
  RfpId: number;
  CurrentStep: number;
  StepName: string;
  Status: 'Pending' | 'Processing' | 'Completed' | 'Failed' | 'Paused' | string;
  StepProgress: Record<string, any>;
  Logs?: string[];
  StartedAt?: string;
  CompletedAt?: string;
}

export interface AuditLogItem {
  LogId: number;
  RfpId?: number;
  rfp_id?: number;
  rfp_title?: string;
  summary?: string;
  UserId?: number;
  user_display_name?: string;
  Action: string;
  Resource?: string;
  ResourceId?: string;
  EntityType?: string;
  EntityId?: number;
  Details?: Record<string, any>;
  Timestamp: string;
}

export interface NotificationItem {
  NotificationId: number;
  UserId?: number;
  Title: string;
  Message: string;
  Type: 'info' | 'success' | 'warning' | 'risk' | string;
  IsRead: boolean;
  CreatedAt: string;
}
