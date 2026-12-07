import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import {
  RFP,
  RFPQuestion,
  RFPResponse,
  ResponseVersion,
  AnalyticsData,
  RfpSourceDocument,
  EvidenceAnalysisResponse,
  AnswerQualityAudit,
  ComplianceAssessment,
  RiskRadarOverview,
  WorkflowRunStatus,
} from '../../models/rfp.model';

@Component({
  selector: 'app-rfp-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="enterprise-workbench animate-fade-in" *ngIf="rfp">
      <!-- Breadcrumb & Top Bar (Centered Luxury Header) -->
      <div class="workbench-header">
        <div class="header-top-nav">
          <a routerLink="/" class="back-link">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            Back to Executive Cockpit
          </a>

          <!-- Export & Document Ingest Actions -->
          <div class="header-actions">
            <button class="btn-enterprise btn-enterprise-secondary" (click)="openViewRfpModal()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
              View RFP
            </button>

            <button class="btn-enterprise btn-enterprise-secondary" (click)="openSettingsModal()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
              Settings
            </button>

            <button class="btn-enterprise btn-enterprise-secondary" (click)="fileInput.click()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              Ingest Document
            </button>
            <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx" />

            <div class="export-split" *ngIf="allQuestionsApproved; else exportLockedBadge">
              <a [href]="api.getExportDocxUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-primary btn-sm" title="Export Updated Word Proposal">
                Export Word (.docx)
              </a>
              <a [href]="api.getExportPdfUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-primary btn-sm" title="Export Updated PDF Proposal">
                Export PDF
              </a>
              <a [href]="api.getExportXlsxUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-secondary btn-sm" title="Export Excel Matrix">
                Excel (.xlsx)
              </a>
            </div>
            <ng-template #exportLockedBadge>
              <span class="export-locked-pill" *ngIf="questions.length > 0">
                Approved {{ approvedQuestionsCount }} / {{ questions.length }} — Approve all to Export
              </span>
            </ng-template>

            <button class="btn-enterprise btn-enterprise-primary" (click)="toggleWorkflowModal()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              Autonomous Pipeline
            </button>
          </div>
        </div>

        <!-- Center Aligned Title, Badges, and Meta Information -->
        <div class="header-center-hero">
          <div class="title-cluster">
            <span class="rfp-id-pill">RFP-{{ rfp.RfpId }}</span>
            <h1 class="rfp-title">{{ rfp.Title }}</h1>
            <span class="badge-status" [ngClass]="getStatusBadge(rfp.Status)">{{ rfp.Status }}</span>
          </div>
          <div class="meta-row">
            <span>Customer: <b>{{ rfp.CustomerName }}</b></span>
            <span>•</span>
            <span>Target Deadline: <b>{{ rfp.DueDate ? (rfp.DueDate | date:'longDate') : 'Rolling / Open' }}</b></span>
            <ng-container *ngIf="rfp.EstimatedValue !== null && rfp.EstimatedValue !== undefined">
              <span>•</span>
              <span>Est. Project Value: <b>{{ '$' + (rfp.EstimatedValue | number:'1.0-0') }}</b></span>
            </ng-container>
          </div>
        </div>
      </div>

      <!-- Navigation Tabs: Questions | Compliance Matrix | Risk Radar | AI Copilot -->
      <div class="view-tabs">
        <button class="tab-btn" [class.active]="activeTab === 'workbench'" (click)="activeTab = 'workbench'">
          <span>Questionnaire Matrix</span>
          <span class="tab-count">{{ questions.length }}</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'compliance'" (click)="loadCompliance()">
          <span>Compliance Matrix</span>
          <span class="tab-count">{{ complianceItems.length }}</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'risks'" (click)="loadRisks()">
          <span>AI Risk Radar</span>
          <span class="tab-count">
            {{ riskRadar?.high_risk_count ?? 0 }} High
          </span>
        </button>
        <button class="tab-btn" [class.active]="activeTab === 'copilot'" (click)="activeTab = 'copilot'">
          <span>Context Copilot</span>
          <span class="tab-count ai-pill">AI</span>
        </button>
      </div>

      <!-- Review & Approval Progress Bar -->
      <div class="approval-progress-banner" *ngIf="questions.length > 0" [class.all-approved]="allQuestionsApproved">
        <div class="progress-text">
          <strong>{{ allQuestionsApproved ? 'All Questions Reviewed & Confirmed!' : 'Question Review Progress:' }}</strong>
          <span>{{ approvedQuestionsCount }} of {{ questions.length }} questions approved</span>
        </div>
        <div class="progress-actions" *ngIf="allQuestionsApproved">
          <a [href]="api.getExportDocxUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-primary btn-sm">
            Export Updated Proposal (.docx)
          </a>
          <a [href]="api.getExportPdfUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-secondary btn-sm">
            Export PDF
          </a>
        </div>
      </div>

      <!-- TAB 1: MAIN QUESTIONNAIRE WORKBENCH (TOP QUESTIONS BAR + EDITOR + EVIDENCE) -->
      <div class="workbench-stack" *ngIf="activeTab === 'workbench'">
        <!-- Top Bar: Filterable Horizontal Question Selector -->
        <div class="glass-panel top-questions-panel">
          <div class="top-questions-toolbar">
            <div class="top-q-title">
              <strong>RFP Questions</strong>
              <span class="q-count-badge">{{ filteredQuestions.length }} / {{ questions.length }}</span>
            </div>
            <div class="top-q-filters">
              <input type="text" class="input-enterprise top-search-input" [(ngModel)]="searchFilter" placeholder="Filter questions..." />
              <select class="input-enterprise top-category-select" [(ngModel)]="categoryFilter">
                <option value="">All Categories</option>
                <option *ngFor="let cat of uniqueCategories" [value]="cat">{{ cat }}</option>
              </select>
            </div>
          </div>

          <div class="questions-top-strip">
            <div
              *ngFor="let q of filteredQuestions"
              class="question-card top-q-card"
              [class.active-question]="selectedQuestion?.QuestionId === q.QuestionId"
              (click)="selectQuestion(q)"
            >
              <div class="q-top">
                <span class="q-seq">#{{ q.Sequence }}</span>
                <span class="q-cat">{{ q.Category || 'General' }}</span>
                <span class="q-approval-pill" [ngClass]="getQuestionStatusClass(q)">
                  {{ getQuestionApprovalLabel(q) }}
                </span>
              </div>
              <div class="q-text">{{ q.QuestionText }}</div>
            </div>

            <div *ngIf="filteredQuestions.length === 0" class="empty-questions">
              No questions found matching criteria.
            </div>
          </div>
        </div>

        <!-- Bottom 2-Column Workspace: Editable Response (Left/Main) + Evidence & Citations (Right) -->
        <div class="workbench-main-grid">
          <!-- Main Panel: Highlighted Question & Grounded Editable Response -->
          <div class="glass-panel editor-column" *ngIf="selectedQuestion">
          <div class="editor-header">
            <div class="selected-question-highlight">
              <div class="editor-eyebrow">
                <span class="seq-chip">QUESTION #{{ selectedQuestion.Sequence }}</span>
                <span>{{ selectedQuestion.Category || 'Standard Scope' }}</span>
                <span class="badge-status" [ngClass]="getStatusBadge(currentResponseStatus)">{{ currentResponseStatus }}</span>
              </div>
              <h2 class="editor-title">{{ selectedQuestion.QuestionText }}</h2>
            </div>
            <div class="editor-actions">
              <button class="btn-enterprise btn-enterprise-violet btn-sm" (click)="generateGroundedAIDraft()" [disabled]="isGenerating">
                {{ isGenerating ? 'Generating...' : 'Regenerate AI Answer' }}
              </button>
            </div>
          </div>

          <!-- Auto-generation status notice -->
          <div class="generating-banner" *ngIf="isGenerating">
            Generating grounded answer from ChromaDB knowledge base &amp; Gemini 2.5 Flash...
          </div>

          <!-- Editable Answer Textarea (Response written here only) -->
          <div class="editor-body">
            <label class="editor-label">Editable Question Response</label>
            <textarea
              class="input-enterprise response-textarea"
              rows="12"
              [(ngModel)]="currentResponseText"
              [disabled]="isGenerating"
              placeholder="Answer will be generated automatically when selecting a question. You can edit it freely here before approving..."
            ></textarea>
          </div>

          <!-- Response Status, Edit Save & Approval Actions -->
          <div class="editor-footer">
            <div class="status-selector">
              <span class="selector-label">Review Status:</span>
              <select class="input-enterprise select-status" [(ngModel)]="currentResponseStatus" (change)="updateStatus(currentResponseStatus)" [disabled]="!selectedResponse">
                <option value="Draft">Draft</option>
                <option value="In Review">In Review</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div class="footer-buttons">
              <button class="btn-enterprise btn-enterprise-secondary" (click)="auditCurrentAnswer()" *ngIf="selectedResponse" [disabled]="isAuditing || isGenerating">
                {{ isAuditing ? 'Auditing...' : 'Audit Quality' }}
              </button>
              <button class="btn-enterprise btn-enterprise-secondary" (click)="saveResponse()" [disabled]="isGenerating || !currentResponseText.trim()">
                Save Edits
              </button>
              <button class="btn-enterprise btn-enterprise-primary" (click)="approveCurrentResponse()" [disabled]="isGenerating || isApproving || !currentResponseText.trim()">
                {{ isApproving ? 'Approving...' : 'Approve & Confirm' }}
              </button>
              <button class="btn-enterprise btn-enterprise-secondary btn-sm" *ngIf="hasNextUnapproved()" (click)="goToNextUnapproved()">
                Next Unapproved →
              </button>
            </div>
          </div>
        </div>

        <!-- Right Column: AI Evidence Intelligence & Citations (No response text duplicated here) -->
        <div class="glass-panel evidence-column" *ngIf="selectedQuestion">
          <!-- Evidence Header -->
          <div class="evidence-header">
            <div class="evidence-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              <span>Evidence &amp; Citations</span>
            </div>
            <span class="badge-status" [ngClass]="getEvidenceBadgeClass(evidenceData?.evidence_status)">
              {{ evidenceData?.evidence_status || (isGenerating ? 'Retrieving...' : 'Pending') }}
            </span>
          </div>

          <div class="confidence-summary" *ngIf="evidenceData">
            <span>Grounding Confidence:</span>
            <strong>{{ ((evidenceData.confidence_score || 0) * 100) | number:'1.0-0' }}%</strong>
          </div>

          <!-- Quality Score Card (Section 7) -->
          <div class="quality-score-card" *ngIf="qualityAudit">
            <div class="qs-header">
              <span>AI Quality Score</span>
              <span class="qs-score">{{ qualityAudit.overall_score }} / 100</span>
            </div>
            <div class="qs-metrics">
              <div class="metric-pill">Relevance: {{ qualityAudit.relevance_score }}%</div>
              <div class="metric-pill">Completeness: {{ qualityAudit.completeness_score }}%</div>
              <div class="metric-pill">Clarity: {{ qualityAudit.clarity_score }}%</div>
              <div class="metric-pill">Evidence: {{ qualityAudit.evidence_coverage_score }}%</div>
            </div>

            <div class="improve-answer-row" *ngIf="qualityAudit.suggested_rewritten_answer">
              <button class="btn-enterprise btn-enterprise-violet btn-sm full-width" (click)="applyImprovedAnswer()">
                Apply Improved Version to Editor
              </button>
            </div>
          </div>

          <!-- Insufficient Evidence Alert -->
          <div class="unsupported-alert" *ngIf="evidenceData?.insufficient_evidence || evidenceData?.evidence_status === 'Unsupported'">
            <div class="alert-title">Insufficient Evidence in Knowledge Base</div>
            <div class="alert-items">
              No supporting chunks met the relevance threshold. Upload relevant documentation in the Knowledge Base or edit manually.
            </div>
          </div>

          <!-- Missing Information / Unsupported Claims Alerts -->
          <div class="unsupported-alert" *ngIf="(evidenceData?.missing_information?.length ?? 0) > 0">
            <div class="alert-title">Missing Information to Verify</div>
            <div class="alert-items" *ngFor="let item of evidenceData?.missing_information">
              • {{ item }}
            </div>
          </div>

          <div class="unsupported-alert" *ngIf="(evidenceData?.unsupported_claims?.length ?? 0) > 0">
            <div class="alert-title">Unsupported Claims Flagged</div>
            <div class="alert-items" *ngFor="let item of evidenceData?.unsupported_claims">
              • {{ item }}
            </div>
          </div>

          <!-- Verified Supporting Sources -->
          <div class="sources-container">
            <div class="sources-title">Verified Supporting Excerpts ({{ evidenceData?.sources?.length ?? 0 }})</div>
            <div class="source-card" *ngFor="let s of evidenceData?.sources">
              <div class="source-top">
                <span class="source-name">{{ s.document_name }}</span>
                <span class="source-conf">{{ (s.confidence_score * 100) | number:'1.0-0' }}% Match</span>
              </div>
              <div class="source-loc">Section: {{ s.section }} | Page: {{ s.page }} | Chunk: #{{ s.chunk_index ?? 1 }}</div>
              <div class="source-excerpt">"{{ s.excerpt }}"</div>
            </div>

            <div *ngIf="!evidenceData || evidenceData.sources.length === 0" class="empty-sources">
              No supporting excerpts retrieved for this requirement.
            </div>
          </div>
        </div>
        </div>
      </div>

      <!-- TAB 2: AUTOMATIC COMPLIANCE MATRIX (Section 6) -->
      <div class="compliance-view animate-fade-in" *ngIf="activeTab === 'compliance'">
        <div class="glass-panel matrix-panel">
          <div class="matrix-header">
            <div>
              <h2 class="panel-title">Automatic Compliance Matrix</h2>
              <span class="panel-subtitle">Extracted clauses classified by compliance status and grounded citations</span>
            </div>
            <button class="btn-enterprise btn-enterprise-primary btn-sm" (click)="loadCompliance()">
              Refresh Compliance
            </button>
          </div>

          <div class="matrix-table-scroll">
            <table class="enterprise-table matrix-enterprise-table">
              <colgroup>
                <col style="width: 96px;" />
                <col style="width: 28%;" />
                <col style="width: 14%;" />
                <col style="width: 150px;" />
                <col style="width: 88px;" />
                <col style="width: 18%;" />
                <col style="width: 180px;" />
              </colgroup>
              <thead>
                <tr>
                  <th>Req ID</th>
                  <th>Requirement Description</th>
                  <th>Category</th>
                  <th>Compliance Status</th>
                  <th>Confidence</th>
                  <th>Evidence Source</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let item of complianceItems">
                  <td><span class="req-id-badge">{{ item.RequirementId || item.RequirementIdStr || ('REQ-' + item.AssessmentId) }}</span></td>
                  <td><div class="req-desc">{{ item.RequirementDescription }}</div></td>
                  <td><span class="cat-pill">{{ item.Category || 'General' }}</span></td>
                  <td>
                    <select class="input-enterprise select-status-table" [(ngModel)]="item.ComplianceStatus" (change)="saveComplianceStatus(item)">
                      <option value="Compliant">Compliant</option>
                      <option value="Partially Compliant">Partially Compliant</option>
                      <option value="Non-Compliant">Non-Compliant</option>
                      <option value="Needs Review">Needs Review</option>
                    </select>
                  </td>
                  <td><span class="confidence-cell">{{ ((item.Confidence ?? item.ConfidenceScore ?? 0) * 100) | number:'1.0-0' }}%</span></td>
                  <td><span class="evidence-source-txt">{{ item.EvidenceSource || 'Enterprise Knowledge Base' }}</span></td>
                  <td><input type="text" class="input-enterprise input-notes" [(ngModel)]="item.Notes" (blur)="saveComplianceStatus(item)" placeholder="Add SME notes..." /></td>
                </tr>

                <tr *ngIf="complianceItems.length === 0">
                  <td colspan="7" class="empty-state">
                    No compliance matrix items generated yet. Run the Autonomous Pipeline to extract.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- TAB 3: AI-POWERED RFP RISK RADAR (Section 5) -->
      <div class="risk-view animate-fade-in" *ngIf="activeTab === 'risks'">
        <!-- Risk Overview Banner -->
        <div class="risk-banner-grid">
          <div class="glass-panel risk-stat-card">
            <span class="stat-label">Overall Risk Score</span>
            <div class="stat-value">{{ riskRadar?.overall_risk_score ?? 15 }} / 100</div>
            <span class="stat-sub">Severity Level: <b>{{ riskRadar?.overall_risk_level ?? 'Low' }}</b></span>
          </div>

          <div class="glass-panel risk-stat-card">
            <span class="stat-label">High Severity Liabilities</span>
            <div class="stat-value">{{ riskRadar?.high_risk_count ?? 0 }}</div>
            <span class="stat-sub">Requires Executive Review</span>
          </div>

          <div class="glass-panel risk-stat-card">
            <span class="stat-label">Medium Operational Concerns</span>
            <div class="stat-value">{{ riskRadar?.medium_risk_count ?? 0 }}</div>
            <span class="stat-sub">SLA / Feasibility items</span>
          </div>
        </div>

        <!-- Risks Table -->
        <div class="glass-panel risks-panel">
          <h3 class="panel-title">Identified Contractual, SLA & Technical Liabilities</h3>
          <div class="risks-list">
            <div class="risk-item-card" *ngFor="let r of riskRadar?.risks">
              <div class="risk-top">
                <span class="risk-cat-tag">{{ r.Category }}</span>
                <span class="badge-status" [ngClass]="getRiskSeverityClass(r.Severity)">{{ r.Severity }} Risk</span>
              </div>
              <div class="risk-desc">{{ r.RiskDescription }}</div>
              <div class="risk-quote" *ngIf="r.SupportingRfpText">"{{ r.SupportingRfpText }}"</div>
              <div class="risk-action">
                <b>Recommended Mitigation:</b> {{ r.RecommendedAction }}
              </div>
            </div>

            <div *ngIf="!riskRadar || riskRadar.risks.length === 0" class="empty-state">
              No elevated contractual risks identified for this proposal scope.
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 4: CONTEXT-AWARE AI PROPOSAL COPILOT (Section 9) -->
      <div class="copilot-view animate-fade-in" *ngIf="activeTab === 'copilot'">
        <div class="glass-panel copilot-card">
          <div class="copilot-header">
            <div>
              <h2 class="panel-title">AI Proposal Copilot</h2>
              <span class="panel-subtitle">Grounded in {{ questions.length }} questions, current responses, and uploaded documents</span>
            </div>
            <div class="ai-pill">Active RFP Context</div>
          </div>

          <!-- Chat History -->
          <div class="chat-thread">
            <div class="chat-msg assistant">
              <div class="msg-bubble">
                Hello! I am your AI Proposal Copilot. I have analyzed <b>{{ rfp.Title }}</b>. You can ask me to summarize unanswered requirements, check compliance evidence, or identify top liabilities.
              </div>
            </div>

            <div *ngFor="let m of copilotMessages" class="chat-msg" [ngClass]="m.role">
              <div class="msg-bubble">
                {{ m.content }}
              </div>
            </div>
          </div>

          <!-- Suggested Quick Prompts -->
          <div class="suggested-prompts">
            <button class="prompt-chip" (click)="sendQuickPrompt('Which requirements are still unanswered?')">
              Which requirements are still unanswered?
            </button>
            <button class="prompt-chip" (click)="sendQuickPrompt('Identify the five biggest risks in this RFP')">
              Identify the five biggest risks
            </button>
            <button class="prompt-chip" (click)="sendQuickPrompt('What documents support our compliance claims?')">
              What documents support our compliance claims?
            </button>
          </div>

          <!-- Copilot Input Box -->
          <div class="chat-input-bar">
            <input
              type="text"
              class="input-enterprise chat-input"
              [(ngModel)]="copilotInput"
              (keyup.enter)="sendCopilotMessage()"
              placeholder="Ask anything about this RFP scope..."
            />
            <button class="btn-enterprise btn-enterprise-primary" (click)="sendCopilotMessage()" [disabled]="!copilotInput">
              Ask Copilot
            </button>
          </div>
        </div>
      </div>

      <!-- AUTONOMOUS PIPELINE MODAL (Section 10) -->
      <div class="modal-backdrop" *ngIf="showWorkflowModal" (click)="toggleWorkflowModal()">
        <div class="glass-panel modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3 class="modal-title">Autonomous 11-Step Proposal Workflow</h3>
            <button class="modal-close" (click)="toggleWorkflowModal()">✕</button>
          </div>

          <p class="modal-desc">
            Executes autonomous extraction, compliance mapping, risk detection, RAG retrieval, and AI answer auditing.
          </p>

          <div class="workflow-stepper">
            <div class="step-row" *ngFor="let s of workflowSteps">
              <div class="step-num" [class.step-done]="workflowStatus?.CurrentStep! >= s.num">
                {{ s.num }}
              </div>
              <div class="step-info">
                <div class="step-name">{{ s.name }}</div>
                <div class="step-desc">{{ s.desc }}</div>
              </div>
            </div>
          </div>

          <div class="modal-actions">
            <button class="btn-enterprise btn-enterprise-secondary" (click)="toggleWorkflowModal()">Close</button>
            <button class="btn-enterprise btn-enterprise-primary" (click)="triggerWorkflow()" [disabled]="isWorkflowRunning">
              {{ isWorkflowRunning ? 'Executing Steps...' : 'Run Autonomous Workflow' }}
            </button>
          </div>
        </div>
      </div>

      <!-- VIEW UPLOADED RFP DOCUMENT MODAL -->
      <div class="modal-backdrop" *ngIf="showViewRfpModal" (click)="showViewRfpModal = false">
        <div class="light-modal-card view-rfp-modal" (click)="$event.stopPropagation()">
          <div class="light-modal-header">
            <div class="modal-header-text">
              <div class="modal-eyebrow">RFP-{{ rfp.RfpId }} • SOURCE DOCUMENTS</div>
              <h3 class="light-modal-title">Uploaded RFP Documents — {{ rfp.Title }}</h3>
              <p class="light-modal-subtitle">Inspect original uploaded PDFs or extracted page content without leaving the workbench.</p>
            </div>
            <button class="light-modal-close" (click)="showViewRfpModal = false" title="Close modal">✕</button>
          </div>

          <div *ngIf="isLoadingDocs" class="preview-loading">Loading uploaded RFP documents...</div>

          <div class="rfp-docs-layout" *ngIf="!isLoadingDocs && rfpDocuments.length > 0; else noRfpDocsTpl">
            <div class="rfp-docs-sidebar">
              <div class="sidebar-list-label">FILES ({{ rfpDocuments.length }})</div>
              <div
                *ngFor="let doc of rfpDocuments"
                class="rfp-doc-item"
                [class.active]="selectedPreviewDoc?.SourceDocId === doc.SourceDocId"
                (click)="selectPreviewDocument(doc)"
              >
                <div class="rfp-doc-name">{{ doc.FileName }}</div>
                <div class="rfp-doc-meta">
                  <span class="type-pill">{{ (doc.FileType || 'FILE').toUpperCase() }}</span>
                  <span>{{ doc.UploadedDate | date:'mediumDate' }}</span>
                </div>
              </div>
            </div>

            <div class="rfp-doc-viewer" *ngIf="selectedPreviewDoc">
              <div class="viewer-toolbar">
                <div class="viewer-file-info">
                  <strong class="viewer-filename">{{ selectedPreviewDoc.FileName }}</strong>
                  <span class="viewer-meta">
                    {{ (selectedPreviewDoc.FileType || 'FILE').toUpperCase() }}
                    <ng-container *ngIf="previewBlocks.length > 0"> • {{ previewBlocks.length }} section(s)</ng-container>
                  </span>
                </div>
                <div class="viewer-actions">
                  <button
                    *ngIf="(selectedPreviewDoc.FileType || '').toLowerCase() === 'pdf'"
                    class="btn-enterprise btn-enterprise-secondary btn-sm"
                    (click)="pdfPreviewMode = pdfPreviewMode === 'embed' ? 'text' : 'embed'"
                  >
                    {{ pdfPreviewMode === 'embed' ? 'Show Extracted Text' : 'Show PDF Viewer' }}
                  </button>
                  <a
                    [href]="api.getRfpSourceFileUrl(selectedPreviewDoc.SourceDocId, true)"
                    target="_blank"
                    class="btn-enterprise btn-enterprise-secondary btn-sm"
                  >
                    Open in New Tab
                  </a>
                  <a
                    [href]="api.getRfpSourceFileUrl(selectedPreviewDoc.SourceDocId, false)"
                    target="_blank"
                    class="btn-enterprise btn-enterprise-primary btn-sm"
                  >
                    Download
                  </a>
                </div>
              </div>

              <div *ngIf="isLoadingPreview" class="preview-loading">Loading document preview...</div>

              <!-- Embedded PDF Viewer -->
              <iframe
                *ngIf="!isLoadingPreview && (selectedPreviewDoc.FileType || '').toLowerCase() === 'pdf' && pdfPreviewMode === 'embed' && selectedPdfSafeUrl"
                [src]="selectedPdfSafeUrl"
                class="pdf-iframe"
              ></iframe>

              <!-- Extracted Page/Section Text Viewer (DOCX, XLSX, TXT, or PDF Text mode) -->
              <div
                class="extracted-blocks-viewer"
                *ngIf="!isLoadingPreview && ((selectedPreviewDoc.FileType || '').toLowerCase() !== 'pdf' || pdfPreviewMode === 'text')"
              >
                <div class="extracted-block" *ngFor="let b of previewBlocks">
                  <div class="block-heading">{{ b.heading }} (Page {{ b.page }})</div>
                  <pre class="block-text">{{ b.text }}</pre>
                </div>
                <div *ngIf="previewBlocks.length === 0" class="empty-preview">
                  No preview text available. Click "Download" or "Open in New Tab" to view the file.
                </div>
              </div>
            </div>
          </div>

          <ng-template #noRfpDocsTpl>
            <div class="empty-docs-box" *ngIf="!isLoadingDocs">
              <p>No RFP source documents have been stored for this RFP yet.</p>
              <button class="btn-enterprise btn-enterprise-primary" (click)="fileInput.click(); showViewRfpModal = false">
                Upload &amp; Ingest RFP Document
              </button>
            </div>
          </ng-template>
        </div>
      </div>

      <!-- RFP SETTINGS MODAL (Edit RFP Name, Client, Deadline, Status, Description) -->
      <div class="modal-backdrop" *ngIf="showSettingsModal" (click)="showSettingsModal = false">
        <div class="light-modal-card settings-modal" (click)="$event.stopPropagation()">
          <div class="light-modal-header">
            <div class="modal-header-text">
              <div class="modal-eyebrow">PROJECT CONFIGURATION</div>
              <h3 class="light-modal-title">RFP Settings — RFP-{{ rfp.RfpId }}</h3>
              <p class="light-modal-subtitle">Update proposal title, client organization, target deadline, and status.</p>
            </div>
            <button class="light-modal-close" (click)="showSettingsModal = false" title="Close modal">✕</button>
          </div>

          <div class="settings-form">
            <div class="form-field">
              <label>RFP Name / Title <span class="req-star">*</span></label>
              <input type="text" class="input-enterprise" [(ngModel)]="settingsForm.Title" placeholder="Enter RFP title..." />
            </div>

            <div class="form-field">
              <label>Client / Customer Name <span class="req-star">*</span></label>
              <input type="text" class="input-enterprise" [(ngModel)]="settingsForm.CustomerName" placeholder="Enter client organization..." />
            </div>

            <div class="form-row-2">
              <div class="form-field">
                <label>Target Deadline</label>
                <input type="date" class="input-enterprise" [(ngModel)]="settingsForm.DueDate" />
              </div>

              <div class="form-field">
                <label>Est. Project Value (USD, Optional)</label>
                <input type="number" min="0" step="1000" class="input-enterprise" [(ngModel)]="settingsForm.EstimatedValue" placeholder="e.g. 250000" />
              </div>
            </div>

            <div class="form-field">
              <label>RFP Status</label>
              <select class="input-enterprise" [(ngModel)]="settingsForm.Status">
                <option value="Draft">Draft</option>
                <option value="In Progress">In Progress</option>
                <option value="In Review">In Review</option>
                <option value="Completed">Completed</option>
                <option value="Archived">Archived</option>
              </select>
            </div>

            <div class="form-field">
              <label>Scope &amp; Description</label>
              <textarea class="input-enterprise settings-textarea" rows="4" [(ngModel)]="settingsForm.Description" placeholder="Executive summary or RFP scope notes..."></textarea>
            </div>

            <div class="settings-error" *ngIf="settingsError">{{ settingsError }}</div>
          </div>

          <div class="settings-modal-actions">
            <button
              class="btn-enterprise btn-enterprise-danger"
              (click)="deleteCurrentRfp()"
              [disabled]="isDeletingRfp || isSavingSettings"
            >
              {{ isDeletingRfp ? 'Deleting...' : 'Delete RFP' }}
            </button>
            <div class="settings-right-actions">
              <button class="btn-enterprise btn-enterprise-secondary" (click)="showSettingsModal = false" [disabled]="isDeletingRfp">Cancel</button>
              <button class="btn-enterprise btn-enterprise-primary" (click)="saveRfpSettings()" [disabled]="isSavingSettings || isDeletingRfp">
                {{ isSavingSettings ? 'Saving...' : 'Save Settings' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .enterprise-workbench {
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 1680px;
      margin: 0 auto;
    }

    /* Header */
    .workbench-header {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding-bottom: 8px;
    }

    .header-top-nav {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }

    .header-center-hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 8px;
      padding: 10px 0;
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--text-dim);
      font-size: 0.775rem;
      text-decoration: none;
      transition: color var(--transition-fast);
    }
    .back-link:hover { color: #0f172a; }

    .title-cluster {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 12px;
    }

    .rfp-title {
      font-size: 1.6rem;
      font-weight: 700;
      color: #0f172a;
      text-align: center;
    }

    .rfp-id-pill {
      font-size: 0.725rem;
      padding: 3px 10px;
      border-radius: var(--radius-full);
      background: #eff6ff;
      color: #2563eb;
      font-family: var(--font-mono);
      border: 1px solid #bfdbfe;
      font-weight: 700;
    }

    .meta-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-size: 0.825rem;
      color: #64748b;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .export-split {
      display: flex;
      align-items: center;
      gap: 6px;
      background: #ffffff;
      padding: 4px;
      border-radius: var(--radius-md);
      border: 1px solid #bfdbfe;
    }

    .export-locked-pill {
      font-size: 0.75rem;
      font-weight: 600;
      padding: 6px 12px;
      border-radius: var(--radius-md);
      background: #f8fafc;
      color: #475569;
      border: 1px solid #e2e8f0;
    }

    .approval-progress-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 18px;
      border-radius: var(--radius-md);
      background: #ffffff;
      border: 1px solid #e2e8f0;
      color: #334155;
      font-size: 0.85rem;
    }

    .approval-progress-banner.all-approved {
      background: #ecfdf5;
      border-color: #a7f3d0;
      color: #065f46;
    }

    .progress-text {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .progress-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Tabs */
    .view-tabs {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 12px;
    }

    .tab-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      background: transparent;
      border: none;
      color: #64748b;
      font-size: 0.85rem;
      font-weight: 600;
      padding: 8px 14px;
      border-radius: var(--radius-md);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .tab-btn:hover {
      color: #0f172a;
      background: #f1f5f9;
    }

    .tab-btn.active {
      color: #ffffff;
      background: #2563eb;
      box-shadow: 0 2px 10px rgba(37, 99, 235, 0.25);
    }

    .tab-count {
      font-size: 0.7rem;
      padding: 1px 6px;
      border-radius: var(--radius-full);
      background: rgba(0, 0, 0, 0.15);
      color: #ffffff;
    }

    .ai-pill {
      font-size: 0.65rem;
      padding: 1px 6px;
      border-radius: var(--radius-full);
      background: #ffffff;
      color: #2563eb;
      font-weight: 800;
    }

    /* Workbench Top Questions Stack + 2-Column Workspace */
    .workbench-stack {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .top-questions-panel {
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .top-questions-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
    }

    .top-q-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.9rem;
      color: #0f172a;
    }

    .q-count-badge {
      font-size: 0.725rem;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: #eff6ff;
      color: #2563eb;
      border: 1px solid #bfdbfe;
    }

    .top-q-filters {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .top-search-input {
      width: 240px;
      padding: 6px 12px;
      font-size: 0.8rem;
    }

    .top-category-select {
      width: 210px;
      padding: 6px 10px;
      font-size: 0.8rem;
    }

    .questions-top-strip {
      display: flex;
      gap: 10px;
      overflow-x: auto;
      padding-bottom: 6px;
    }

    .top-q-card {
      min-width: 255px;
      max-width: 290px;
      flex: 0 0 auto;
      text-align: left;
    }

    .workbench-main-grid {
      display: grid;
      grid-template-columns: 1fr 390px;
      gap: 18px;
      min-height: 540px;
    }

    .question-card {
      padding: 12px;
      border-radius: var(--radius-md);
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-top: 3px solid transparent;
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .question-card:hover {
      background: #f1f5f9;
      border-color: #cbd5e1;
    }

    .question-card.active-question {
      background: #eff6ff;
      border-color: #93c5fd;
      border-top: 4px solid #2563eb;
      box-shadow: 0 2px 8px rgba(37, 99, 235, 0.12);
    }

    .q-top {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
    }

    .q-seq {
      font-size: 0.72rem;
      font-weight: 800;
      color: #2563eb;
      background: #dbeafe;
      padding: 1px 6px;
      border-radius: 4px;
    }

    .q-cat {
      font-size: 0.675rem;
      color: #64748b;
      font-weight: 600;
      flex: 1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .q-approval-pill {
      font-size: 0.65rem;
      font-weight: 700;
      padding: 2px 7px;
      border-radius: 999px;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }

    .pill-approved { background: #dcfce7; color: #15803d; }
    .pill-review { background: #dbeafe; color: #1d4ed8; }
    .pill-draft { background: #fef3c7; color: #b45309; }
    .pill-rejected { background: #fee2e2; color: #b91c1c; }
    .pill-pending { background: #e2e8f0; color: #475569; }

    .q-text {
      font-size: 0.8rem;
      color: #0f172a;
      font-weight: 500;
      line-height: 1.4;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    /* Editor Column */
    .editor-column {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      overflow: hidden;
    }

    .editor-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 14px;
    }

    .selected-question-highlight {
      flex: 1;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      border-left: 4px solid #2563eb;
      border-radius: var(--radius-md);
      padding: 12px 14px;
    }

    .editor-eyebrow {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      font-size: 0.725rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #475569;
      margin-bottom: 6px;
    }

    .seq-chip {
      background: #2563eb;
      color: #ffffff;
      padding: 2px 8px;
      border-radius: 999px;
      font-size: 0.7rem;
    }

    .editor-title {
      font-size: 1.02rem;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.45;
      margin: 0;
    }

    .generating-banner {
      padding: 10px 14px;
      border-radius: var(--radius-md);
      background: #eef2ff;
      border: 1px solid #c7d2fe;
      color: #3730a3;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .editor-body {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-height: 0;
    }

    .editor-label {
      font-size: 0.75rem;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .response-textarea {
      width: 100%;
      flex: 1;
      min-height: 220px;
      font-size: 0.9rem;
      line-height: 1.6;
      resize: none;
      padding: 16px;
      color: #0f172a;
      background: #ffffff;
    }

    .editor-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding-top: 10px;
      border-top: 1px solid var(--glass-border);
    }

    .status-selector {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .selector-label {
      font-size: 0.8rem;
      color: var(--text-muted);
    }

    .select-status {
      width: 130px;
      padding: 6px 10px;
      font-size: 0.8rem;
    }

    .footer-buttons {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    /* Evidence Column */
    .evidence-column {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      overflow-y: auto;
    }

    .evidence-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--glass-border);
    }

    .evidence-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.9rem;
      font-weight: 700;
      color: #0f172a;
    }

    .confidence-summary {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      border-radius: var(--radius-md);
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      font-size: 0.8rem;
      color: #334155;
    }

    .quality-score-card {
      padding: 12px;
      border-radius: var(--radius-md);
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .qs-header {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      font-weight: 700;
      color: #0f172a;
    }

    .qs-score {
      font-size: 0.95rem;
      font-weight: 700;
      color: #2563eb;
    }

    .qs-metrics {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .metric-pill {
      font-size: 0.675rem;
      padding: 2px 6px;
      border-radius: var(--radius-sm);
      background: #e2e8f0;
      color: #334155;
      font-weight: 600;
    }

    .unsupported-alert {
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: #fffbeb;
      border: 1px solid #fde68a;
      font-size: 0.75rem;
      color: #78350f;
      line-height: 1.4;
    }

    .alert-title {
      font-weight: 700;
      margin-bottom: 4px;
      color: #92400e;
    }

    .sources-container {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .sources-title {
      font-size: 0.775rem;
      font-weight: 700;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .source-card {
      padding: 10px;
      border-radius: var(--radius-md);
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .source-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }

    .source-name {
      font-size: 0.75rem;
      font-weight: 700;
      color: #0f172a;
    }

    .source-conf {
      font-size: 0.675rem;
      color: #059669;
      font-weight: 700;
    }

    .source-loc {
      font-size: 0.675rem;
      color: #64748b;
    }

    .source-excerpt {
      font-size: 0.725rem;
      color: #334155;
      font-style: italic;
      line-height: 1.4;
    }

    .empty-sources {
      font-size: 0.775rem;
      color: #64748b;
      padding: 8px 0;
    }

    /* Compliance Table */
    .matrix-panel {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
      overflow: hidden;
    }

    .matrix-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .matrix-table-scroll {
      width: 100%;
      overflow-x: auto;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      background: #ffffff;
    }

    .matrix-enterprise-table {
      width: 100%;
      min-width: 980px;
      table-layout: fixed;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.825rem;
    }

    .matrix-enterprise-table th {
      background: #f8fafc;
      padding: 12px 14px;
      font-size: 0.725rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #475569;
      border-bottom: 1px solid #e2e8f0;
      border-right: 1px solid #f1f5f9;
      vertical-align: middle;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .matrix-enterprise-table th:last-child,
    .matrix-enterprise-table td:last-child {
      border-right: none;
    }

    .matrix-enterprise-table td {
      padding: 12px 14px;
      border-bottom: 1px solid #f1f5f9;
      border-right: 1px solid #f1f5f9;
      vertical-align: top;
      color: #0f172a;
      min-width: 0;
      overflow-wrap: anywhere;
      word-break: break-word;
      box-sizing: border-box;
    }

    .matrix-enterprise-table tbody tr:last-child td {
      border-bottom: none;
    }

    .matrix-enterprise-table tbody tr:hover td {
      background: #f8fafc;
    }

    .req-id-badge {
      display: inline-block;
      max-width: 100%;
      font-family: var(--font-mono);
      font-size: 0.725rem;
      font-weight: 700;
      color: #1d4ed8;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      padding: 3px 8px;
      border-radius: 6px;
      overflow-wrap: anywhere;
    }

    .req-desc {
      width: 100%;
      max-width: 100%;
      color: #0f172a;
      font-size: 0.825rem;
      line-height: 1.45;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .cat-pill {
      display: inline-block;
      max-width: 100%;
      font-size: 0.72rem;
      font-weight: 600;
      line-height: 1.35;
      padding: 4px 10px;
      border-radius: 10px;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      color: #334155;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .confidence-cell {
      display: inline-block;
      font-weight: 700;
      color: #0f172a;
      font-size: 0.825rem;
    }

    .evidence-source-txt {
      display: block;
      width: 100%;
      font-size: 0.775rem;
      line-height: 1.4;
      color: #475569;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .select-status-table {
      font-size: 0.775rem;
      padding: 6px 8px;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
    }

    .input-notes {
      font-size: 0.775rem;
      padding: 6px 8px;
      width: 100%;
      max-width: 100%;
      box-sizing: border-box;
    }

    /* Risk View */
    .risk-banner-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-bottom: 20px;
    }

    .risk-stat-card {
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .stat-label {
      font-size: 0.75rem;
      color: var(--text-muted);
    }

    .stat-value {
      font-size: 1.8rem;
      font-weight: 700;
      color: #ffffff;
    }

    .stat-sub {
      font-size: 0.75rem;
      color: var(--text-dim);
    }

    .risks-panel {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .risks-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .risk-item-card {
      padding: 14px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid var(--glass-border);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .risk-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .risk-cat-tag {
      font-size: 0.725rem;
      font-weight: 600;
      color: var(--text-muted);
    }

    .risk-desc {
      font-size: 0.85rem;
      color: #ffffff;
      font-weight: 500;
    }

    .risk-quote {
      font-size: 0.775rem;
      color: var(--text-dim);
      font-style: italic;
      border-left: 2px solid rgba(255, 255, 255, 0.2);
      padding-left: 8px;
    }

    .risk-action {
      font-size: 0.775rem;
      color: #ffffff;
      line-height: 1.35;
    }

    /* Copilot View */
    .copilot-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      height: calc(100vh - 220px);
      gap: 16px;
    }

    .copilot-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 12px;
      border-bottom: 1px solid var(--glass-border);
    }

    .chat-thread {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 8px;
    }

    .chat-msg {
      display: flex;
      width: 100%;
    }

    .chat-msg.assistant {
      justify-content: flex-start;
    }

    .chat-msg.user {
      justify-content: flex-end;
    }

    .msg-bubble {
      max-width: 70%;
      padding: 12px 16px;
      border-radius: var(--radius-lg);
      font-size: 0.85rem;
      line-height: 1.5;
    }

    .chat-msg.assistant .msg-bubble {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid var(--glass-border);
      color: var(--text-main);
    }

    .chat-msg.user .msg-bubble {
      background: #ffffff;
      color: #000000;
      font-weight: 500;
    }

    .suggested-prompts {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .prompt-chip {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--glass-border);
      border-radius: var(--radius-full);
      color: var(--text-muted);
      font-size: 0.75rem;
      padding: 5px 12px;
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .prompt-chip:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.25);
    }

    .chat-input-bar {
      display: flex;
      gap: 10px;
    }

    .chat-input {
      flex: 1;
    }

    .btn-sm {
      padding: 6px 12px;
      font-size: 0.775rem;
      border-radius: 8px;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(15, 23, 42, 0.58);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 20px;
    }

    .modal-card {
      width: 580px;
      max-width: 100%;
      padding: 24px;
      border-radius: var(--radius-xl);
      background: #0f0f0f;
      border: 1px solid rgba(255, 255, 255, 0.15);
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
    }

    .modal-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #ffffff;
    }

    .modal-close {
      background: transparent;
      border: none;
      color: var(--text-dim);
      font-size: 1.1rem;
      cursor: pointer;
    }

    .modal-desc {
      font-size: 0.8rem;
      color: var(--text-muted);
      margin-bottom: 16px;
    }

    .workflow-stepper {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 320px;
      overflow-y: auto;
      margin-bottom: 20px;
    }

    .step-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.03);
    }

    .step-num {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--text-dim);
    }

    .step-num.step-done {
      background: #ffffff;
      color: #000000;
    }

    .step-name {
      font-size: 0.8rem;
      font-weight: 600;
      color: #ffffff;
    }

    .step-desc {
      font-size: 0.7rem;
      color: var(--text-dim);
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
    }

    .full-width {
      width: 100%;
    }

    /* Light Modals: View RFP Document & Settings */
    .light-modal-card {
      background: #ffffff;
      color: #0f172a;
      border-radius: 18px;
      padding: 24px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 24px 48px rgba(15, 23, 42, 0.25);
      max-height: 90vh;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      gap: 16px;
      box-sizing: border-box;
    }

    .view-rfp-modal {
      width: 1020px;
      max-width: 95vw;
      height: 84vh;
    }

    .settings-modal {
      width: 600px;
      max-width: 95vw;
    }

    .light-modal-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
      padding-bottom: 14px;
      border-bottom: 1px solid #e2e8f0;
      flex-shrink: 0;
    }

    .modal-header-text {
      min-width: 0;
      flex: 1;
    }

    .modal-eyebrow {
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #2563eb;
      margin-bottom: 4px;
    }

    .light-modal-title {
      font-size: 1.15rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
      overflow-wrap: anywhere;
    }

    .light-modal-subtitle {
      font-size: 0.8rem;
      color: #64748b;
      margin: 4px 0 0 0;
      line-height: 1.4;
    }

    .light-modal-close {
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      font-size: 0.95rem;
      color: #475569;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }

    .light-modal-close:hover {
      background: #e2e8f0;
      color: #0f172a;
    }

    .rfp-docs-layout {
      display: grid;
      grid-template-columns: 270px 1fr;
      gap: 18px;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }

    .rfp-docs-sidebar {
      border-right: 1px solid #e2e8f0;
      padding-right: 14px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }

    .sidebar-list-label {
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #64748b;
      padding: 2px 2px 4px;
    }

    .rfp-doc-item {
      padding: 11px 12px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .rfp-doc-item:hover {
      border-color: #cbd5e1;
      background: #f1f5f9;
    }

    .rfp-doc-item.active {
      background: #eff6ff;
      border-color: #2563eb;
      box-shadow: 0 2px 6px rgba(37, 99, 235, 0.12);
    }

    .rfp-doc-name {
      font-size: 0.8rem;
      font-weight: 700;
      color: #0f172a;
      overflow-wrap: anywhere;
      word-break: break-word;
      margin-bottom: 6px;
      line-height: 1.35;
    }

    .rfp-doc-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      font-size: 0.7rem;
      color: #64748b;
    }

    .type-pill {
      background: #dbeafe;
      color: #1d4ed8;
      font-weight: 800;
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 0.675rem;
    }

    .rfp-doc-viewer {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-width: 0;
      min-height: 0;
      overflow: hidden;
    }

    .viewer-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px 14px;
      padding: 10px 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      font-size: 0.85rem;
      flex-shrink: 0;
    }

    .viewer-file-info {
      min-width: 0;
      flex: 1 1 240px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .viewer-filename {
      color: #0f172a;
      font-weight: 700;
      font-size: 0.85rem;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .viewer-meta {
      color: #64748b;
      font-size: 0.725rem;
      font-weight: 600;
    }

    .viewer-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      flex-shrink: 0;
    }

    .pdf-iframe {
      width: 100%;
      flex: 1;
      min-height: 360px;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      background: #f8fafc;
    }

    .extracted-blocks-viewer {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding-right: 4px;
    }

    .extracted-block {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
    }

    .block-heading {
      font-size: 0.74rem;
      font-weight: 800;
      color: #2563eb;
      margin-bottom: 6px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .block-text {
      margin: 0;
      font-family: inherit;
      font-size: 0.825rem;
      line-height: 1.55;
      color: #1e293b;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .preview-loading, .empty-preview, .empty-docs-box {
      padding: 36px 24px;
      text-align: center;
      color: #64748b;
      font-size: 0.85rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 12px;
      flex: 1;
    }

    .settings-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 2px 4px 2px 0;
    }

    .settings-form .input-enterprise {
      width: 100%;
      box-sizing: border-box;
    }

    .settings-form input.input-enterprise,
    .settings-form select.input-enterprise {
      height: 40px;
    }

    .settings-textarea {
      min-height: 92px;
      resize: vertical;
      line-height: 1.5;
    }

    .form-row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
    }

    .form-field {
      min-width: 0;
    }

    .form-field label {
      display: block;
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 6px;
    }

    .req-star {
      color: #dc2626;
    }

    .settings-error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: 8px;
      padding: 10px 12px;
      color: #dc2626;
      font-size: 0.8rem;
      font-weight: 600;
    }

    .settings-modal-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding-top: 12px;
      border-top: 1px solid #e2e8f0;
      flex-shrink: 0;
    }

    .settings-right-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-left: auto;
    }

    @media (max-width: 768px) {
      .rfp-docs-layout {
        grid-template-columns: 1fr;
        grid-template-rows: 170px 1fr;
      }

      .rfp-docs-sidebar {
        border-right: none;
        border-bottom: 1px solid #e2e8f0;
        padding-right: 0;
        padding-bottom: 10px;
      }

      .form-row-2 {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class RfpDetailComponent implements OnInit {
  api = inject(ApiService);
  route = inject(ActivatedRoute);
  router = inject(Router);
  sanitizer = inject(DomSanitizer);

  rfp: RFP | null = null;
  questions: RFPQuestion[] = [];
  selectedQuestion: RFPQuestion | null = null;
  selectedResponse: RFPResponse | null = null;

  rfpDocuments: RfpSourceDocument[] = [];
  isLoadingDocs = false;
  showViewRfpModal = false;
  selectedPreviewDoc: RfpSourceDocument | null = null;
  selectedPdfSafeUrl: SafeResourceUrl | null = null;
  pdfPreviewMode: 'embed' | 'text' = 'embed';
  previewBlocks: Array<{ page: number; heading: string; text: string }> = [];
  isLoadingPreview = false;

  showSettingsModal = false;
  isSavingSettings = false;
  isDeletingRfp = false;
  settingsError = '';
  settingsForm = {
    Title: '',
    CustomerName: '',
    DueDate: '',
    EstimatedValue: null as number | null,
    Status: 'Draft',
    Description: '',
  };

  activeTab: 'workbench' | 'compliance' | 'risks' | 'copilot' = 'workbench';

  searchFilter = '';
  categoryFilter = '';
  currentResponseText = '';
  currentResponseStatus = 'Draft';

  isGenerating = false;
  isAuditing = false;
  isApproving = false;

  evidenceData: EvidenceAnalysisResponse | null = null;
  qualityAudit: AnswerQualityAudit | null = null;
  complianceItems: ComplianceAssessment[] = [];
  riskRadar: RiskRadarOverview | null = null;

  copilotInput = '';
  copilotMessages: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  showWorkflowModal = false;
  isWorkflowRunning = false;
  workflowStatus: WorkflowRunStatus | null = null;
  workflowSteps = [
    { num: 1, name: 'Upload RFP Document', desc: 'Secure document storage' },
    { num: 2, name: 'Content Extraction', desc: 'Document text parsing' },
    { num: 3, name: 'Question Categorization', desc: 'Classification into standard domains' },
    { num: 4, name: 'Requirement Analysis', desc: 'Extracting clauses and commitments' },
    { num: 5, name: 'Compliance Mapping', desc: 'Classification into matrix' },
    { num: 6, name: 'Risk Detection', desc: 'Identifying legal/SLA liabilities' },
    { num: 7, name: 'Evidence Retrieval', desc: 'Semantic search across knowledge chunks' },
    { num: 8, name: 'Draft Response Generation', desc: 'Synthesizing evidence-backed answers' },
    { num: 9, name: 'Answer Quality Evaluation', desc: 'Multi-criteria score assessment' },
    { num: 10, name: 'Human Approval Routing', desc: 'Gating responses for SME sign-off' },
    { num: 11, name: 'Final Package Export', desc: 'Word, Excel, and PDF compilation' },
  ];

  ngOnInit(): void {
    const rfpId = Number(this.route.snapshot.paramMap.get('id'));
    if (rfpId) {
      this.loadRFP(rfpId);
      this.loadRfpDocuments(rfpId);
    }
  }

  loadRfpDocuments(rfpId: number): void {
    this.api.getRfpSourceDocuments(rfpId).subscribe({
      next: (docs) => {
        this.rfpDocuments = docs || [];
      },
      error: () => {
        this.rfpDocuments = [];
      },
    });
  }

  openViewRfpModal(): void {
    if (!this.rfp) return;
    this.showViewRfpModal = true;
    this.isLoadingDocs = true;
    this.api.getRfpSourceDocuments(this.rfp.RfpId).subscribe({
      next: (docs) => {
        this.rfpDocuments = docs || [];
        this.isLoadingDocs = false;
        if (this.rfpDocuments.length > 0) {
          this.selectPreviewDocument(this.rfpDocuments[0]);
        } else {
          this.selectedPreviewDoc = null;
          this.previewBlocks = [];
          this.selectedPdfSafeUrl = null;
        }
      },
      error: () => {
        this.isLoadingDocs = false;
      },
    });
  }

  selectPreviewDocument(doc: RfpSourceDocument): void {
    this.selectedPreviewDoc = doc;
    this.pdfPreviewMode = 'embed';
    this.previewBlocks = [];
    this.selectedPdfSafeUrl =
      doc.FileType.toLowerCase() === 'pdf'
        ? this.sanitizer.bypassSecurityTrustResourceUrl(this.api.getRfpSourceFileUrl(doc.SourceDocId, true))
        : null;

    this.isLoadingPreview = true;
    this.api.getRfpSourcePreview(doc.SourceDocId).subscribe({
      next: (res) => {
        this.previewBlocks = res.blocks || [];
        this.isLoadingPreview = false;
      },
      error: () => {
        this.previewBlocks = [];
        this.isLoadingPreview = false;
      },
    });
  }

  openSettingsModal(): void {
    if (!this.rfp) return;
    this.settingsError = '';
    this.settingsForm = {
      Title: this.rfp.Title || '',
      CustomerName: this.rfp.CustomerName || '',
      DueDate: this.rfp.DueDate ? this.rfp.DueDate.slice(0, 10) : '',
      EstimatedValue: this.rfp.EstimatedValue ?? null,
      Status: this.rfp.Status || 'Draft',
      Description: this.rfp.Description || '',
    };
    this.showSettingsModal = true;
  }

  saveRfpSettings(): void {
    if (!this.rfp) return;
    if (!this.settingsForm.Title.trim() || !this.settingsForm.CustomerName.trim()) {
      this.settingsError = 'RFP Name and Client Name are required.';
      return;
    }

    this.isSavingSettings = true;
    this.settingsError = '';
    const payload: Partial<RFP> = {
      Title: this.settingsForm.Title.trim(),
      CustomerName: this.settingsForm.CustomerName.trim(),
      Status: this.settingsForm.Status,
      Description: this.settingsForm.Description,
      DueDate: this.settingsForm.DueDate ? `${this.settingsForm.DueDate}T00:00:00` : undefined,
      EstimatedValue:
        this.settingsForm.EstimatedValue !== null &&
        this.settingsForm.EstimatedValue !== undefined &&
        String(this.settingsForm.EstimatedValue).trim() !== ''
          ? Number(this.settingsForm.EstimatedValue)
          : undefined,
    };

    this.api.updateRFP(this.rfp.RfpId, payload).subscribe({
      next: (updated) => {
        this.rfp = updated;
        this.isSavingSettings = false;
        this.showSettingsModal = false;
      },
      error: (err) => {
        this.settingsError = err?.error?.message || 'Failed to update RFP settings.';
        this.isSavingSettings = false;
      },
    });
  }

  deleteCurrentRfp(): void {
    if (!this.rfp) return;
    if (!confirm(`Delete RFP-${this.rfp.RfpId} ("${this.rfp.Title}")? This will permanently remove all its questions, responses, and linked documents.`)) {
      return;
    }

    this.isDeletingRfp = true;
    this.settingsError = '';
    this.api.deleteRFP(this.rfp.RfpId).subscribe({
      next: () => {
        this.isDeletingRfp = false;
        this.showSettingsModal = false;
        this.router.navigate(['/']);
      },
      error: (err) => {
        this.settingsError = err?.error?.message || 'Failed to delete RFP.';
        this.isDeletingRfp = false;
      },
    });
  }

  loadRFP(rfpId: number): void {
    this.api.getRFPById(rfpId).subscribe({
      next: (data) => {
        this.rfp = data;
        this.questions = (data.questions || []).map((q) => ({
          ...q,
          response: q.response || (q.responses && q.responses.length > 0 ? q.responses[0] : undefined),
        }));
        if (this.questions.length > 0) {
          const target = this.selectedQuestion
            ? this.questions.find((q) => q.QuestionId === this.selectedQuestion!.QuestionId) || this.questions[0]
            : this.questions[0];
          this.selectQuestion(target);
        }
      },
    });
  }

  get approvedQuestionsCount(): number {
    return this.questions.filter((q) => this.getLatestResponse(q)?.Status === 'Approved').length;
  }

  get allQuestionsApproved(): boolean {
    return this.questions.length > 0 && this.approvedQuestionsCount === this.questions.length;
  }

  private getLatestResponse(q: RFPQuestion): RFPResponse | undefined {
    return q.response || (q.responses && q.responses.length > 0 ? q.responses[0] : undefined);
  }

  private syncQuestionResponse(questionId: number, resp: RFPResponse): void {
    const idx = this.questions.findIndex((item) => item.QuestionId === questionId);
    if (idx !== -1) {
      this.questions[idx] = {
        ...this.questions[idx],
        response: resp,
        responses: [resp],
      };
      if (this.selectedQuestion?.QuestionId === questionId) {
        this.selectedQuestion = this.questions[idx];
      }
    }
  }

  get uniqueCategories(): string[] {
    const set = new Set<string>();
    this.questions.forEach((q) => {
      if (q.Category) set.add(q.Category);
    });
    return Array.from(set);
  }

  get filteredQuestions(): RFPQuestion[] {
    return this.questions.filter((q) => {
      const matchText = !this.searchFilter || q.QuestionText.toLowerCase().includes(this.searchFilter.toLowerCase());
      const matchCat = !this.categoryFilter || q.Category === this.categoryFilter;
      return matchText && matchCat;
    });
  }

  selectQuestion(q: RFPQuestion): void {
    this.selectedQuestion = q;
    this.currentResponseText = '';
    this.currentResponseStatus = 'Draft';
    this.evidenceData = null;
    this.qualityAudit = null;

    this.api.getResponseForQuestion(q.QuestionId).subscribe({
      next: (resp) => {
        if (this.selectedQuestion?.QuestionId !== q.QuestionId) return;
        this.selectedResponse = resp;
        if (resp && resp.ResponseText) {
          this.syncQuestionResponse(q.QuestionId, resp);
          this.currentResponseText = resp.ResponseText;
          this.currentResponseStatus = resp.Status;
          if (resp.QualityAudit) {
            this.qualityAudit = resp.QualityAudit;
          }
          if (resp.EvidenceStatus || (resp.SourceCitations && resp.SourceCitations.length > 0)) {
            this.evidenceData = {
              question_id: q.QuestionId,
              rfp_id: q.RfpId,
              evidence_status: resp.EvidenceStatus || 'Partially Supported',
              insufficient_evidence: resp.EvidenceStatus === 'Unsupported',
              confidence_score: resp.ConfidenceScore ?? 0,
              sources: resp.SourceCitations || [],
              why_this_answer: resp.WhyThisAnswer || '',
              unsupported_claims: resp.UnsupportedClaims || [],
              missing_information: resp.MissingInformation || [],
            };
          } else {
            this.fetchLiveEvidence(q.QuestionId);
          }
        } else {
          // No saved answer yet: auto-generate directly into the middle editor
          this.generateGroundedAIDraft();
        }
      },
      error: () => {
        if (this.selectedQuestion?.QuestionId !== q.QuestionId) return;
        this.selectedResponse = null;
        this.generateGroundedAIDraft();
      },
    });
  }

  private fetchLiveEvidence(questionId: number): void {
    this.api.getEvidenceAnalysis(questionId).subscribe({
      next: (ev) => {
        if (this.selectedQuestion?.QuestionId === questionId) {
          this.evidenceData = ev;
        }
      },
    });
  }

  generateGroundedAIDraft(): void {
    if (!this.selectedQuestion) return;
    const targetQuestion = this.selectedQuestion;
    this.isGenerating = true;

    this.api.generateAIDraft(targetQuestion.QuestionId).subscribe({
      next: (res) => {
        this.isGenerating = false;
        if (this.selectedQuestion?.QuestionId !== targetQuestion.QuestionId) return;

        this.currentResponseText = res.draft_text;
        this.currentResponseStatus = res.status || 'Draft';
        if (res.saved_response) {
          this.selectedResponse = res.saved_response;
          this.syncQuestionResponse(targetQuestion.QuestionId, res.saved_response);
        }

        if (res.sources) {
          this.evidenceData = {
            question_id: targetQuestion.QuestionId,
            rfp_id: this.rfp!.RfpId,
            evidence_status: res.evidence_status || 'Partially Supported',
            insufficient_evidence: res.insufficient_evidence || res.evidence_status === 'Unsupported',
            confidence_score: res.confidence_score,
            sources: res.sources,
            retrieved_chunks: res.retrieved_chunks,
            why_this_answer: res.why_this_answer || '',
            unsupported_claims: res.unsupported_claims || [],
            missing_information: res.missing_information || [],
          };
        }
      },
      error: () => {
        this.isGenerating = false;
      },
    });
  }

  saveResponse(): void {
    if (!this.selectedQuestion || !this.currentResponseText.trim()) return;
    const targetQuestionId = this.selectedQuestion.QuestionId;

    if (this.selectedResponse) {
      this.api.updateResponseText(this.selectedResponse.ResponseId, this.currentResponseText).subscribe({
        next: (updated) => {
          this.selectedResponse = updated;
          this.currentResponseStatus = updated.Status;
          this.syncQuestionResponse(targetQuestionId, updated);
        },
      });
    } else {
      this.api.saveManualResponse(targetQuestionId, this.currentResponseText).subscribe({
        next: (created) => {
          this.selectedResponse = created;
          this.currentResponseStatus = created.Status;
          this.syncQuestionResponse(targetQuestionId, created);
        },
      });
    }
  }

  approveCurrentResponse(): void {
    if (!this.selectedQuestion || !this.currentResponseText.trim()) return;
    const targetQuestionId = this.selectedQuestion.QuestionId;
    this.isApproving = true;

    const finalizeApproval = (responseId: number) => {
      this.api.updateResponseStatus(responseId, 'Approved').subscribe({
        next: (approved) => {
          this.isApproving = false;
          this.selectedResponse = approved;
          this.currentResponseStatus = approved.Status;
          this.syncQuestionResponse(targetQuestionId, approved);
        },
        error: () => {
          this.isApproving = false;
        },
      });
    };

    if (this.selectedResponse) {
      if (this.selectedResponse.ResponseText !== this.currentResponseText) {
        this.api.updateResponseText(this.selectedResponse.ResponseId, this.currentResponseText).subscribe({
          next: (updated) => {
            this.selectedResponse = updated;
            finalizeApproval(updated.ResponseId);
          },
          error: () => {
            this.isApproving = false;
          },
        });
      } else {
        finalizeApproval(this.selectedResponse.ResponseId);
      }
    } else {
      this.api.saveManualResponse(targetQuestionId, this.currentResponseText).subscribe({
        next: (created) => {
          this.selectedResponse = created;
          finalizeApproval(created.ResponseId);
        },
        error: () => {
          this.isApproving = false;
        },
      });
    }
  }

  hasNextUnapproved(): boolean {
    return this.questions.some(
      (q) => q.QuestionId !== this.selectedQuestion?.QuestionId && this.getLatestResponse(q)?.Status !== 'Approved'
    );
  }

  goToNextUnapproved(): void {
    const next = this.questions.find(
      (q) => q.QuestionId !== this.selectedQuestion?.QuestionId && this.getLatestResponse(q)?.Status !== 'Approved'
    );
    if (next) {
      this.selectQuestion(next);
    }
  }

  updateStatus(newStatus: string): void {
    if (!this.selectedResponse || !this.selectedQuestion) return;
    const targetQuestionId = this.selectedQuestion.QuestionId;
    this.api.updateResponseStatus(this.selectedResponse.ResponseId, newStatus as any).subscribe({
      next: (updated) => {
        this.selectedResponse = updated;
        this.currentResponseStatus = updated.Status;
        this.syncQuestionResponse(targetQuestionId, updated);
      },
    });
  }

  auditCurrentAnswer(): void {
    if (!this.selectedResponse) return;
    this.isAuditing = true;

    this.api.auditAnswerQuality(this.selectedResponse.ResponseId).subscribe({
      next: (audit) => {
        this.isAuditing = false;
        this.qualityAudit = audit;
      },
      error: () => {
        this.isAuditing = false;
      },
    });
  }

  applyImprovedAnswer(): void {
    if (this.qualityAudit?.suggested_rewritten_answer) {
      this.currentResponseText = this.qualityAudit.suggested_rewritten_answer;
      this.saveResponse();
    }
  }

  loadCompliance(): void {
    this.activeTab = 'compliance';
    if (!this.rfp) return;
    this.api.getComplianceMatrix(this.rfp.RfpId).subscribe({
      next: (items) => {
        this.complianceItems = items;
      },
    });
  }

  saveComplianceStatus(item: ComplianceAssessment): void {
    this.api.updateComplianceItem(item.AssessmentId, {
      ComplianceStatus: item.ComplianceStatus,
      Notes: item.Notes,
    }).subscribe();
  }

  loadRisks(): void {
    this.activeTab = 'risks';
    if (!this.rfp) return;
    this.api.getRiskRadar(this.rfp.RfpId).subscribe({
      next: (radar) => {
        this.riskRadar = radar;
      },
    });
  }

  sendCopilotMessage(): void {
    if (!this.copilotInput.trim() || !this.rfp) return;
    const msg = this.copilotInput.trim();
    this.copilotMessages.push({ role: 'user', content: msg });
    this.copilotInput = '';

    this.api.chatCopilot(this.rfp.RfpId, msg, this.copilotMessages).subscribe({
      next: (res) => {
        this.copilotMessages.push({ role: 'assistant', content: res.reply });
      },
    });
  }

  sendQuickPrompt(promptText: string): void {
    this.copilotInput = promptText;
    this.sendCopilotMessage();
  }

  toggleWorkflowModal(): void {
    this.showWorkflowModal = !this.showWorkflowModal;
    if (this.showWorkflowModal && this.rfp) {
      this.api.getWorkflowStatus(this.rfp.RfpId).subscribe({
        next: (status) => {
          this.workflowStatus = status;
        },
      });
    }
  }

  triggerWorkflow(): void {
    if (!this.rfp) return;
    this.isWorkflowRunning = true;

    this.api.startWorkflow(this.rfp.RfpId).subscribe({
      next: (status) => {
        this.workflowStatus = status;
        this.isWorkflowRunning = false;
      },
      error: () => {
        this.isWorkflowRunning = false;
      },
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (!file || !this.rfp) return;

    this.api.ingestDocument(this.rfp.RfpId, file).subscribe({
      next: () => {
        this.loadRFP(this.rfp!.RfpId);
        this.loadRfpDocuments(this.rfp!.RfpId);
      },
    });
  }

  getStatusBadge(status: string): string {
    switch (status) {
      case 'Draft': return 'badge-draft';
      case 'In Review': return 'badge-review';
      case 'Approved': return 'badge-approved';
      default: return 'badge-draft';
    }
  }

  getQuestionApprovalLabel(q: RFPQuestion): string {
    const resp = this.getLatestResponse(q);
    return resp?.Status || 'Pending';
  }

  getQuestionStatusClass(q: RFPQuestion): string {
    const status = this.getLatestResponse(q)?.Status;
    switch (status) {
      case 'Approved': return 'pill-approved';
      case 'In Review': return 'pill-review';
      case 'Draft': return 'pill-draft';
      case 'Rejected': return 'pill-rejected';
      default: return 'pill-pending';
    }
  }

  getEvidenceBadgeClass(status?: string): string {
    switch (status) {
      case 'Fully Supported': return 'badge-approved';
      case 'Partially Supported': return 'badge-review';
      case 'Requires Human Review': return 'badge-draft';
      case 'Unsupported': return 'badge-rejected';
      default: return 'badge-draft';
    }
  }

  getRiskSeverityClass(severity: string): string {
    switch (severity) {
      case 'High': return 'badge-approved';
      case 'Medium': return 'badge-review';
      default: return 'badge-draft';
    }
  }
}
