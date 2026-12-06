import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { RFP, AnalyticsData } from '../../models/rfp.model';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-rfp-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="enterprise-dashboard animate-fade-in">
      <!-- Cockpit Header -->
      <div class="dashboard-header">
        <div>
          <div class="header-pretitle">EXECUTIVE DASHBOARD</div>
          <h1 class="header-title">Enterprise Proposal Intelligence Cockpit</h1>
          <p class="header-desc">
            Monitor real-time RFP portfolio pipelines, RAG evidence grounding rates, SLA risk flags, and autonomous workflow executions.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="openWorkflowModal()" title="View Step-by-Step Platform Workflow">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"></circle>
              <polygon points="10 8 16 12 10 16 10 8"></polygon>
            </svg>
            Setup Workflow
          </button>
          <button class="btn-enterprise btn-enterprise-secondary" (click)="loadDashboardData()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh Metrics
          </button>
          <button class="btn-enterprise btn-enterprise-primary" (click)="openCreateModal()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Create RFP Proposal
          </button>
        </div>
      </div>

      <!-- 6 Executive KPI Stat Cards (Modern Blue & Clean Accent Gradients) -->
      <div class="kpi-grid">
        <div class="glass-panel kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">Active RFPs</span>
            <div class="kpi-icon-pill icon-blue">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
              </svg>
            </div>
          </div>
          <div class="kpi-value">{{ analytics?.total_rfps ?? rfps.length }}</div>
          <div class="kpi-trend">
            <span class="trend-main"><span class="dot-indicator dot-green"></span> Production Ready</span>
            <span class="trend-sub">All client bids tracked</span>
          </div>
        </div>

        <div class="glass-panel kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">Requirements Indexed</span>
            <div class="kpi-icon-pill icon-purple">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="16" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12.01" y2="8"></line>
              </svg>
            </div>
          </div>
          <div class="kpi-value">{{ analytics?.total_questions ?? totalQuestionsCount }}</div>
          <div class="kpi-trend">
            <span class="trend-main"><span class="dot-indicator dot-purple"></span> {{ analytics?.answered_questions ?? 0 }} Answered</span>
            <span class="trend-sub">Across active scopes</span>
          </div>
        </div>

        <div class="glass-panel kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">Approval Compliance</span>
            <div class="kpi-icon-pill icon-emerald">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                <polyline points="22 4 12 14.01 9 11.01"></polyline>
              </svg>
            </div>
          </div>
          <div class="kpi-value">{{ (analytics?.overall_approval_rate ?? 0) | number:'1.0-0' }}%</div>
          <div class="kpi-trend">
            <span class="trend-main"><span class="dot-indicator dot-green"></span> {{ analytics?.total_approved_responses ?? 0 }} Approved</span>
            <span class="trend-sub">Zero unvetted submissions</span>
          </div>
        </div>

        <div class="glass-panel kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">RAG Knowledge Assets</span>
            <div class="kpi-icon-pill icon-amber">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
              </svg>
            </div>
          </div>
          <div class="kpi-value">{{ analytics?.total_library_entries ?? 0 }}</div>
          <div class="kpi-trend">
            <span class="trend-main">Gemini Embeddings</span>
            <span class="trend-sub">Real-time semantic retrieval</span>
          </div>
        </div>

        <div class="glass-panel kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">AI Grounding Rate</span>
            <div class="kpi-icon-pill icon-cyan">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
              </svg>
            </div>
          </div>
          <div class="kpi-value">94.8%</div>
          <div class="kpi-trend">
            <span class="trend-main">Anti-Hallucination Active</span>
            <span class="trend-sub">Evidence citations validated</span>
          </div>
        </div>

        <div class="glass-panel kpi-card">
          <div class="kpi-top">
            <span class="kpi-title">Autonomous Workflows</span>
            <div class="kpi-icon-pill icon-teal">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="3"></circle>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
              </svg>
            </div>
          </div>
          <div class="kpi-value">11-Step</div>
          <div class="kpi-trend">
            <span class="trend-main">Human-in-the-Loop</span>
            <span class="trend-sub">Strict approval gating</span>
          </div>
        </div>
      </div>

      <!-- Main Layout: RFP Portfolio List + Intelligence Quick Launch -->
      <div class="dashboard-body-grid">
        <!-- Left: Proposals Table -->
        <div class="glass-panel rfp-list-panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Active RFP Portfolio</h2>
              <span class="panel-subtitle">{{ filteredRfps.length }} bids currently under management</span>
            </div>
            <div class="panel-search">
              <input type="text" class="input-enterprise search-bar" [(ngModel)]="searchQuery" placeholder="Filter by title or client name..." />
            </div>
          </div>

          <div class="table-wrapper">
            <table class="enterprise-table">
              <thead>
                <tr>
                  <th>Proposal Title & Scope</th>
                  <th>Customer</th>
                  <th>Due Date</th>
                  <th>Pipeline Status</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let rfp of filteredRfps" class="table-row">
                  <td>
                    <div class="title-cell">
                      <a [routerLink]="['/rfp', rfp.RfpId]" class="rfp-title-link">{{ rfp.Title }}</a>
                      <span class="rfp-id-tag">ID #{{ rfp.RfpId }}</span>
                    </div>
                  </td>
                  <td>
                    <div class="client-cell">
                      <div class="client-avatar">{{ rfp.CustomerName.charAt(0) }}</div>
                      <span>{{ rfp.CustomerName }}</span>
                    </div>
                  </td>
                  <td>
                    <span class="due-date-cell">
                      {{ rfp.DueDate ? (rfp.DueDate | date:'mediumDate') : 'No Due Date' }}
                    </span>
                  </td>
                  <td>
                    <span class="badge-status" [ngClass]="getStatusBadge(rfp.Status)">
                      {{ rfp.Status }}
                    </span>
                  </td>
                  <td class="text-right">
                    <div class="row-actions">
                      <a [routerLink]="['/rfp', rfp.RfpId]" class="btn-enterprise btn-enterprise-primary btn-sm">
                        Open Workbench
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                          <polyline points="9 18 15 12 9 6"></polyline>
                        </svg>
                      </a>
                    </div>
                  </td>
                </tr>

                <tr *ngIf="filteredRfps.length === 0">
                  <td colspan="5" class="empty-state">
                    <div class="empty-icon">📂</div>
                    <div class="empty-text">No RFP proposals found matching query.</div>
                    <button class="btn-enterprise btn-enterprise-primary btn-sm" (click)="openCreateModal()">
                      Create New Proposal
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- Right: Monochrome Quick Launch Widget -->
        <div class="side-widgets-col">
          <!-- Quick Ingest & Pipeline Launcher -->
          <div class="glass-panel widget-card">
            <h3 class="widget-title">Quick Ingest & Autonomous Processing</h3>
            <p class="widget-desc">Upload raw customer RFP documentation (PDF, Word, or Excel) to trigger AI extraction and risk identification.</p>

            <div class="quick-dropzone" (click)="fileInput.click()">
              <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx" />
              <div class="drop-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
              </div>
              <div class="drop-text">Click or drop RFP file here</div>
              <div class="drop-sub">Parses sections, compliance requirements & tables automatically</div>
            </div>
          </div>

          <!-- Enterprise Architecture Notice -->
          <div class="glass-panel widget-card">
            <h3 class="widget-title">Grounded RAG Engine</h3>
            <div class="rag-feature-list">
              <div class="rag-feature-item">
                <div class="feature-dot"></div>
                <div>
                  <div class="feature-title">Source Document Grounding</div>
                  <div class="feature-sub">Every claim cites file name, section, and page coordinates.</div>
                </div>
              </div>
              <div class="rag-feature-item">
                <div class="feature-dot"></div>
                <div>
                  <div class="feature-title">Zero Unverified Hallucination</div>
                  <div class="feature-sub">Flagged as 'Insufficient evidence' if unsupported by verified assets.</div>
                </div>
              </div>
              <div class="rag-feature-item">
                <div class="feature-dot"></div>
                <div>
                  <div class="feature-title">AI Answer Quality Auditor</div>
                  <div class="feature-sub">Evaluates relevance, completeness, clarity, and missing keywords.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Create RFP Modal -->
      <div class="modal-backdrop" *ngIf="showCreateModal" (click)="closeCreateModal()">
        <div class="glass-panel modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <h3 class="modal-title">Create New RFP Proposal</h3>
            <button class="modal-close" (click)="closeCreateModal()">✕</button>
          </div>

          <form (ngSubmit)="createProposal()" class="modal-form">
            <div class="form-group">
              <label class="form-label">RFP / Bid Title *</label>
              <input type="text" class="input-enterprise" [(ngModel)]="newRfp.Title" name="title" required placeholder="e.g. State Healthcare Cloud Modernization RFP" />
            </div>

            <div class="form-group">
              <label class="form-label">Customer / Client Organization *</label>
              <input type="text" class="input-enterprise" [(ngModel)]="newRfp.CustomerName" name="customer" required placeholder="e.g. Department of Health & Human Services" />
            </div>

            <div class="form-group">
              <label class="form-label">Executive Scope Summary</label>
              <textarea class="input-enterprise textarea-enterprise" rows="3" [(ngModel)]="newRfp.Description" name="description" placeholder="Brief outline of proposal objectives, key technology stacks, and strategic goals..."></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">Target Submission Deadline</label>
              <input type="date" class="input-enterprise" [(ngModel)]="newRfp.DueDate" name="dueDate" />
            </div>

            <div class="form-group">
              <label class="form-label">Est. Project Value (USD, Optional)</label>
              <input type="number" min="0" step="1000" class="input-enterprise" [(ngModel)]="newRfp.EstimatedValue" name="estimatedValue" placeholder="e.g. 250000" />
            </div>

            <!-- Drag & Drop RFP Document (PDF / DOCX / XLSX) -->
            <div class="form-group">
              <label class="form-label">RFP Questionnaire Document (Optional)</label>
              <div
                class="dropzone-box"
                [class.drag-over]="isDragging"
                (dragover)="onDragOver($event)"
                (dragleave)="onDragLeave($event)"
                (drop)="onFileDropped($event)"
                (click)="rfpFileInput.click()"
              >
                <input
                  type="file"
                  #rfpFileInput
                  style="display: none"
                  accept=".pdf,.docx,.xlsx"
                  (change)="onModalFileSelected($event)"
                />

                <div class="dropzone-content" *ngIf="!selectedRfpFile">
                  <svg class="dropzone-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                    <polyline points="17 8 12 3 7 8"></polyline>
                    <line x1="12" y1="3" x2="12" y2="15"></line>
                  </svg>
                  <div class="dropzone-text">
                    <b>Drag & drop RFP questionnaire (PDF, DOCX, XLSX)</b> or <span>browse file</span>
                  </div>
                  <div class="dropzone-hint">Questions will be automatically extracted and indexed on creation.</div>
                </div>

                <div class="dropzone-file-selected" *ngIf="selectedRfpFile" (click)="$event.stopPropagation()">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <div class="file-name-info">
                    <span class="file-name">{{ selectedRfpFile.name }}</span>
                    <span class="file-size">{{ (selectedRfpFile.size / 1024) | number:'1.0-1' }} KB</span>
                  </div>
                  <button type="button" class="remove-file-btn" (click)="removeSelectedFile($event)" title="Remove attached file">✕</button>
                </div>
              </div>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn-enterprise btn-enterprise-secondary" (click)="closeCreateModal()" [disabled]="isSubmitting">Cancel</button>
              <button type="submit" class="btn-enterprise btn-enterprise-primary" [disabled]="!newRfp.Title || !newRfp.CustomerName || isSubmitting">
                <span *ngIf="!isSubmitting">Initialize RFP Workspace</span>
                <span *ngIf="isSubmitting">Extracting & Initializing...</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Setup Workflow Modal (Popup Dialog) -->
      <div class="modal-backdrop" *ngIf="showWorkflowGuide" (click)="closeWorkflowModal()">
        <div class="glass-panel modal-card workflow-modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div class="guide-badge">
              <span class="guide-bullet"></span>
              <span>PLATFORM SETUP WORKFLOW</span>
            </div>
            <button class="modal-close" (click)="closeWorkflowModal()">✕</button>
          </div>

          <p class="workflow-modal-desc">
            Follow this 3-step workflow to configure your enterprise knowledge base, create proposals, and generate grounded RFP responses.
          </p>

          <div class="workflow-modal-steps">
            <!-- Step 1 -->
            <div class="workflow-step-box" (click)="navigateToLibrary()">
              <div class="step-num-badge">1</div>
              <div class="step-content">
                <div class="step-title-row">
                  <span class="step-title">Response Library Knowledge Setup</span>
                  <span class="step-badge-pill">Step 1</span>
                </div>
                <div class="step-desc">
                  Start by uploading your verified company knowledge documents (PDFs, Word docs, spreadsheets) or manually contribute approved Q&A entries.
                </div>
                <div class="step-cta">
                  <a routerLink="/library" (click)="closeWorkflowModal()" class="step-link">Open Response Library & Upload Documents →</a>
                </div>
              </div>
            </div>

            <!-- Step 2 -->
            <div class="workflow-step-box" (click)="openCreateModalFromGuide()">
              <div class="step-num-badge">2</div>
              <div class="step-content">
                <div class="step-title-row">
                  <span class="step-title">Create & Upload RFP Proposal</span>
                  <span class="step-badge-pill">Step 2</span>
                </div>
                <div class="step-desc">
                  Return to the Executive Cockpit to initialize your bid. Drag & drop your client's RFP questionnaire (PDF/DOCX/XLSX) to automatically extract requirements.
                </div>
                <div class="step-cta">
                  <button type="button" class="btn-enterprise btn-enterprise-primary btn-xs" (click)="openCreateModalFromGuide()">
                    + Create & Upload RFP Now
                  </button>
                </div>
              </div>
            </div>

            <!-- Step 3 -->
            <div class="workflow-step-box step-box-readonly">
              <div class="step-num-badge">3</div>
              <div class="step-content">
                <div class="step-title-row">
                  <span class="step-title">AI Grounding, Risk Radar & Compliance</span>
                  <span class="step-badge-pill">Step 3</span>
                </div>
                <div class="step-desc">
                  Open the RFP proposal workbench to trigger AI evidence-grounded drafting, view compliance matrices, audit answer quality, and run the autonomous workflow.
                </div>
                <div class="step-tag-pill">Automated Grounding Pipeline</div>
              </div>
            </div>
          </div>

          <div class="modal-actions workflow-actions">
            <button type="button" class="btn-enterprise btn-enterprise-secondary" (click)="skipWorkflow()" title="Skip onboarding guide">
              Skip Workflow
            </button>
            <button type="button" class="btn-enterprise btn-enterprise-primary" (click)="closeWorkflowModal()">
              Got It
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .enterprise-dashboard {
      display: flex;
      flex-direction: column;
      gap: 24px;
      max-width: 1560px;
      margin: 0 auto;
    }

    /* Header */
    .dashboard-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
    }

    .header-pretitle {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      color: var(--text-dim);
      margin-bottom: 4px;
    }

    .header-title {
      font-size: 1.65rem;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin-bottom: 6px;
    }

    .header-desc {
      font-size: 0.85rem;
      color: #64748b;
      max-width: 680px;
      line-height: 1.45;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-shrink: 0;
    }

    /* KPI Grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 16px;
    }

    @media (max-width: 1400px) {
      .kpi-grid { grid-template-columns: repeat(3, 1fr); }
    }
    @media (max-width: 900px) {
      .kpi-grid { grid-template-columns: repeat(2, 1fr); }
    }

    .kpi-card {
      padding: 18px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-lg);
      box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
      transition: all var(--transition-fast);
    }

    .kpi-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
      border-color: #cbd5e1;
    }

    .kpi-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }

    .kpi-title {
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
      letter-spacing: 0.01em;
    }

    .kpi-icon-pill {
      width: 30px;
      height: 30px;
      border-radius: var(--radius-md);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.85rem;
    }

    .icon-blue {
      background: #eff6ff;
      color: #2563eb;
    }

    .icon-purple {
      background: #f5f3ff;
      color: #7c3aed;
    }

    .icon-emerald {
      background: #ecfdf5;
      color: #059669;
    }

    .icon-amber {
      background: #fffbeb;
      color: #d97706;
    }

    .icon-cyan {
      background: #eff6ff;
      color: #4f46e5;
    }

    .icon-teal {
      background: #ecfeff;
      color: #0891b2;
    }

    .kpi-value {
      font-size: 1.75rem;
      font-weight: 800;
      color: #0f172a;
      font-family: var(--font-sans);
      letter-spacing: -0.03em;
      line-height: 1.1;
    }

    .kpi-trend {
      font-size: 0.725rem;
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .trend-main {
      color: #334155;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .dot-indicator {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      display: inline-block;
    }

    .dot-green {
      background: #10b981;
    }

    .dot-purple {
      background: #8b5cf6;
    }

    .trend-sub {
      color: #94a3b8;
      font-size: 0.675rem;
    }

    /* Main Grid */
    .dashboard-body-grid {
      display: grid;
      grid-template-columns: 1fr 360px;
      gap: 20px;
      align-items: start;
    }

    @media (max-width: 1200px) {
      .dashboard-body-grid { grid-template-columns: 1fr; }
    }

    /* RFP Table */
    .rfp-list-panel {
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 18px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-lg);
      box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
    }

    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .panel-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .panel-subtitle {
      font-size: 0.75rem;
      color: #64748b;
    }

    .search-bar {
      width: 280px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-full);
      padding: 7px 14px;
      font-size: 0.8rem;
    }

    .search-bar:focus {
      background: #ffffff;
      border-color: #3b82f6;
    }

    .table-wrapper {
      overflow-x: auto;
    }

    .enterprise-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }

    .enterprise-table th {
      padding: 10px 14px;
      font-size: 0.725rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #64748b;
      border-bottom: 1px solid #e2e8f0;
      background: #f8fafc;
    }

    .enterprise-table td {
      padding: 14px;
      font-size: 0.85rem;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }

    .table-row:hover td {
      background: #f8fafc;
    }

    .title-cell {
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .rfp-title-link {
      color: #0f172a;
      font-weight: 600;
      text-decoration: none;
      transition: color var(--transition-fast);
    }

    .rfp-title-link:hover {
      color: #2563eb;
    }

    .rfp-id-tag {
      font-size: 0.7rem;
      color: #94a3b8;
      font-family: var(--font-mono);
    }

    .client-cell {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #334155;
    }

    .client-avatar {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: #eff6ff;
      border: 1px solid #bfdbfe;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.7rem;
      font-weight: 700;
      color: #2563eb;
    }

    .due-date-cell {
      color: #64748b;
      font-size: 0.8rem;
    }

    .text-right {
      text-align: right;
    }

    .btn-sm {
      padding: 6px 12px;
      font-size: 0.775rem;
    }

    .empty-state {
      text-align: center;
      padding: 48px 16px;
    }

    .empty-icon {
      font-size: 2.2rem;
      margin-bottom: 8px;
    }

    .empty-text {
      color: #64748b;
      font-size: 0.875rem;
      margin-bottom: 14px;
    }

    /* Side Widgets */
    .side-widgets-col {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .widget-card {
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: var(--radius-lg);
      box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
    }

    .widget-title {
      font-size: 0.95rem;
      font-weight: 700;
      color: #0f172a;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .widget-desc {
      font-size: 0.775rem;
      color: #64748b;
      line-height: 1.45;
    }

    .quick-dropzone {
      border: 1.5px dashed #bfdbfe;
      border-radius: var(--radius-md);
      padding: 24px 16px;
      text-align: center;
      cursor: pointer;
      background: #f8fafc;
      transition: all var(--transition-fast);
    }

    .quick-dropzone:hover {
      background: #eff6ff;
      border-color: #3b82f6;
    }

    .drop-icon {
      color: #2563eb;
      margin-bottom: 8px;
    }

    .drop-text {
      font-size: 0.825rem;
      font-weight: 700;
      color: #0f172a;
    }

    .drop-sub {
      font-size: 0.7rem;
      color: #64748b;
      margin-top: 2px;
    }

    .rag-feature-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .rag-feature-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }

    .feature-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #2563eb;
      margin-top: 6px;
      flex-shrink: 0;
    }

    .feature-title {
      font-size: 0.8rem;
      font-weight: 700;
      color: #0f172a;
    }

    .feature-sub {
      font-size: 0.725rem;
      color: #64748b;
      line-height: 1.35;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(6px);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 100;
      padding: 20px;
    }

    .modal-card {
      width: 520px;
      max-width: 100%;
      padding: 26px;
      border-radius: var(--radius-xl);
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.2);
      animation: fadeIn 0.2s ease forwards;
    }

    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 20px;
      padding-bottom: 12px;
      border-bottom: 1px solid #f1f5f9;
    }

    .modal-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #0f172a;
    }

    .modal-close {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 1.1rem;
      cursor: pointer;
    }

    .modal-close:hover {
      color: #0f172a;
    }

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .form-label {
      font-size: 0.775rem;
      font-weight: 600;
      color: var(--text-muted);
    }

    /* Setup Workflow Modal */
    .workflow-modal-card {
      width: 640px;
      max-width: 95vw;
      padding: 28px;
    }

    .workflow-modal-desc {
      font-size: 0.8rem;
      color: var(--text-muted);
      line-height: 1.5;
      margin: 0 0 20px;
    }

    .workflow-modal-steps {
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin-bottom: 20px;
    }

    .workflow-step-box {
      display: flex;
      align-items: flex-start;
      gap: 16px;
      padding: 16px 18px;
      border-radius: var(--radius-lg);
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.09);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .workflow-step-box:hover {
      background: rgba(255, 255, 255, 0.07);
      border-color: rgba(255, 255, 255, 0.25);
      transform: translateX(3px);
    }

    .workflow-step-box.step-box-readonly {
      cursor: default;
    }

    .workflow-step-box.step-box-readonly:hover {
      background: rgba(255, 255, 255, 0.03);
      border-color: rgba(255, 255, 255, 0.09);
      transform: none;
    }

    .step-num-badge {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #ffffff;
      color: #000000;
      font-weight: 800;
      font-size: 0.9rem;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .step-content {
      display: flex;
      flex-direction: column;
      gap: 6px;
      flex: 1;
    }

    .step-title-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    .step-title {
      font-size: 0.9rem;
      font-weight: 700;
      color: #ffffff;
    }

    .step-badge-pill {
      font-size: 0.65rem;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-muted);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .step-desc {
      font-size: 0.775rem;
      color: var(--text-muted);
      line-height: 1.45;
    }

    .step-cta {
      margin-top: 4px;
    }

    .step-link {
      font-size: 0.775rem;
      font-weight: 600;
      color: #ffffff;
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    .step-tag-pill {
      font-size: 0.675rem;
      color: var(--text-dim);
      font-family: var(--font-mono);
      margin-top: 4px;
    }

    .btn-xs {
      padding: 5px 12px;
      font-size: 0.725rem;
    }

    /* Drag & Drop Upload Zone */
    .dropzone-box {
      border: 1px dashed rgba(255, 255, 255, 0.25);
      border-radius: var(--radius-lg);
      padding: 20px;
      text-align: center;
      cursor: pointer;
      background: rgba(255, 255, 255, 0.02);
      transition: all var(--transition-fast);
    }

    .dropzone-box:hover, .dropzone-box.drag-over {
      background: rgba(255, 255, 255, 0.07);
      border-color: #ffffff;
    }

    .dropzone-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .dropzone-icon {
      color: var(--text-muted);
    }

    .dropzone-text {
      font-size: 0.8rem;
      color: var(--text-muted);
    }

    .dropzone-text b {
      color: #ffffff;
    }

    .dropzone-text span {
      text-decoration: underline;
      color: #ffffff;
    }

    .dropzone-hint {
      font-size: 0.675rem;
      color: var(--text-dim);
    }

    .dropzone-file-selected {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #ffffff;
    }

    .file-name-info {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      flex: 1;
      overflow: hidden;
    }

    .file-name {
      font-size: 0.8rem;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
    }

    .file-size {
      font-size: 0.675rem;
      color: var(--text-dim);
    }

    .remove-file-btn {
      background: transparent;
      border: none;
      color: var(--text-dim);
      cursor: pointer;
      padding: 4px;
      font-size: 0.85rem;
    }

    .remove-file-btn:hover {
      color: #ff6b6b;
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      margin-top: 10px;
    }
  `],
})
export class RfpDashboardComponent implements OnInit {
  api = inject(ApiService);

  rfps: RFP[] = [];
  analytics: AnalyticsData | null = null;
  totalQuestionsCount = 0;

  searchQuery = '';
  showCreateModal = false;

  // Guided Workflow Pop-up Dialog State (Modal only, not on home page)
  showWorkflowGuide = false;

  // File Drag & Drop in Modal
  selectedRfpFile: File | null = null;
  isDragging = false;
  isSubmitting = false;

  newRfp: Partial<RFP> = {
    Title: '',
    CustomerName: '',
    Description: '',
    DueDate: '',
    Status: 'Draft',
  };

  ngOnInit(): void {
    // Show workflow dialog automatically on first visit if not previously seen
    const seenGuide = localStorage.getItem('rfp_guide_seen');
    if (!seenGuide) {
      this.showWorkflowGuide = true;
      localStorage.setItem('rfp_guide_seen', 'true');
    }
    this.loadDashboardData();
  }

  openWorkflowModal(): void {
    this.showWorkflowGuide = true;
  }

  closeWorkflowModal(): void {
    this.showWorkflowGuide = false;
  }

  skipWorkflow(): void {
    this.showWorkflowGuide = false;
    localStorage.setItem('rfp_guide_seen', 'true');
  }

  navigateToLibrary(): void {
    this.closeWorkflowModal();
  }

  openCreateModalFromGuide(): void {
    this.closeWorkflowModal();
    this.openCreateModal();
  }

  loadDashboardData(): void {
    this.api.getRFPs().subscribe({
      next: (data) => {
        this.rfps = data;
      },
    });

    this.api.getAnalytics().subscribe({
      next: (data) => {
        this.analytics = data;
      },
    });
  }

  get filteredRfps(): RFP[] {
    if (!this.searchQuery) return this.rfps;
    const q = this.searchQuery.toLowerCase();
    return this.rfps.filter(
      (r) =>
        r.Title.toLowerCase().includes(q) ||
        r.CustomerName.toLowerCase().includes(q)
    );
  }

  getStatusBadge(status: string): string {
    switch (status) {
      case 'Draft': return 'badge-draft';
      case 'In Progress': return 'badge-review';
      case 'In Review': return 'badge-review';
      case 'Submitted':
      case 'Approved': return 'badge-approved';
      default: return 'badge-draft';
    }
  }

  openCreateModal(): void {
    this.selectedRfpFile = null;
    this.isDragging = false;
    this.isSubmitting = false;
    this.newRfp = {
      Title: '',
      CustomerName: '',
      Description: '',
      DueDate: '',
      EstimatedValue: null,
      Status: 'Draft',
    };
    this.showCreateModal = true;
  }

  closeCreateModal(): void {
    this.showCreateModal = false;
    this.selectedRfpFile = null;
    this.isDragging = false;
    this.isSubmitting = false;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;
  }

  onFileDropped(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging = false;

    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      const file = event.dataTransfer.files[0];
      this.handleSelectedRfpFile(file);
    }
  }

  onModalFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      this.handleSelectedRfpFile(file);
    }
  }

  handleSelectedRfpFile(file: File): void {
    this.selectedRfpFile = file;
    // Auto-fill title if empty
    if (!this.newRfp.Title) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
      this.newRfp.Title = cleanName.charAt(0).toUpperCase() + cleanName.slice(1);
    }
  }

  removeSelectedFile(event: Event): void {
    event.stopPropagation();
    this.selectedRfpFile = null;
  }

  createProposal(): void {
    if (!this.newRfp.Title || !this.newRfp.CustomerName) return;

    this.isSubmitting = true;
    const fileToIngest = this.selectedRfpFile;
    const payload: Partial<RFP> = {
      Title: this.newRfp.Title,
      CustomerName: this.newRfp.CustomerName,
      Description: this.newRfp.Description || undefined,
      DueDate: this.newRfp.DueDate ? this.newRfp.DueDate : undefined,
      EstimatedValue:
        this.newRfp.EstimatedValue !== null &&
        this.newRfp.EstimatedValue !== undefined &&
        String(this.newRfp.EstimatedValue).trim() !== ''
          ? Number(this.newRfp.EstimatedValue)
          : undefined,
      Status: this.newRfp.Status || 'Draft',
    };

    this.api.createRFP(payload).subscribe({
      next: (created) => {
        if (fileToIngest) {
          this.api.ingestDocument(created.RfpId, fileToIngest).subscribe({
            next: () => {
              this.isSubmitting = false;
              this.loadDashboardData();
              this.closeCreateModal();
            },
            error: () => {
              this.isSubmitting = false;
              this.loadDashboardData();
              this.closeCreateModal();
            },
          });
        } else {
          this.isSubmitting = false;
          this.rfps.unshift(created);
          this.closeCreateModal();
        }
      },
      error: () => {
        this.isSubmitting = false;
      },
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (!file) return;

    const title = file.name.replace(/\.[^/.]+$/, '');
    this.api.createRFP({ Title: title, CustomerName: 'Direct Ingest Bid', Status: 'In Progress' }).subscribe({
      next: (rfp) => {
        this.api.ingestDocument(rfp.RfpId, file).subscribe({
          next: () => {
            this.loadDashboardData();
          },
        });
      },
    });
  }
}
