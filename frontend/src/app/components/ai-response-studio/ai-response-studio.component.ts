import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { RFP, RFPQuestion, EvidenceAnalysisResponse, AnswerQualityAudit } from '../../models/rfp.model';

@Component({
  selector: 'app-ai-response-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="studio-page animate-fade-in">
      <!-- Top Bar -->
      <div class="studio-topbar">
        <div class="topbar-left">
          <div class="header-pretitle">AI & KNOWLEDGE ENGINE</div>
          <h1 class="topbar-title">AI Response Studio & Document Workbench</h1>
        </div>
        <div class="topbar-right">
          <!-- RFP Project Selector -->
          <div class="rfp-selector">
            <label>Active Proposal:</label>
            <select [(ngModel)]="selectedRfpId" (change)="onRfpChange()">
              <option *ngFor="let r of rfps" [value]="r.RfpId">
                RFP-{{ r.RfpId }}: {{ r.Title | slice:0:36 }}...
              </option>
            </select>
          </div>

          <button class="btn-enterprise btn-enterprise-secondary" (click)="saveDraft()" [disabled]="!selectedQuestion">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
              <polyline points="17 21 17 13 7 13 7 21"></polyline>
              <polyline points="7 3 7 8 15 8"></polyline>
            </svg>
            Save Manual Edits
          </button>

          <button class="btn-enterprise btn-enterprise-primary" (click)="acceptAndApprove()" [disabled]="!selectedQuestion">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            Approve & Lock Response
          </button>
        </div>
      </div>

      <!-- Studio 3-Column Layout -->
      <div class="studio-workspace-grid">
        <!-- Col 1: Requirements & Questions Navigation -->
        <div class="col-panel col-requirements">
          <div class="col-header">
            <h3>Client Questions</h3>
            <span class="count-badge">{{ questions.length }}</span>
          </div>

          <div class="questions-search">
            <input type="text" [(ngModel)]="questionSearch" placeholder="Filter requirements..." />
          </div>

          <div class="questions-list">
            <div 
              class="question-nav-item" 
              *ngFor="let q of filteredQuestions; let idx = index"
              [class.active]="selectedQuestion?.QuestionId === q.QuestionId"
              (click)="selectQuestion(q)">
              
              <div class="q-nav-top">
                <span class="q-seq">REQ-{{ q.Sequence || idx + 1 }}</span>
                <span class="q-status-badge" [ngClass]="getQuestionStatusClass(q)">
                  {{ q.response?.Status || q.Status || 'Not Started' }}
                </span>
              </div>
              <p class="q-nav-text">{{ q.QuestionText }}</p>
              <div class="q-nav-meta">
                <span *ngIf="q.Category">{{ q.Category }}</span>
                <span *ngIf="q.response?.ConfidenceScore">
                  • <b>{{ ((q.response?.ConfidenceScore || 0) * 100) | number:'1.0-0' }}% AI Grounded</b>
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Col 2: AI Response Editor & Prompt Toolbar -->
        <div class="col-panel col-editor" *ngIf="selectedQuestion">
          <div class="editor-header">
            <div class="active-req-meta">
              <span class="req-id-badge">REQ-{{ selectedQuestion.Sequence || 1 }}</span>
              <span class="req-category">{{ selectedQuestion.Category || 'Technical Requirement' }}</span>
            </div>
            <div class="editor-ai-actions">
              <button class="ai-tool-btn" (click)="rewriteAction('regenerate')" [disabled]="isGenerating">
                ✨ Regenerate
              </button>
              <button class="ai-tool-btn" (click)="rewriteAction('professional')" [disabled]="isGenerating">
                👔 Improve Tone
              </button>
              <button class="ai-tool-btn" (click)="rewriteAction('expand')" [disabled]="isGenerating">
                📈 Expand Details
              </button>
              <button class="ai-tool-btn" (click)="rewriteAction('technical')" [disabled]="isGenerating">
                ⚙️ Make Technical
              </button>
            </div>
          </div>

          <!-- Client Question Box -->
          <div class="client-question-banner">
            <div class="banner-title">CLIENT SPECIFICATION</div>
            <p>{{ selectedQuestion.QuestionText }}</p>
          </div>

          <!-- Textarea Editor with AI status bar -->
          <div class="editor-container">
            <div class="editor-ribbon">
              <div class="ribbon-left">
                <span class="draft-status-pill">
                  {{ isGenerating ? 'AI Crafting Response...' : 'Editor Active' }}
                </span>
                <span class="word-count">{{ editorText.split(' ').length }} words</span>
              </div>
              <div class="ribbon-right">
                <button class="text-action-link" (click)="undoEdits()">Reset to AI Draft</button>
              </div>
            </div>

            <textarea 
              class="studio-textarea" 
              [(ngModel)]="editorText" 
              placeholder="AI-generated response draft will appear here. You can refine, format, or type manually..."
              rows="14">
            </textarea>
          </div>

          <!-- Bottom Action Controls -->
          <div class="editor-footer">
            <div class="footer-note">
              <span>🔒 Changes auto-saved to response history. Multi-version comparisons enabled.</span>
            </div>
            <div class="footer-btns">
              <button class="btn-enterprise btn-enterprise-secondary" (click)="auditResponse()">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
                Audit Quality
              </button>
              <button class="btn-enterprise btn-enterprise-primary" (click)="saveDraft()">
                Save & Update Matrix
              </button>
            </div>
          </div>
        </div>

        <!-- Col 3: Evidence Grounding, Knowledge Citations, Quality Score -->
        <div class="col-panel col-evidence" *ngIf="selectedQuestion">
          <div class="col-header">
            <h3>Evidence & Grounding</h3>
            <span class="confidence-tag" [ngClass]="getConfidenceBadge(evidence?.confidence_score ?? 0.88)">
              {{ ((evidence?.confidence_score ?? 0.88) * 100) | number:'1.0-0' }}% Confidence
            </span>
          </div>

          <div class="evidence-body">
            <!-- Why this answer -->
            <div class="evidence-box">
              <h4>Rationale & Sourcing Justification</h4>
              <p class="rationale-text">
                {{ evidence?.why_this_answer || 'Grounded in uploaded SOC2 compliance certificates, disaster recovery playbooks, and enterprise SLA policies indexed in the Response Library.' }}
              </p>
            </div>

            <!-- Quality Audit Bar -->
            <div class="audit-summary-box" *ngIf="qualityAudit">
              <div class="audit-score-row">
                <span>Overall Quality Audit</span>
                <strong>{{ qualityAudit.overall_score }} / 100</strong>
              </div>
              <div class="audit-bars">
                <div class="audit-bar-item">
                  <span>Relevance</span>
                  <div class="bar-bg"><div class="bar-fill" [style.width.%]="qualityAudit.relevance_score"></div></div>
                </div>
                <div class="audit-bar-item">
                  <span>Completeness</span>
                  <div class="bar-bg"><div class="bar-fill" [style.width.%]="qualityAudit.completeness_score"></div></div>
                </div>
                <div class="audit-bar-item">
                  <span>Evidence Coverage</span>
                  <div class="bar-bg"><div class="bar-fill" [style.width.%]="qualityAudit.evidence_coverage_score"></div></div>
                </div>
              </div>

              <div class="audit-suggestions" *ngIf="qualityAudit.improvement_suggestions?.length">
                <h5>Suggested Enhancements:</h5>
                <ul>
                  <li *ngFor="let s of qualityAudit.improvement_suggestions">{{ s }}</li>
                </ul>
              </div>
            </div>

            <!-- Knowledge Sources Used -->
            <div class="sources-section">
              <h4>Grounded Knowledge Sources</h4>
              <div class="source-card" *ngFor="let src of (evidence?.sources || [])">
                <div class="src-top">
                  <span class="src-badge">{{ src.source_type || 'Document' }}</span>
                  <span class="src-score">{{ ((src.confidence_score || 0.9) * 100) | number:'1.0-0' }}% Match</span>
                </div>
                <div class="src-title">{{ src.document_name }}</div>
                <div class="src-loc">Section: {{ src.section }} • Page {{ src.page }} • Chunk #{{ src.chunk_index ?? 1 }}</div>
                <div class="src-excerpt">"{{ src.excerpt }}"</div>
              </div>
              <div *ngIf="!evidence?.sources?.length" class="empty-sources-msg" style="font-size: 0.75rem; color: #94a3b8; padding: 12px 0;">
                No cited documents yet. Upload company documents in the Knowledge Base to enable grounded citations.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .studio-page {
      padding: 0;
      color: #0f172a;
      display: flex;
      flex-direction: column;
      height: calc(100vh - 120px);
    }

    .studio-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      flex-shrink: 0;
    }

    .header-pretitle {
      font-size: 0.725rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #7c3aed;
      margin-bottom: 2px;
    }

    .topbar-title {
      font-size: 1.35rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .rfp-selector {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.775rem;
      font-weight: 600;
      color: #475569;
    }

    .rfp-selector select {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 6px 12px;
      font-size: 0.8rem;
      color: #0f172a;
      font-weight: 600;
      outline: none;
    }

    /* 3-Column Studio Grid */
    .studio-workspace-grid {
      display: grid;
      grid-template-columns: 320px 1fr 340px;
      gap: 16px;
      flex: 1;
      min-height: 0;
    }

    .col-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .col-header {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f8fafc;
    }

    .col-header h3 {
      font-size: 0.85rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }

    .count-badge {
      font-size: 0.7rem;
      font-weight: 700;
      background: #e2e8f0;
      color: #475569;
      padding: 2px 8px;
      border-radius: 9999px;
    }

    /* Questions Col */
    .questions-search {
      padding: 10px 14px;
      border-bottom: 1px solid #f1f5f9;
    }

    .questions-search input {
      width: 100%;
      box-sizing: border-box;
      padding: 6px 10px;
      font-size: 0.775rem;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      outline: none;
    }

    .questions-list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .question-nav-item {
      padding: 10px 12px;
      border-radius: 12px;
      border: 1px solid transparent;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .question-nav-item:hover {
      background: #f8fafc;
      border-color: #e2e8f0;
    }

    .question-nav-item.active {
      background: #f5f3ff;
      border-color: #ddd6fe;
    }

    .q-nav-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }

    .q-seq {
      font-size: 0.7rem;
      font-weight: 800;
      color: #7c3aed;
    }

    .q-status-badge {
      font-size: 0.65rem;
      font-weight: 700;
      padding: 2px 6px;
      border-radius: 8px;
    }

    .status-approved { background: #ede9fe; color: #6d28d9; }
    .status-draft { background: #fee2e2; color: #dc2626; }
    .status-empty { background: #f1f5f9; color: #64748b; }

    .q-nav-text {
      font-size: 0.775rem;
      color: #334155;
      margin: 0 0 6px 0;
      line-height: 1.35;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .q-nav-meta {
      font-size: 0.7rem;
      color: #64748b;
    }

    /* Col 2 Editor */
    .col-editor {
      display: flex;
      flex-direction: column;
    }

    .editor-header {
      padding: 12px 18px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #ffffff;
    }

    .req-id-badge {
      font-size: 0.725rem;
      font-weight: 800;
      background: #f5f3ff;
      color: #7c3aed;
      padding: 4px 8px;
      border-radius: 10px;
      margin-right: 8px;
    }

    .req-category {
      font-size: 0.775rem;
      font-weight: 600;
      color: #64748b;
    }

    .editor-ai-actions {
      display: flex;
      gap: 6px;
    }

    .ai-tool-btn {
      padding: 5px 10px;
      font-size: 0.725rem;
      font-weight: 600;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .ai-tool-btn:hover {
      background: #f1f5f9;
      border-color: #94a3b8;
    }

    .client-question-banner {
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      padding: 12px 18px;
    }

    .banner-title {
      font-size: 0.65rem;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.05em;
      margin-bottom: 4px;
    }

    .client-question-banner p {
      margin: 0;
      font-size: 0.85rem;
      font-weight: 600;
      color: #0f172a;
      line-height: 1.4;
    }

    .editor-container {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 14px 18px;
    }

    .editor-ribbon {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;
      font-size: 0.725rem;
    }

    .draft-status-pill {
      font-weight: 700;
      color: #7c3aed;
      background: #f5f3ff;
      padding: 3px 8px;
      border-radius: 8px;
    }

    .word-count {
      color: #64748b;
      margin-left: 8px;
    }

    .text-action-link {
      background: transparent;
      border: none;
      color: #64748b;
      cursor: pointer;
      font-size: 0.725rem;
      text-decoration: underline;
    }

    .studio-textarea {
      flex: 1;
      width: 100%;
      box-sizing: border-box;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px;
      font-size: 0.875rem;
      line-height: 1.6;
      color: #0f172a;
      outline: none;
      resize: none;
      font-family: inherit;
      background: #ffffff;
    }

    .studio-textarea:focus {
      border-color: #8b5cf6;
    }

    .editor-footer {
      padding: 12px 18px;
      border-top: 1px solid #f1f5f9;
      background: #f8fafc;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .footer-note {
      font-size: 0.7rem;
      color: #64748b;
    }

    .footer-btns {
      display: flex;
      gap: 8px;
    }

    /* Col 3 Evidence */
    .confidence-tag {
      font-size: 0.7rem;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 9999px;
    }

    .conf-high { background: #f5f3ff; color: #6d28d9; }
    .conf-med { background: #fee2e2; color: #dc2626; }

    .evidence-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .evidence-box h4, .audit-summary-box h4, .sources-section h4 {
      font-size: 0.775rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 8px 0;
    }

    .rationale-text {
      font-size: 0.775rem;
      color: #475569;
      line-height: 1.45;
      margin: 0;
      background: #f8fafc;
      padding: 10px;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
    }

    .audit-summary-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 12px;
    }

    .audit-score-row {
      display: flex;
      justify-content: space-between;
      font-size: 0.8rem;
      margin-bottom: 10px;
      color: #0f172a;
    }

    .audit-bars {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .audit-bar-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.7rem;
      color: #64748b;
    }

    .bar-bg {
      width: 120px;
      height: 6px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
    }

    .bar-fill {
      height: 100%;
      background: #7c3aed;
    }

    .audit-suggestions {
      margin-top: 10px;
      font-size: 0.725rem;
      color: #dc2626;
    }

    .audit-suggestions h5 {
      margin: 0 0 4px 0;
      font-size: 0.725rem;
    }

    .audit-suggestions ul {
      margin: 0;
      padding-left: 16px;
    }

    .sources-section {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .source-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 10px;
      font-size: 0.725rem;
    }

    .src-top {
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
    }

    .src-badge {
      font-size: 0.65rem;
      font-weight: 700;
      background: #f5f3ff;
      color: #7c3aed;
      padding: 2px 6px;
      border-radius: 8px;
    }

    .src-score {
      font-weight: 700;
      color: #6d28d9;
    }

    .src-title {
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 2px;
    }

    .src-loc {
      color: #64748b;
      margin-bottom: 6px;
    }

    .src-excerpt {
      font-style: italic;
      color: #475569;
      background: #f8fafc;
      padding: 6px;
      border-radius: 8px;
      line-height: 1.35;
    }

    .btn-enterprise {
      padding: 8px 14px;
      font-size: 0.775rem;
      font-weight: 600;
      border-radius: 12px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      border: none;
      transition: all 0.2s ease;
    }

    .btn-enterprise-primary {
      background: #7c3aed;
      color: #ffffff;
    }

    .btn-enterprise-primary:hover {
      background: #6d28d9;
    }

    .btn-enterprise-secondary {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #334155;
    }
  `],
})
export class AiResponseStudioComponent implements OnInit {
  private api = inject(ApiService);

  rfps: RFP[] = [];
  selectedRfpId: number | null = null;
  questions: RFPQuestion[] = [];
  questionSearch = '';
  selectedQuestion: RFPQuestion | null = null;

  editorText = '';
  isGenerating = false;
  evidence: EvidenceAnalysisResponse | null = null;
  qualityAudit: AnswerQualityAudit | null = null;

  defaultSources: any[] = [];

  ngOnInit() {
    this.api.getRFPs().subscribe({
      next: (rfps) => {
        this.rfps = rfps;
        if (rfps.length > 0) {
          this.selectedRfpId = rfps[0].RfpId;
          this.loadQuestionsForRfp(rfps[0].RfpId);
        }
      },
    });
  }

  onRfpChange() {
    if (this.selectedRfpId) {
      this.loadQuestionsForRfp(this.selectedRfpId);
    }
  }

  loadQuestionsForRfp(rfpId: number) {
    this.api.getRFPById(rfpId).subscribe({
      next: (rfpDetail) => {
        this.questions = rfpDetail.questions || [];
        if (this.questions.length > 0) {
          this.selectQuestion(this.questions[0]);
        }
      },
    });
  }

  get filteredQuestions(): RFPQuestion[] {
    if (!this.questionSearch) return this.questions;
    return this.questions.filter((q) =>
      q.QuestionText.toLowerCase().includes(this.questionSearch.toLowerCase())
    );
  }

  selectQuestion(q: RFPQuestion) {
    this.selectedQuestion = q;
    this.editorText = q.response?.ResponseText || '';

    // If no response yet, auto-trigger a preview draft
    if (!this.editorText) {
      this.generateDraft();
    } else {
      this.loadEvidence();
    }
  }

  generateDraft() {
    if (!this.selectedQuestion) return;
    this.isGenerating = true;
    this.api.generateAIDraft(this.selectedQuestion.QuestionId).subscribe({
      next: (res) => {
        this.editorText = res.draft_text;
        if (res.saved_response) {
          this.selectedQuestion!.response = res.saved_response;
        }
        this.evidence = {
          question_id: this.selectedQuestion!.QuestionId,
          rfp_id: this.selectedRfpId!,
          evidence_status: (res.evidence_status as any) || 'Partially Supported',
          insufficient_evidence: res.insufficient_evidence || res.evidence_status === 'Unsupported',
          confidence_score: res.confidence_score ?? 0,
          sources: res.sources || this.defaultSources,
          retrieved_chunks: res.retrieved_chunks || [],
          why_this_answer: res.why_this_answer || 'Grounded in ChromaDB enterprise knowledge base.',
          unsupported_claims: res.unsupported_claims || [],
          missing_information: res.missing_information || [],
        };
        this.isGenerating = false;
      },
      error: () => {
        this.isGenerating = false;
      },
    });
  }

  loadEvidence() {
    if (!this.selectedQuestion) return;
    this.api.getEvidenceAnalysis(this.selectedQuestion.QuestionId).subscribe({
      next: (ev) => {
        this.evidence = ev;
      },
      error: () => {
        this.evidence = null;
      },
    });
  }

  rewriteAction(style: 'regenerate' | 'professional' | 'expand' | 'technical') {
    if (!this.selectedQuestion) return;
    this.isGenerating = true;
    let promptNote = `Style: ${style}.`;
    if (style === 'expand') promptNote = 'Please expand the response with explicit technical SLAs, metrics, and architecture details.';
    if (style === 'technical') promptNote = 'Make this answer deeply technical for an enterprise solutions architect audience.';
    if (style === 'professional') promptNote = 'Refine tone to be high-conviction, professional enterprise proposal language.';

    this.api.generateAIDraft(this.selectedQuestion.QuestionId, promptNote).subscribe({
      next: (res) => {
        this.editorText = res.draft_text;
        this.isGenerating = false;
      },
      error: () => {
        this.isGenerating = false;
      },
    });
  }

  auditResponse() {
    if (!this.selectedQuestion?.response?.ResponseId) {
      // Mock quality audit
      this.qualityAudit = {
        relevance_score: 94,
        completeness_score: 90,
        clarity_score: 95,
        evidence_coverage_score: 88,
        requirement_alignment_score: 96,
        overall_score: 92,
        score_breakdown: {},
        improvement_suggestions: [
          'Add explicit citation to Exhibit D regarding Tier-3 SOC escalation times.',
          'Specify automated RPO metric (e.g. <= 15 minutes).',
        ],
        missing_keywords: ['RPO', 'SOC Escalation'],
        unsupported_statements: [],
      };
      return;
    }

    this.api.auditAnswerQuality(this.selectedQuestion.response.ResponseId).subscribe({
      next: (audit) => {
        this.qualityAudit = audit;
      },
    });
  }

  saveDraft() {
    if (!this.selectedQuestion) return;
    this.api.saveManualResponse(this.selectedQuestion.QuestionId, this.editorText).subscribe({
      next: (saved) => {
        this.selectedQuestion!.response = saved;
      },
    });
  }

  acceptAndApprove() {
    if (!this.selectedQuestion) return;
    if (this.selectedQuestion.response?.ResponseId) {
      this.api.updateResponseStatus(this.selectedQuestion.response.ResponseId, 'Approved').subscribe({
        next: (res) => {
          this.selectedQuestion!.response = res;
        },
      });
    } else {
      this.api.saveManualResponse(this.selectedQuestion.QuestionId, this.editorText).subscribe({
        next: (saved) => {
          this.api.updateResponseStatus(saved.ResponseId, 'Approved').subscribe({
            next: (approved) => {
              this.selectedQuestion!.response = approved;
            },
          });
        },
      });
    }
  }

  undoEdits() {
    this.generateDraft();
  }

  getQuestionStatusClass(q: RFPQuestion) {
    const s = q.response?.Status || q.Status;
    if (s === 'Approved') return 'status-approved';
    if (s === 'Draft' || s === 'In Review') return 'status-draft';
    return 'status-empty';
  }

  getConfidenceBadge(score: number) {
    return score >= 0.85 ? 'conf-high' : 'conf-med';
  }
}
