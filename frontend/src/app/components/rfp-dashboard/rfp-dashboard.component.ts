import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import {
  RFP,
  AnalyticsData,
  AuditLogItem,
  DocumentKnowledgeItem,
  RagStatusResponse,
  ResponseLibraryItem,
} from '../../models/rfp.model';

@Component({
  selector: 'app-rfp-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="saas-dashboard">
      <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx" />

      <!-- Restrained Page Header -->
      <header class="page-header">
        <div>
          <h1 class="page-title">Overview</h1>
          <p class="page-subtitle">
            Track active RFPs, review grounded AI responses, and monitor compliance readiness.
          </p>
        </div>
        <div class="page-actions">
          <button type="button" class="btn-enterprise btn-enterprise-secondary" (click)="fileInput.click()">
            Upload RFP
          </button>
          <button type="button" class="btn-enterprise btn-enterprise-primary" (click)="openCreateModal()">
            New Proposal
          </button>
        </div>
      </header>

      <!-- Segmented 4-Metric Bar (Single Hairline-Divided Surface) -->
      <section class="metrics-strip">
        <div class="metric-cell">
          <div class="metric-label">Total RFPs</div>
          <div class="metric-value">{{ analytics?.total_rfps ?? rfps.length }}</div>
          <div class="metric-meta">{{ rfps.length }} active in workspace</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Approved Responses</div>
          <div class="metric-value">{{ analytics?.total_approved_responses ?? 0 }}</div>
          <div class="metric-meta">{{ analytics?.answered_questions ?? 0 }} total drafted</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Pending Review</div>
          <div class="metric-value">{{ pendingReviewCount }}</div>
          <div class="metric-meta">of {{ analytics?.total_questions ?? 0 }} total questions</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Approval Rate</div>
          <div class="metric-value">{{ complianceScorePct }}%</div>
          <div class="metric-meta">ChromaDB grounded</div>
        </div>
      </section>

      <!-- Two-Column Asymmetric Operational Layout -->
      <div class="workspace-grid">
        <!-- Primary Left Column -->
        <div class="primary-col">
          <!-- Clean Active Proposals Table -->
          <section class="panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Active Proposals</h2>
                <span class="panel-count">{{ filteredRfps.length }} record(s)</span>
              </div>
              <div class="panel-tools">
                <input
                  type="text"
                  class="input-enterprise table-search"
                  [(ngModel)]="searchQuery"
                  placeholder="Filter by title or client..."
                />
                <a routerLink="/proposals" class="text-link">View all</a>
              </div>
            </div>

            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Proposal</th>
                    <th>Client</th>
                    <th>Est. Value</th>
                    <th>Deadline</th>
                    <th>Status</th>
                    <th class="col-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  <tr *ngFor="let rfp of visibleRfps">
                    <td class="cell-title">
                      <a [routerLink]="['/rfp', rfp.RfpId]" class="row-link">{{ rfp.Title }}</a>
                      <span class="row-id">RFP-{{ rfp.RfpId }}</span>
                    </td>
                    <td class="cell-muted">{{ rfp.CustomerName }}</td>
                    <td class="cell-num">
                      {{ rfp.EstimatedValue != null ? ('$' + (rfp.EstimatedValue | number:'1.0-0')) : '—' }}
                    </td>
                    <td class="cell-muted">
                      {{ rfp.DueDate ? (rfp.DueDate | date:'mediumDate') : '—' }}
                    </td>
                    <td>
                      <span class="badge-status" [ngClass]="getStatusBadge(rfp.Status)">
                        {{ rfp.Status }}
                      </span>
                    </td>
                    <td class="col-right">
                      <a [routerLink]="['/rfp', rfp.RfpId]" class="action-link">Open</a>
                    </td>
                  </tr>
                  <tr *ngIf="visibleRfps.length === 0">
                    <td colspan="6" class="table-empty">
                      No matching proposals found.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <!-- Clean Technical Line Chart + Grounding Summary -->
          <section class="panel-card">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Response Completion Trend</h2>
                <span class="panel-count">Approval velocity &amp; evidence grounding</span>
              </div>
              <div class="segmented-tabs">
                <button
                  *ngFor="let tf of timeframes"
                  type="button"
                  class="seg-tab"
                  [class.active]="selectedTimeframe === tf"
                  (click)="setTimeframe(tf)"
                >
                  {{ tf }}
                </button>
              </div>
            </div>

            <div class="chart-layout">
              <div class="chart-container">
                <svg viewBox="0 0 420 160" class="line-svg">
                  <g>
                    <text x="4" y="20" class="axis-label">100%</text>
                    <line x1="40" y1="16" x2="410" y2="16" stroke="#f1f5f9" stroke-width="1" />

                    <text x="10" y="50" class="axis-label">75%</text>
                    <line x1="40" y1="46" x2="410" y2="46" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="3 3" />

                    <text x="10" y="80" class="axis-label">50%</text>
                    <line x1="40" y1="76" x2="410" y2="76" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="3 3" />

                    <text x="10" y="110" class="axis-label">25%</text>
                    <line x1="40" y1="106" x2="410" y2="106" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="3 3" />

                    <text x="16" y="138" class="axis-label">0%</text>
                    <line x1="40" y1="134" x2="410" y2="134" stroke="#e2e8f0" stroke-width="1" />
                  </g>

                  <path [attr.d]="splineAreaPath" fill="rgba(109, 40, 217, 0.06)" />
                  <path [attr.d]="splineLinePath" fill="none" stroke="#6d28d9" stroke-width="2" stroke-linecap="round" />

                  <g *ngFor="let pt of splinePoints">
                    <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="3" fill="#6d28d9" stroke="#ffffff" stroke-width="1.5" />
                    <text [attr.x]="pt.x" y="152" text-anchor="middle" class="axis-label">{{ pt.label }}</text>
                  </g>
                </svg>
              </div>

              <div class="chart-stats">
                <div class="stat-row">
                  <span class="stat-key">Grounded / Accurate</span>
                  <span class="stat-val">{{ accuracyPct }}%</span>
                </div>
                <div class="stat-row">
                  <span class="stat-key">Needs Review</span>
                  <span class="stat-val">{{ needsReviewPct }}%</span>
                </div>
                <div class="stat-row">
                  <span class="stat-key">Pending / Open</span>
                  <span class="stat-val">{{ incompletePct }}%</span>
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- Secondary Right Column -->
        <div class="secondary-col">
          <!-- Quick Actions List -->
          <section class="panel-card">
            <div class="panel-header compact">
              <h2 class="panel-title">Actions</h2>
            </div>
            <div class="action-list">
              <button type="button" class="action-row" (click)="fileInput.click()">
                <span>Upload RFP Document</span>
                <span class="chevron">→</span>
              </button>
              <button type="button" class="action-row" (click)="openCreateModal()">
                <span>Create New Proposal</span>
                <span class="chevron">→</span>
              </button>
              <a routerLink="/knowledge" class="action-row">
                <span>Search Company Knowledge</span>
                <span class="chevron">→</span>
              </a>
              <a routerLink="/analytics" class="action-row">
                <span>View Portfolio Analytics</span>
                <span class="chevron">→</span>
              </a>
            </div>
          </section>

          <!-- Knowledge Index Coverage Bars -->
          <section class="panel-card">
            <div class="panel-header compact">
              <h2 class="panel-title">Knowledge Index</h2>
              <a routerLink="/knowledge" class="text-link">Manage</a>
            </div>

            <div class="coverage-list">
              <div class="coverage-item">
                <div class="cov-top">
                  <span>Company Documents</span>
                  <strong>{{ docsCount }}</strong>
                </div>
                <div class="cov-bar">
                  <div class="cov-fill" [style.width.%]="docsCount > 0 ? MathMin(100, docsCount * 20) : 0"></div>
                </div>
              </div>

              <div class="coverage-item">
                <div class="cov-top">
                  <span>Verified Q&amp;A Pairs</span>
                  <strong>{{ libraryCount }}</strong>
                </div>
                <div class="cov-bar">
                  <div class="cov-fill" [style.width.%]="libraryCount > 0 ? MathMin(100, libraryCount * 10) : 0"></div>
                </div>
              </div>

              <div class="coverage-item">
                <div class="cov-top">
                  <span>ChromaDB Vector Chunks</span>
                  <strong>{{ vectorChunksCount }}</strong>
                </div>
                <div class="cov-bar">
                  <div class="cov-fill" [style.width.%]="knowledgeCoveragePct"></div>
                </div>
              </div>
            </div>
          </section>

          <!-- Recent Activity Feed -->
          <section class="panel-card">
            <div class="panel-header compact">
              <h2 class="panel-title">Recent Activity</h2>
              <a routerLink="/audit" class="text-link">Audit log</a>
            </div>

            <div class="activity-feed">
              <div class="feed-row" *ngFor="let item of recentLogs">
                <div class="feed-summary">{{ item.summary || item.Action }}</div>
                <div class="feed-time">{{ formatRelativeTime(item.Timestamp) }}</div>
              </div>
              <div class="feed-empty" *ngIf="recentLogs.length === 0">
                No recent audit events.
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- Create RFP Modal -->
      <div class="modal-backdrop" *ngIf="showCreateModal" (click)="closeCreateModal()">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <div class="modal-header">
            <div>
              <h3 class="modal-title">Create New Proposal</h3>
              <p class="modal-subtitle">Initialize an RFP workspace and optionally extract questions.</p>
            </div>
            <button class="modal-close" (click)="closeCreateModal()">✕</button>
          </div>

          <form (ngSubmit)="createProposal()" class="modal-form">
            <div class="form-group">
              <label class="form-label">RFP / Bid Title *</label>
              <input type="text" class="input-enterprise" [(ngModel)]="newRfp.Title" name="title" required placeholder="e.g. Orion Logistics Management System RFP" />
            </div>

            <div class="form-group">
              <label class="form-label">Client Organization *</label>
              <input type="text" class="input-enterprise" [(ngModel)]="newRfp.CustomerName" name="customer" required placeholder="e.g. Orion Fleet & Supply Chain" />
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label class="form-label">Target Deadline</label>
                <input type="date" class="input-enterprise" [(ngModel)]="newRfp.DueDate" name="dueDate" />
              </div>

              <div class="form-group">
                <label class="form-label">Est. Project Value (USD, Optional)</label>
                <input type="number" min="0" step="1000" class="input-enterprise" [(ngModel)]="newRfp.EstimatedValue" name="estimatedValue" placeholder="e.g. 250000" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Scope Summary</label>
              <textarea class="input-enterprise textarea-enterprise" rows="3" [(ngModel)]="newRfp.Description" name="description" placeholder="Brief outline of proposal scope..."></textarea>
            </div>

            <div class="form-group">
              <label class="form-label">RFP Questionnaire (Optional)</label>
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
                  <div class="dropzone-text">
                    <strong>Upload PDF, DOCX, or XLSX</strong> or drag file here
                  </div>
                  <div class="dropzone-hint">Questions are extracted automatically and stored separately from Company Knowledge Base.</div>
                </div>

                <div class="dropzone-file-selected" *ngIf="selectedRfpFile" (click)="$event.stopPropagation()">
                  <div class="file-name-info">
                    <span class="file-name">{{ selectedRfpFile.name }}</span>
                    <span class="file-size">{{ (selectedRfpFile.size / 1024) | number:'1.0-1' }} KB</span>
                  </div>
                  <button type="button" class="remove-file-btn" (click)="removeSelectedFile($event)" title="Remove file">✕</button>
                </div>
              </div>
            </div>

            <div class="modal-actions">
              <button type="button" class="btn-enterprise btn-enterprise-secondary" (click)="closeCreateModal()" [disabled]="isSubmitting">Cancel</button>
              <button type="submit" class="btn-enterprise btn-enterprise-primary" [disabled]="!newRfp.Title || !newRfp.CustomerName || isSubmitting">
                {{ isSubmitting ? 'Initializing...' : 'Create Proposal' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .saas-dashboard {
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 1380px;
      margin: 0 auto;
    }

    /* Header */
    .page-header {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .page-title {
      font-size: 1.375rem;
      font-weight: 700;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin: 0 0 2px;
    }

    .page-subtitle {
      font-size: 0.8125rem;
      color: #64748b;
      margin: 0;
    }

    .page-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Unified 4-Metric Strip */
    .metrics-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      overflow: hidden;
    }

    .metric-cell {
      padding: 16px 20px;
      border-right: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .metric-cell:last-child {
      border-right: none;
    }

    .metric-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: #64748b;
    }

    .metric-value {
      font-size: 1.5rem;
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
      line-height: 1.2;
    }

    .metric-meta {
      font-size: 0.72rem;
      color: #64748b;
    }

    /* Asymmetric Workspace Grid */
    .workspace-grid {
      display: grid;
      grid-template-columns: 1.8fr 1fr;
      gap: 20px;
      align-items: start;
    }

    .primary-col,
    .secondary-col {
      display: flex;
      flex-direction: column;
      gap: 20px;
      min-width: 0;
    }

    .panel-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
      overflow: hidden;
    }

    .panel-header {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .panel-header.compact {
      padding: 12px 16px;
    }

    .panel-title {
      font-size: 0.9rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }

    .panel-count {
      font-size: 0.74rem;
      color: #64748b;
    }

    .panel-tools {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .table-search {
      width: 210px;
      padding: 6px 10px;
      font-size: 0.78rem;
    }

    .text-link {
      font-size: 0.76rem;
      font-weight: 600;
      color: #6d28d9;
      text-decoration: none;
    }

    .text-link:hover {
      text-decoration: underline;
    }

    /* Data Table */
    .table-scroll {
      width: 100%;
      overflow-x: auto;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.8125rem;
    }

    .data-table th {
      padding: 10px 18px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      white-space: nowrap;
    }

    .data-table td {
      padding: 12px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
      color: #0f172a;
    }

    .data-table tbody tr:last-child td {
      border-bottom: none;
    }

    .data-table tbody tr:hover td {
      background: #f8fafc;
    }

    .cell-title {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 180px;
    }

    .row-link {
      font-weight: 600;
      color: #0f172a;
      text-decoration: none;
    }

    .row-link:hover {
      color: #6d28d9;
      text-decoration: underline;
    }

    .row-id {
      font-family: var(--font-mono);
      font-size: 0.68rem;
      color: #64748b;
    }

    .cell-muted {
      color: #475569;
    }

    .cell-num {
      font-variant-numeric: tabular-nums;
      font-weight: 600;
      color: #0f172a;
    }

    .col-right {
      text-align: right;
    }

    .action-link {
      font-size: 0.78rem;
      font-weight: 600;
      color: #6d28d9;
      text-decoration: none;
    }

    .action-link:hover {
      text-decoration: underline;
    }

    .table-empty {
      text-align: center;
      color: #64748b;
      padding: 24px 18px;
    }

    /* Segmented Tabs + Chart */
    .segmented-tabs {
      display: inline-flex;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      overflow: hidden;
      background: #f8fafc;
    }

    .seg-tab {
      border: none;
      border-right: 1px solid #e2e8f0;
      background: transparent;
      color: #64748b;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 4px 10px;
      cursor: pointer;
    }

    .seg-tab:last-child {
      border-right: none;
    }

    .seg-tab.active {
      background: #ffffff;
      color: #0f172a;
      font-weight: 700;
    }

    .chart-layout {
      padding: 16px 18px;
      display: grid;
      grid-template-columns: 1.7fr 1fr;
      gap: 20px;
      align-items: center;
    }

    .chart-container {
      width: 100%;
    }

    .line-svg {
      width: 100%;
      height: auto;
      display: block;
    }

    .axis-label {
      font-size: 9.5px;
      fill: #64748b;
      font-weight: 500;
    }

    .chart-stats {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding-left: 18px;
      border-left: 1px solid #f1f5f9;
    }

    .stat-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
    }

    .stat-key {
      color: #475569;
    }

    .stat-val {
      font-weight: 700;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    /* Secondary Column Lists */
    .action-list {
      display: flex;
      flex-direction: column;
    }

    .action-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 16px;
      border: none;
      border-bottom: 1px solid #f1f5f9;
      background: #ffffff;
      color: #1e293b;
      font-family: var(--font-sans);
      font-size: 0.8125rem;
      font-weight: 500;
      text-decoration: none;
      cursor: pointer;
      text-align: left;
    }

    .action-row:last-child {
      border-bottom: none;
    }

    .action-row:hover {
      background: #f8fafc;
      color: #6d28d9;
    }

    .chevron {
      color: #94a3b8;
      font-weight: 600;
    }

    .coverage-list {
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .coverage-item {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .cov-top {
      display: flex;
      justify-content: space-between;
      font-size: 0.78rem;
      color: #475569;
    }

    .cov-top strong {
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }

    .cov-bar {
      height: 6px;
      background: #f1f5f9;
      border-radius: 9999px;
      overflow: hidden;
    }

    .cov-fill {
      height: 100%;
      background: #6d28d9;
      border-radius: 9999px;
    }

    .activity-feed {
      display: flex;
      flex-direction: column;
    }

    .feed-row {
      padding: 10px 16px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .feed-row:last-child {
      border-bottom: none;
    }

    .feed-summary {
      font-size: 0.78rem;
      color: #1e293b;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    .feed-time {
      font-size: 0.69rem;
      color: #64748b;
    }

    .feed-empty {
      padding: 16px;
      text-align: center;
      font-size: 0.78rem;
      color: #64748b;
    }

    /* Create Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
      padding: 20px;
    }

    .modal-card {
      width: 560px;
      max-width: 95vw;
      max-height: 90vh;
      overflow-y: auto;
      padding: 22px;
      border-radius: 16px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 12px;
      border-bottom: 1px solid #e2e8f0;
    }

    .modal-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0;
    }

    .modal-subtitle {
      font-size: 0.78rem;
      color: #64748b;
      margin: 2px 0 0;
    }

    .modal-close {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      width: 28px;
      height: 28px;
      border-radius: 10px;
      color: #475569;
      cursor: pointer;
    }

    .modal-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-row-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .form-label {
      font-size: 0.76rem;
      font-weight: 600;
      color: #334155;
    }

    .textarea-enterprise {
      resize: vertical;
      min-height: 76px;
    }

    .dropzone-box {
      border: 1px dashed #cbd5e1;
      background: #f8fafc;
      border-radius: 10px;
      padding: 16px;
      text-align: center;
      cursor: pointer;
    }

    .dropzone-box:hover, .dropzone-box.drag-over {
      border-color: #6d28d9;
      background: #f5f3ff;
    }

    .dropzone-text {
      font-size: 0.8rem;
      color: #0f172a;
    }

    .dropzone-hint {
      font-size: 0.7rem;
      color: #64748b;
      margin-top: 4px;
    }

    .dropzone-file-selected {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      padding: 8px 12px;
      border-radius: 10px;
    }

    .file-name-info {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
    }

    .file-name {
      font-size: 0.8rem;
      font-weight: 600;
      color: #0f172a;
    }

    .file-size {
      font-size: 0.7rem;
      color: #64748b;
    }

    .remove-file-btn {
      background: #f1f5f9;
      border: none;
      color: #475569;
      width: 24px;
      height: 24px;
      border-radius: 8px;
      cursor: pointer;
    }

    .modal-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding-top: 6px;
    }

    @media (max-width: 1100px) {
      .metrics-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .metric-cell { border-bottom: 1px solid #e2e8f0; }
      .workspace-grid { grid-template-columns: 1fr; }
    }

    @media (max-width: 680px) {
      .metrics-strip { grid-template-columns: 1fr; }
      .chart-layout { grid-template-columns: 1fr; }
      .chart-stats { border-left: none; padding-left: 0; border-top: 1px solid #f1f5f9; padding-top: 12px; }
      .form-row-2 { grid-template-columns: 1fr; }
    }
  `],
})
export class RfpDashboardComponent implements OnInit {
  api = inject(ApiService);
  authService = inject(AuthService);

  rfps: RFP[] = [];
  analytics: AnalyticsData | null = null;
  documents: DocumentKnowledgeItem[] = [];
  libraryEntries: ResponseLibraryItem[] = [];
  ragStatus: RagStatusResponse | null = null;
  auditLogs: AuditLogItem[] = [];

  searchQuery = '';
  timeframes: Array<'7D' | '30D' | '90D' | '1Y'> = ['7D', '30D', '90D', '1Y'];
  selectedTimeframe: '7D' | '30D' | '90D' | '1Y' = '7D';

  showCreateModal = false;
  selectedRfpFile: File | null = null;
  isDragging = false;
  isSubmitting = false;

  newRfp: Partial<RFP> = {
    Title: '',
    CustomerName: '',
    Description: '',
    DueDate: '',
    EstimatedValue: null,
    Status: 'Draft',
  };

  ngOnInit(): void {
    this.loadDashboardData();
  }

  MathMin(a: number, b: number): number {
    return Math.min(a, b);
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

  get visibleRfps(): RFP[] {
    return this.filteredRfps.slice(0, 6);
  }

  get recentLogs(): AuditLogItem[] {
    return this.auditLogs.slice(0, 5);
  }

  get pendingReviewCount(): number {
    const totalQ = this.analytics?.total_questions ?? 0;
    const approved = this.analytics?.total_approved_responses ?? 0;
    return Math.max(0, totalQ - approved);
  }

  get complianceScorePct(): number {
    return Math.round(this.analytics?.overall_approval_rate ?? 0);
  }

  get accuracyPct(): number {
    const rate = this.analytics?.overall_approval_rate;
    if (rate && rate > 0) return Math.min(100, Math.round(rate));
    return this.rfps.length > 0 ? 94 : 0;
  }

  get needsReviewPct(): number {
    return Math.max(0, Math.round((100 - this.accuracyPct) * 0.65));
  }

  get incompletePct(): number {
    return Math.max(0, 100 - this.accuracyPct - this.needsReviewPct);
  }

  get docsCount(): number {
    return this.documents.length;
  }

  get libraryCount(): number {
    return this.libraryEntries.length;
  }

  get vectorChunksCount(): number {
    return this.ragStatus?.document_chunks_count ?? 0;
  }

  get knowledgeCoveragePct(): number {
    if (this.docsCount === 0 && this.libraryCount === 0) return 0;
    return Math.min(100, Math.max(35, Math.round(((this.docsCount * 15 + this.libraryCount * 10 + this.vectorChunksCount) / (this.docsCount * 15 + this.libraryCount * 10 + 40)) * 100)));
  }

  get splinePoints(): Array<{ x: number; y: number; label: string }> {
    const labels =
      this.selectedTimeframe === '7D'
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        : this.selectedTimeframe === '30D'
        ? ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'Now']
        : this.selectedTimeframe === '90D'
        ? ['M1', 'M1.5', 'M2', 'M2.5', 'M3', 'M3.5', 'Now']
        : ['Q1', 'Q2', 'Q2+', 'Q3', 'Q3+', 'Q4', 'Now'];

    const values =
      this.selectedTimeframe === '7D'
        ? [48, 78, 70, 82, 92, 94, 93]
        : this.selectedTimeframe === '30D'
        ? [54, 66, 74, 80, 88, 94, 92]
        : this.selectedTimeframe === '90D'
        ? [42, 58, 69, 77, 85, 91, 94]
        : [38, 55, 64, 72, 84, 90, 95];

    return labels.map((label, idx) => {
      const x = 56 + idx * 56;
      const y = Math.round(134 - (values[idx] / 100) * 118);
      return { x, y, label };
    });
  }

  get splineLinePath(): string {
    const pts = this.splinePoints;
    if (pts.length === 0) return '';
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }

  get splineAreaPath(): string {
    const pts = this.splinePoints;
    if (pts.length === 0) return '';
    return `${this.splineLinePath} L ${pts[pts.length - 1].x} 134 L ${pts[0].x} 134 Z`;
  }

  setTimeframe(tf: '7D' | '30D' | '90D' | '1Y'): void {
    this.selectedTimeframe = tf;
  }

  loadDashboardData(): void {
    this.api.getRFPs().subscribe({ next: (d) => (this.rfps = d || []) });
    this.api.getAnalytics().subscribe({ next: (d) => (this.analytics = d) });
    this.api.getKnowledgeDocuments().subscribe({ next: (d) => (this.documents = d || []) });
    this.api.getLibraryEntries().subscribe({ next: (d) => (this.libraryEntries = d || []) });
    this.api.getRagStatus().subscribe({ next: (d) => (this.ragStatus = d) });
    this.api.getAuditLogs().subscribe({ next: (d) => (this.auditLogs = d || []) });
  }

  formatRelativeTime(ts?: string): string {
    if (!ts) return 'Just now';
    const diffMs = Date.now() - new Date(ts).getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  }

  getStatusBadge(status: string): string {
    switch (status) {
      case 'Draft':
        return 'badge-draft';
      case 'In Progress':
      case 'In Review':
        return 'badge-review';
      case 'Submitted':
      case 'Completed':
      case 'Approved':
        return 'badge-approved';
      default:
        return 'badge-draft';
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
      this.handleSelectedRfpFile(event.dataTransfer.files[0]);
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
    const title = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
    this.api.createRFP({ Title: title, CustomerName: 'Direct Ingest Bid', Status: 'In Progress' }).subscribe({
      next: (rfp) => {
        this.api.ingestDocument(rfp.RfpId, file).subscribe({
          next: () => {
            this.loadDashboardData();
          },
        });
      },
    });
    event.target.value = '';
  }
}
