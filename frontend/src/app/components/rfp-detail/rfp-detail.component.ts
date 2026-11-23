import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import {
  RFP,
  RFPQuestion,
  RFPResponse,
  ResponseVersion,
  AnalyticsData,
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
            <button class="btn-enterprise btn-enterprise-secondary" (click)="fileInput.click()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              Ingest Document
            </button>
            <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx" />

            <div class="export-split">
              <a [href]="api.getExportDocxUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-secondary btn-sm" title="Export Word Document">
                Word (.docx)
              </a>
              <a [href]="api.getExportXlsxUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-secondary btn-sm" title="Export Excel Matrix">
                Excel (.xlsx)
              </a>
              <a [href]="api.getExportPdfUrl(rfp.RfpId)" target="_blank" class="btn-enterprise btn-enterprise-secondary btn-sm" title="Export Print-Ready PDF">
                PDF
              </a>
            </div>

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

      <!-- TAB 1: MAIN QUESTIONNAIRE WORKBENCH WITH EVIDENCE INTELLIGENCE -->
      <div class="workbench-grid" *ngIf="activeTab === 'workbench'">
        <!-- Left Column: Filterable Question List -->
        <div class="glass-panel questions-column">
          <div class="column-header">
            <div class="search-box">
              <input type="text" class="input-enterprise" [(ngModel)]="searchFilter" placeholder="Filter requirements..." />
            </div>
            <select class="input-enterprise category-select" [(ngModel)]="categoryFilter">
              <option value="">All Categories</option>
              <option *ngFor="let cat of uniqueCategories" [value]="cat">{{ cat }}</option>
            </select>
          </div>

          <div class="questions-list">
            <div
              *ngFor="let q of filteredQuestions"
              class="question-card"
              [class.active-question]="selectedQuestion?.QuestionId === q.QuestionId"
              (click)="selectQuestion(q)"
            >
              <div class="q-top">
                <span class="q-seq">#{{ q.Sequence }}</span>
                <span class="q-cat">{{ q.Category || 'General' }}</span>
                <span class="q-status-dot" [ngClass]="getQuestionStatus(q)"></span>
              </div>
              <div class="q-text">{{ q.QuestionText }}</div>
            </div>

            <div *ngIf="filteredQuestions.length === 0" class="empty-questions">
              No questions found matching criteria.
            </div>
          </div>
        </div>

        <!-- Middle Column: Grounded Response Editor -->
        <div class="glass-panel editor-column" *ngIf="selectedQuestion">
          <div class="editor-header">
            <div>
              <span class="editor-eyebrow">QUESTION #{{ selectedQuestion.Sequence }} • {{ selectedQuestion.Category || 'Standard Scope' }}</span>
              <h2 class="editor-title">{{ selectedQuestion.QuestionText }}</h2>
            </div>
            <div class="editor-actions">
              <button class="btn-enterprise btn-enterprise-violet" (click)="generateGroundedAIDraft()" [disabled]="isGenerating">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"></path>
                </svg>
                {{ isGenerating ? 'Grounding with Evidence...' : 'Generate AI Answer' }}
              </button>
            </div>
          </div>

          <!-- Answer Textarea -->
          <div class="editor-body">
            <textarea
              class="input-enterprise response-textarea"
              rows="12"
              [(ngModel)]="currentResponseText"
              placeholder="Formulate enterprise response or click 'Generate AI Answer' for evidence-backed synthesis..."
            ></textarea>
          </div>

          <!-- Response Status & Audit Actions -->
          <div class="editor-footer">
            <div class="status-selector">
              <span class="selector-label">Review Status:</span>
              <select class="input-enterprise select-status" [(ngModel)]="currentResponseStatus" (change)="updateStatus(currentResponseStatus)">
                <option value="Draft">Draft</option>
                <option value="In Review">In Review</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div class="footer-buttons">
              <button class="btn-enterprise btn-enterprise-secondary" (click)="auditCurrentAnswer()" *ngIf="selectedResponse" [disabled]="isAuditing">
                {{ isAuditing ? 'Auditing...' : 'Audit Quality' }}
              </button>
              <button class="btn-enterprise btn-enterprise-primary" (click)="saveResponse()">
                Save Response
              </button>
            </div>
          </div>
        </div>

        <!-- Right Column: AI Evidence Intelligence & Quality Auditor Panel -->
        <div class="glass-panel evidence-column" *ngIf="selectedQuestion">
          <!-- Evidence Header -->
          <div class="evidence-header">
            <div class="evidence-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
              </svg>
              <span>Evidence Intelligence</span>
            </div>
            <span class="badge-status" [ngClass]="getEvidenceBadgeClass(evidenceData?.evidence_status)">
              {{ evidenceData?.evidence_status || 'Checking...' }}
            </span>
          </div>

          <!-- Why This Answer? Box -->
          <div class="why-answer-box" *ngIf="evidenceData?.why_this_answer">
            <div class="why-label">Why This Answer?</div>
            <div class="why-desc">{{ evidenceData?.why_this_answer }}</div>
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

            <!-- Rewritten Answer Comparison Button -->
            <div class="improve-answer-row" *ngIf="qualityAudit.suggested_rewritten_answer">
              <button class="btn-enterprise btn-enterprise-violet btn-sm full-width" (click)="applyImprovedAnswer()">
                Apply Improved Version
              </button>
            </div>
          </div>

          <!-- Unsupported Claims Alert -->
          <div class="unsupported-alert" *ngIf="(evidenceData?.unsupported_claims?.length ?? 0) > 0">
            <div class="alert-title">Notice: Unsupported Claims Detected</div>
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
              <div class="source-loc">Section: {{ s.section }} | Page: {{ s.page }}</div>
              <div class="source-excerpt">"{{ s.excerpt }}"</div>
            </div>

            <div *ngIf="!evidenceData || evidenceData.sources.length === 0" class="empty-sources">
              No evidence retrieved yet. Click 'Generate AI Answer' or formulate manual response.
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

          <table class="enterprise-table">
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
                <td><span class="req-id-badge">{{ item.RequirementIdStr }}</span></td>
                <td><div class="req-desc">{{ item.RequirementDescription }}</div></td>
                <td><span class="cat-pill">{{ item.Category }}</span></td>
                <td>
                  <select class="input-enterprise select-status-table" [(ngModel)]="item.ComplianceStatus" (change)="saveComplianceStatus(item)">
                    <option value="Compliant">Compliant</option>
                    <option value="Partially Compliant">Partially Compliant</option>
                    <option value="Non-Compliant">Non-Compliant</option>
                    <option value="Needs Review">Needs Review</option>
                  </select>
                </td>
                <td>{{ (item.ConfidenceScore * 100) | number:'1.0-0' }}%</td>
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
    .back-link:hover { color: #ffffff; }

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
      color: #ffffff;
      text-align: center;
    }

    .rfp-id-pill {
      font-size: 0.725rem;
      padding: 3px 10px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.08);
      color: #ffffff;
      font-family: var(--font-mono);
      border: 1px solid rgba(255, 255, 255, 0.16);
      font-weight: 600;
    }

    .meta-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      font-size: 0.825rem;
      color: var(--text-muted);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .export-split {
      display: flex;
      align-items: center;
      gap: 4px;
      background: rgba(255, 255, 255, 0.03);
      padding: 2px;
      border-radius: var(--radius-md);
      border: 1px solid var(--glass-border);
    }

    /* Tabs */
    .view-tabs {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      border-bottom: 1px solid var(--glass-border);
      padding-bottom: 12px;
    }

    .tab-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      background: transparent;
      border: none;
      color: var(--text-muted);
      font-size: 0.85rem;
      font-weight: 600;
      padding: 8px 14px;
      border-radius: var(--radius-md);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .tab-btn:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.05);
    }

    .tab-btn.active {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.3);
    }

    .tab-count {
      font-size: 0.7rem;
      padding: 1px 6px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-dim);
    }

    .ai-pill {
      font-size: 0.65rem;
      padding: 1px 6px;
      border-radius: var(--radius-full);
      background: #ffffff;
      color: #000000;
      font-weight: 800;
    }

    /* Main Grid */
    .workbench-grid {
      display: grid;
      grid-template-columns: 340px 1fr 380px;
      gap: 18px;
      height: calc(100vh - 220px);
    }

    /* Questions Column */
    .questions-column {
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      overflow: hidden;
    }

    .column-header {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .category-select {
      font-size: 0.8rem;
      padding: 6px 10px;
    }

    .questions-list {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .question-card {
      padding: 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.02);
      border: 1px solid transparent;
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .question-card:hover {
      background: rgba(255, 255, 255, 0.05);
    }

    .question-card.active-question {
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.35);
    }

    .q-top {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 4px;
    }

    .q-seq {
      font-size: 0.7rem;
      font-weight: 700;
      color: #ffffff;
    }

    .q-cat {
      font-size: 0.675rem;
      color: var(--text-dim);
    }

    .q-status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      margin-left: auto;
      background: #737373;
    }
    .q-status-dot.dot-approved { background: #ffffff; }
    .q-status-dot.dot-review { background: #d4d4d4; }

    .q-text {
      font-size: 0.8rem;
      color: var(--text-main);
      line-height: 1.35;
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
      gap: 16px;
    }

    .editor-eyebrow {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--text-dim);
    }

    .editor-title {
      font-size: 1.15rem;
      font-weight: 600;
      color: #ffffff;
      line-height: 1.35;
    }

    .editor-body {
      flex: 1;
      display: flex;
    }

    .response-textarea {
      width: 100%;
      height: 100%;
      font-size: 0.9rem;
      line-height: 1.6;
      resize: none;
      padding: 16px;
    }

    .editor-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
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
      gap: 10px;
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
      font-weight: 600;
      color: #ffffff;
    }

    .why-answer-box {
      padding: 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .why-label {
      font-size: 0.725rem;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 4px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .why-desc {
      font-size: 0.775rem;
      color: var(--text-muted);
      line-height: 1.4;
    }

    .quality-score-card {
      padding: 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.15);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .qs-header {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      font-weight: 600;
      color: #ffffff;
    }

    .qs-score {
      font-size: 0.95rem;
      font-weight: 700;
      color: #ffffff;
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
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-muted);
    }

    .unsupported-alert {
      padding: 10px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.16);
      font-size: 0.75rem;
      color: #d4d4d4;
      line-height: 1.35;
    }

    .alert-title {
      font-weight: 700;
      margin-bottom: 4px;
      color: #ffffff;
    }

    .sources-container {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .sources-title {
      font-size: 0.775rem;
      font-weight: 600;
      color: var(--text-dim);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .source-card {
      padding: 10px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid var(--glass-border);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .source-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .source-name {
      font-size: 0.75rem;
      font-weight: 600;
      color: #ffffff;
    }

    .source-conf {
      font-size: 0.675rem;
      color: #d4d4d4;
      font-weight: 600;
    }

    .source-loc {
      font-size: 0.675rem;
      color: var(--text-dim);
    }

    .source-excerpt {
      font-size: 0.725rem;
      color: var(--text-muted);
      font-style: italic;
      line-height: 1.35;
    }

    /* Compliance Table */
    .matrix-panel {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .matrix-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .req-id-badge {
      font-family: var(--font-mono);
      font-size: 0.75rem;
      color: #ffffff;
    }

    .req-desc {
      max-width: 480px;
      line-height: 1.4;
    }

    .cat-pill {
      font-size: 0.725rem;
      padding: 2px 8px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.08);
      color: #e5e5e5;
    }

    .select-status-table {
      font-size: 0.775rem;
      padding: 4px 8px;
      width: 140px;
    }

    .input-notes {
      font-size: 0.775rem;
      padding: 4px 8px;
      width: 180px;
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

    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.85);
      backdrop-filter: blur(8px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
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
  `],
})
export class RfpDetailComponent implements OnInit {
  api = inject(ApiService);
  route = inject(ActivatedRoute);

  rfp: RFP | null = null;
  questions: RFPQuestion[] = [];
  selectedQuestion: RFPQuestion | null = null;
  selectedResponse: RFPResponse | null = null;

  activeTab: 'workbench' | 'compliance' | 'risks' | 'copilot' = 'workbench';

  searchFilter = '';
  categoryFilter = '';
  currentResponseText = '';
  currentResponseStatus = 'Draft';

  isGenerating = false;
  isAuditing = false;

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
    }
  }

  loadRFP(rfpId: number): void {
    this.api.getRFPById(rfpId).subscribe({
      next: (data) => {
        this.rfp = data;
        this.questions = data.questions || [];
        if (this.questions.length > 0) {
          this.selectQuestion(this.questions[0]);
        }
      },
    });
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
        this.selectedResponse = resp;
        this.currentResponseText = resp.ResponseText;
        this.currentResponseStatus = resp.Status;
        if (resp.QualityAudit) {
          this.qualityAudit = resp.QualityAudit;
        }
      },
      error: () => {
        this.selectedResponse = null;
      },
    });

    this.api.getEvidenceAnalysis(q.QuestionId).subscribe({
      next: (ev) => {
        this.evidenceData = ev;
      },
    });
  }

  generateGroundedAIDraft(): void {
    if (!this.selectedQuestion) return;
    this.isGenerating = true;

    this.api.generateAIDraft(this.selectedQuestion.QuestionId).subscribe({
      next: (res) => {
        this.isGenerating = false;
        this.currentResponseText = res.draft_text;
        this.currentResponseStatus = 'Draft';

        if (res.sources) {
          this.evidenceData = {
            question_id: this.selectedQuestion!.QuestionId,
            rfp_id: this.rfp!.RfpId,
            evidence_status: res.evidence_status || 'Partially Supported',
            confidence_score: res.confidence_score,
            sources: res.sources,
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
    if (!this.selectedQuestion) return;

    if (this.selectedResponse) {
      this.api.updateResponseText(this.selectedResponse.ResponseId, this.currentResponseText).subscribe({
        next: (updated) => {
          this.selectedResponse = updated;
        },
      });
    } else {
      this.api.saveManualResponse(this.selectedQuestion.QuestionId, this.currentResponseText).subscribe({
        next: (created) => {
          this.selectedResponse = created;
        },
      });
    }
  }

  updateStatus(newStatus: string): void {
    if (!this.selectedResponse) return;
    this.api.updateResponseStatus(this.selectedResponse.ResponseId, newStatus as any).subscribe({
      next: (updated) => {
        this.selectedResponse = updated;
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

  getQuestionStatus(q: RFPQuestion): string {
    if (!q.response) return 'dot-draft';
    if (q.response.Status === 'Approved') return 'dot-approved';
    if (q.response.Status === 'In Review') return 'dot-review';
    return 'dot-draft';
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
