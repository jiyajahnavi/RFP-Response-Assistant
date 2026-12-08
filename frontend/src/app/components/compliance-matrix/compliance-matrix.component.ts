import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { RFP, ComplianceAssessment } from '../../models/rfp.model';

@Component({
  selector: 'app-compliance-matrix',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="compliance-page animate-fade-in">
      <!-- Header -->
      <div class="compliance-header">
        <div>
          <div class="header-pretitle">AI & KNOWLEDGE AUDITING</div>
          <h1 class="header-title">Enterprise Compliance Matrix</h1>
          <p class="header-desc">
            Autonomous requirement shredder and audit matrix. Cross-references mandatory legal clauses, certifications, SLA thresholds, and technical specifications against verified company records.
          </p>
        </div>
        <div class="header-actions">
          <div class="rfp-selector">
            <label>Select Project:</label>
            <select [(ngModel)]="selectedRfpId" (change)="loadCompliance()">
              <option *ngFor="let rfp of rfps" [value]="rfp.RfpId">
                RFP-{{ rfp.RfpId }}: {{ rfp.Title | slice:0:32 }}...
              </option>
            </select>
          </div>
          <button class="btn-enterprise btn-enterprise-secondary" (click)="loadCompliance()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Re-Audit Matrix
          </button>
        </div>
      </div>

      <!-- Compliance KPI Cards -->
      <div class="kpi-banner-grid">
        <div class="kpi-compliance-score">
          <div class="score-circle">
            <span class="score-num">{{ overallScore }}%</span>
            <span class="score-sub">COMPLIANT</span>
          </div>
          <div class="score-detail">
            <h3>Overall Compliance Readiness</h3>
            <p>Calculated from verified evidence citations and zero disqualifying clauses.</p>
          </div>
        </div>

        <div class="kpi-mini-card">
          <span class="mini-num color-green">{{ compliantCount }}</span>
          <span class="mini-label">Compliant Clauses</span>
        </div>
        <div class="kpi-mini-card">
          <span class="mini-num color-blue">{{ coveredCount }}</span>
          <span class="mini-label">Covered with Policies</span>
        </div>
        <div class="kpi-mini-card">
          <span class="mini-num color-amber">{{ verifyCount }}</span>
          <span class="mini-label">Needs Human Verification</span>
        </div>
        <div class="kpi-mini-card">
          <span class="mini-num color-red">{{ missingCount }}</span>
          <span class="mini-label">Missing Evidence / Gaps</span>
        </div>
      </div>

      <!-- Filters & Search Toolbar -->
      <div class="matrix-controls">
        <div class="search-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" [(ngModel)]="searchQuery" placeholder="Search requirement, citation, or evidence source..." />
        </div>

        <div class="filter-group">
          <span class="filter-label">Category:</span>
          <button class="pill-btn" [class.active]="categoryFilter === 'ALL'" (click)="categoryFilter = 'ALL'">All</button>
          <button class="pill-btn" [class.active]="categoryFilter === 'Mandatory'" (click)="categoryFilter = 'Mandatory'">Mandatory</button>
          <button class="pill-btn" [class.active]="categoryFilter === 'Technical'" (click)="categoryFilter = 'Technical'">Technical</button>
          <button class="pill-btn" [class.active]="categoryFilter === 'Commercial'" (click)="categoryFilter = 'Commercial'">Commercial</button>
          <button class="pill-btn" [class.active]="categoryFilter === 'Legal'" (click)="categoryFilter = 'Legal'">Legal</button>
          <button class="pill-btn" [class.active]="categoryFilter === 'Eligibility'" (click)="categoryFilter = 'Eligibility'">Eligibility</button>
        </div>

        <div class="filter-group">
          <span class="filter-label">Status:</span>
          <select [(ngModel)]="statusFilter" class="status-select">
            <option value="ALL">All Statuses</option>
            <option value="Compliant">Compliant</option>
            <option value="Covered">Covered</option>
            <option value="Verify">Needs Verification</option>
            <option value="Missing">Missing Evidence</option>
          </select>
        </div>
      </div>

      <!-- Compliance Matrix Table -->
      <div class="matrix-table-panel">
        <table class="compliance-table">
          <colgroup>
            <col style="width: 104px;" />
            <col style="width: 29%;" />
            <col style="width: 16%;" />
            <col style="width: 120px;" />
            <col style="width: 22%;" />
            <col style="width: 148px;" />
            <col style="width: 96px;" />
          </colgroup>
          <thead>
            <tr>
              <th>Req ID</th>
              <th>Requirement & Scope</th>
              <th>Category</th>
              <th>Tender Response</th>
              <th>Verified Evidence Source</th>
              <th>Compliance Status</th>
              <th style="text-align: right;">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let item of filteredItems">
              <td>
                <span class="req-id">{{ item.RequirementId || item.RequirementIdStr || ('REQ-' + item.AssessmentId) }}</span>
              </td>
              <td>
                <div class="req-desc">{{ item.RequirementDescription }}</div>
                <div class="req-sub" *ngIf="item.Notes">{{ item.Notes }}</div>
              </td>
              <td>
                <span class="type-badge" [ngClass]="(item.Category || 'general').toLowerCase().split(' ')[0]">
                  {{ item.Category || 'General' }}
                </span>
              </td>
              <td>
                <span class="response-pill">
                  {{ item.ComplianceStatus === 'Non-Compliant' ? 'No' : item.ComplianceStatus === 'Partially Compliant' ? 'Partial' : 'Yes' }}
                </span>
              </td>
              <td>
                <div class="evidence-cell">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                  </svg>
                  <span>{{ item.EvidenceSource || 'Standard Architecture Blueprint.pdf' }}</span>
                </div>
              </td>
              <td>
                <span class="status-badge" [ngClass]="getStatusClass(item.ComplianceStatus)">
                  {{ item.ComplianceStatus }}
                </span>
              </td>
              <td style="text-align: right;">
                <button class="btn-verify" (click)="toggleComplianceStatus(item)">
                  Update
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .compliance-page {
      padding: 0;
      color: #0f172a;
    }

    .compliance-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 24px;
    }

    .header-pretitle {
      font-size: 0.725rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: #7c3aed;
      margin-bottom: 4px;
    }

    .header-title {
      font-size: 1.5rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px 0;
    }

    .header-desc {
      font-size: 0.85rem;
      color: #64748b;
      max-width: 720px;
      margin: 0;
    }

    .header-actions {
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

    .rfp-selector select, .status-select {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 6px 12px;
      font-size: 0.8rem;
      color: #0f172a;
      outline: none;
    }

    /* KPI Banner */
    .kpi-banner-grid {
      display: grid;
      grid-template-columns: 300px repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .kpi-compliance-score {
      background: #ffffff;
      color: #0f172a;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 16px 20px;
      display: flex;
      align-items: center;
      gap: 16px;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
    }

    .score-circle {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      width: 60px;
      height: 60px;
      border-radius: 12px;
      background: #f5f3ff;
      border: 1px solid #ddd6fe;
      color: #6d28d9;
      flex-shrink: 0;
    }

    .score-num {
      font-size: 1.25rem;
      font-weight: 800;
      line-height: 1;
    }

    .score-sub {
      font-size: 0.55rem;
      font-weight: 700;
      letter-spacing: 0.05em;
    }

    .score-detail h3 {
      font-size: 0.92rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 4px 0;
    }

    .score-detail p {
      font-size: 0.74rem;
      margin: 0;
      color: #64748b;
      line-height: 1.35;
    }

    .kpi-mini-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .mini-num {
      font-size: 1.65rem;
      font-weight: 800;
      margin-bottom: 4px;
    }

    .mini-label {
      font-size: 0.725rem;
      color: #64748b;
      font-weight: 600;
    }

    .color-green { color: #6d28d9; }
    .color-blue { color: #7c3aed; }
    .color-amber { color: #d97706; }
    .color-red { color: #d97706; }

    /* Controls */
    .matrix-controls {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      margin-bottom: 20px;
      flex-wrap: wrap;
    }

    .search-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 7px 12px;
      width: 280px;
      color: #64748b;
    }

    .search-box input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      font-size: 0.8rem;
    }

    .filter-group {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .filter-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: #64748b;
    }

    .pill-btn {
      padding: 6px 12px;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #475569;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .pill-btn.active, .pill-btn:hover {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }

    /* Table */
    .matrix-table-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow-x: auto;
      overflow-y: hidden;
      max-width: 100%;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .compliance-table {
      width: 100%;
      min-width: 1020px;
      table-layout: fixed;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.825rem;
    }

    .compliance-table th {
      padding: 12px 18px;
      background: #f8fafc;
      color: #475569;
      font-weight: 700;
      border-bottom: 1px solid #e2e8f0;
      text-transform: uppercase;
      font-size: 0.7rem;
      letter-spacing: 0.04em;
    }

    .compliance-table th {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      border-right: 1px solid #f1f5f9;
      box-sizing: border-box;
    }

    .compliance-table td {
      padding: 14px 16px;
      border-bottom: 1px solid #f1f5f9;
      border-right: 1px solid #f1f5f9;
      vertical-align: top;
      min-width: 0;
      overflow-wrap: anywhere;
      word-break: break-word;
      box-sizing: border-box;
    }

    .compliance-table th:last-child,
    .compliance-table td:last-child {
      border-right: none;
    }

    .compliance-table .req-id,
    .compliance-table .req-desc,
    .compliance-table .req-sub {
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
    }

    .compliance-table .type-badge {
      display: inline-block;
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
      line-height: 1.35;
      background: #f1f5f9;
      color: #334155;
      border: 1px solid #cbd5e1;
      padding: 4px 10px;
      border-radius: 10px;
      font-size: 0.72rem;
      font-weight: 600;
    }

    .compliance-table .evidence-cell {
      display: flex;
      align-items: flex-start;
      gap: 6px;
      min-width: 0;
      max-width: 100%;
    }

    .compliance-table .evidence-cell svg {
      flex-shrink: 0;
      margin-top: 2px;
    }

    .compliance-table .evidence-cell span {
      min-width: 0;
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
      word-break: break-word;
      line-height: 1.4;
    }

    .compliance-table .status-badge,
    .compliance-table .response-pill {
      display: inline-flex;
      max-width: 100%;
      white-space: normal;
      text-align: center;
      line-height: 1.25;
    }

    .req-id {
      font-weight: 800;
      color: #7c3aed;
      font-size: 0.75rem;
    }

    .req-desc {
      font-weight: 700;
      color: #0f172a;
      line-height: 1.35;
    }

    .req-sub {
      font-size: 0.725rem;
      color: #64748b;
      margin-top: 3px;
    }

    .type-badge {
      display: inline-block;
      font-size: 0.65rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 8px;
    }

    .type-badge.mandatory { background: #fee2e2; color: #dc2626; }
    .type-badge.technical { background: #ede9fe; color: #6d28d9; }
    .type-badge.commercial { background: #ede9fe; color: #6d28d9; }
    .type-badge.legal { background: #fee2e2; color: #dc2626; }
    .type-badge.eligibility { background: #fee2e2; color: #d97706; }

    .response-pill {
      font-size: 0.725rem;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 8px;
      background: #f1f5f9;
      color: #334155;
    }

    .evidence-cell {
      display: flex;
      align-items: center;
      gap: 6px;
      color: #475569;
      font-size: 0.775rem;
    }

    .status-badge {
      display: inline-block;
      font-size: 0.7rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 9999px;
    }

    .status-compliant { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
    .status-partial { background: #fffbeb; color: #d97706; border: 1px solid #fde68a; }
    .status-noncompliant { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
    .status-review { background: #f5f3ff; color: #7c3aed; border: 1px solid #ddd6fe; }

    .btn-verify {
      background: transparent;
      border: 1px solid #cbd5e1;
      padding: 4px 10px;
      border-radius: 10px;
      font-size: 0.725rem;
      font-weight: 600;
      color: #334155;
      cursor: pointer;
    }

    .btn-verify:hover {
      background: #f8fafc;
      border-color: #94a3b8;
    }

    .btn-enterprise {
      padding: 8px 14px;
      font-size: 0.775rem;
      font-weight: 600;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
    }
  `],
})
export class ComplianceMatrixComponent implements OnInit {
  private api = inject(ApiService);

  rfps: RFP[] = [];
  selectedRfpId: number | null = null;
  complianceItems: ComplianceAssessment[] = [];

  searchQuery = '';
  categoryFilter = 'ALL';
  statusFilter = 'ALL';

  ngOnInit() {
    this.api.getRFPs().subscribe({
      next: (rfps) => {
        this.rfps = rfps;
        if (rfps.length > 0) {
          this.selectedRfpId = rfps[0].RfpId;
          this.loadCompliance();
        }
      },
    });
  }

  loadCompliance() {
    if (!this.selectedRfpId) {
      this.complianceItems = [];
      return;
    }
    this.api.getComplianceMatrix(this.selectedRfpId).subscribe({
      next: (items) => {
        this.complianceItems = items || [];
      },
      error: () => {
        this.complianceItems = [];
      },
    });
  }

  get overallScore(): number {
    if (this.complianceItems.length === 0) return 0;
    const compliant = this.complianceItems.filter(
      (i) => i.ComplianceStatus === 'Compliant' || i.ComplianceStatus === 'Covered'
    ).length;
    return Math.round((compliant / this.complianceItems.length) * 100);
  }

  get compliantCount() {
    return this.complianceItems.filter((i) => i.ComplianceStatus === 'Compliant').length;
  }

  get coveredCount() {
    return this.complianceItems.filter((i) => i.ComplianceStatus === 'Covered' || i.ComplianceStatus === 'Needs Review').length;
  }

  get verifyCount() {
    return this.complianceItems.filter((i) => i.ComplianceStatus === 'Partially Compliant' || i.ComplianceStatus === 'Needs Review').length;
  }

  get missingCount() {
    return this.complianceItems.filter((i) => i.ComplianceStatus === 'Non-Compliant').length;
  }

  get filteredItems(): ComplianceAssessment[] {
    return this.complianceItems.filter((item) => {
      const reqId = (item.RequirementId || item.RequirementIdStr || '').toLowerCase();
      const cat = (item.Category || 'general').toLowerCase();
      const q = this.searchQuery.toLowerCase();
      const matchSearch =
        !this.searchQuery ||
        (item.RequirementDescription || '').toLowerCase().includes(q) ||
        reqId.includes(q) ||
        (item.EvidenceSource && item.EvidenceSource.toLowerCase().includes(q));

      const matchCategory =
        this.categoryFilter === 'ALL' || cat === this.categoryFilter.toLowerCase();

      const matchStatus =
        this.statusFilter === 'ALL' ||
        (this.statusFilter === 'Compliant' && item.ComplianceStatus === 'Compliant') ||
        (this.statusFilter === 'Covered' && (item.ComplianceStatus === 'Covered' || item.ComplianceStatus === 'Compliant')) ||
        (this.statusFilter === 'Verify' && (item.ComplianceStatus === 'Partially Compliant' || item.ComplianceStatus === 'Needs Review')) ||
        (this.statusFilter === 'Missing' && item.ComplianceStatus === 'Non-Compliant');

      return matchSearch && matchCategory && matchStatus;
    });
  }

  getStatusClass(status: string) {
    if (status === 'Compliant' || status === 'Covered') return 'status-compliant';
    if (status === 'Partially Compliant') return 'status-partial';
    if (status === 'Non-Compliant') return 'status-noncompliant';
    return 'status-review';
  }

  toggleComplianceStatus(item: ComplianceAssessment) {
    const nextStatus = item.ComplianceStatus === 'Compliant' ? 'Partially Compliant' : 'Compliant';
    item.ComplianceStatus = nextStatus;
    if (item.AssessmentId) {
      this.api.updateComplianceItem(item.AssessmentId, { ComplianceStatus: nextStatus }).subscribe();
    }
  }
}
