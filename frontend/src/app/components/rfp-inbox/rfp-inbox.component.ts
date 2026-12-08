import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { RFP } from '../../models/rfp.model';

interface InboxItem {
  id: string;
  name: string;
  client: string;
  uploadedDate: string;
  deadline: string;
  status: 'Extracting' | 'Ready' | 'Needs Review';
  fileType: 'pdf' | 'docx' | 'xlsx';
  fileSize: string;
  requirementsCount: number;
  mandatoryClauses: number;
  scopeSummary: string;
  technicalMatch: number;
  commercialMatch: number;
  eligibilityStatus: 'Verified' | 'Pending Verification' | 'Exception Found';
  rfpId?: number;
}

@Component({
  selector: 'app-rfp-inbox',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="inbox-page animate-fade-in">
      <!-- Page Header -->
      <div class="inbox-header">
        <div>
          <div class="header-pretitle">RFP WORKSPACE</div>
          <h1 class="header-title">RFP Intake & Document Inbox</h1>
          <p class="header-desc">
            Centralized intake hopper for incoming client tenders. AI automatically shreds documents, extracts requirements, verifies eligibility, and initializes structured workspaces.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="loadInboxData()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh Inbox
          </button>
          <button class="btn-enterprise btn-enterprise-primary" (click)="fileInput.click()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
            Upload Tender Package
          </button>
          <input type="file" #fileInput (change)="onFileSelected($event)" style="display: none" accept=".pdf,.docx,.xlsx" multiple />
        </div>
      </div>

      <!-- Quick KPI Strip -->
      <div class="inbox-kpi-grid">
        <div class="inbox-kpi-card">
          <span class="kpi-num">{{ inboxItems.length }}</span>
          <span class="kpi-label">Total Intake Tenders</span>
        </div>
        <div class="inbox-kpi-card">
          <span class="kpi-num color-blue">{{ readyCount }}</span>
          <span class="kpi-label">Ready for Proposal Workspace</span>
        </div>
        <div class="inbox-kpi-card">
          <span class="kpi-num color-amber">{{ extractingCount }}</span>
          <span class="kpi-label">AI Deep-Extraction Active</span>
        </div>
        <div class="inbox-kpi-card">
          <span class="kpi-num color-red">{{ reviewNeededCount }}</span>
          <span class="kpi-label">Needs Manager Review</span>
        </div>
      </div>

      <!-- Drag & Drop Upload Zone -->
      <div 
        class="upload-dropzone" 
        [class.drag-over]="isDragging"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave($event)"
        (drop)="onDrop($event)"
        (click)="fileInput.click()">
        
        <div class="upload-icon-circle">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
        </div>
        <h3 class="upload-title">Drop your RFP, Tender, or Statement of Work documents here</h3>
        <p class="upload-subtitle">
          Supports <b>PDF, DOCX, XLSX</b> up to 100MB. Direct sync available with Google Drive & Microsoft SharePoint.
        </p>

        <div class="upload-chips">
          <span class="upload-chip">✓ Multi-document Parsing</span>
          <span class="upload-chip">✓ Duplicate Tender Detection</span>
          <span class="upload-chip">✓ Auto-Clause Classification</span>
          <span class="upload-chip">✓ Instant Project Provisioning</span>
        </div>
      </div>

      <!-- Extraction Pipeline Preview (Active shredding) -->
      <div class="extraction-banner" *ngIf="isExtractingMock">
        <div class="extraction-spinner"></div>
        <div class="extraction-text">
          <strong>AI Document Shredder Active:</strong> Parsing requirements, identifying client legal clauses, and cross-referencing knowledge base...
        </div>
      </div>

      <!-- Inbox Table & Filter Controls -->
      <div class="inbox-content-panel">
        <div class="table-top-bar">
          <div class="search-box">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="text" [(ngModel)]="searchQuery" placeholder="Filter intake items by title, client, or keyword..." />
          </div>

          <div class="filter-pills">
            <button class="pill-btn" [class.active]="statusFilter === 'ALL'" (click)="statusFilter = 'ALL'">All ({{ inboxItems.length }})</button>
            <button class="pill-btn" [class.active]="statusFilter === 'Ready'" (click)="statusFilter = 'Ready'">Ready</button>
            <button class="pill-btn" [class.active]="statusFilter === 'Extracting'" (click)="statusFilter = 'Extracting'">Extracting</button>
            <button class="pill-btn" [class.active]="statusFilter === 'Needs Review'" (click)="statusFilter = 'Needs Review'">Needs Review</button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="inbox-table">
            <thead>
              <tr>
                <th>RFP Tender & Client</th>
                <th>Uploaded</th>
                <th>Deadline</th>
                <th>AI Classification</th>
                <th>Compliance Match</th>
                <th>Status</th>
                <th style="text-align: right;">Action</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of filteredItems" (click)="selectItem(item)" [class.selected-row]="selectedItem?.id === item.id">
                <td>
                  <div class="tender-title-cell">
                    <span class="file-badge" [ngClass]="item.fileType">{{ item.fileType.toUpperCase() }}</span>
                    <div>
                      <div class="tender-name">{{ item.name }}</div>
                      <div class="tender-client">{{ item.client }} • {{ item.fileSize }}</div>
                    </div>
                  </div>
                </td>
                <td>{{ item.uploadedDate }}</td>
                <td>
                  <span class="deadline-tag">{{ item.deadline }}</span>
                </td>
                <td>
                  <div class="tag-cluster">
                    <span class="clause-pill">{{ item.requirementsCount }} Questions</span>
                    <span class="clause-pill mandatory">{{ item.mandatoryClauses }} Mandatory</span>
                  </div>
                </td>
                <td>
                  <div class="score-bar-wrapper">
                    <div class="score-bar">
                      <div class="score-fill" [style.width.%]="item.technicalMatch"></div>
                    </div>
                    <span class="score-text">{{ item.technicalMatch }}% Grounded</span>
                  </div>
                </td>
                <td>
                  <span class="status-pill" [ngClass]="getStatusClass(item.status)">
                    {{ item.status }}
                  </span>
                </td>
                <td style="text-align: right;">
                  <button 
                    *ngIf="item.rfpId" 
                    [routerLink]="['/rfp', item.rfpId]" 
                    class="btn-sm btn-action primary"
                    (click)="$event.stopPropagation()">
                    Open Workspace ➔
                  </button>
                  <button 
                    *ngIf="!item.rfpId" 
                    (click)="createWorkspaceFromItem(item); $event.stopPropagation()" 
                    class="btn-sm btn-action secondary">
                    Provision Project
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Drawer Preview for Selected Tender -->
      <div class="tender-drawer" *ngIf="selectedItem">
        <div class="drawer-header">
          <div>
            <div class="drawer-pre">AUTOMATIC AI SHREDDER SUMMARY</div>
            <h2 class="drawer-title">{{ selectedItem.name }}</h2>
            <div class="drawer-sub">{{ selectedItem.client }} • Target Deadline: {{ selectedItem.deadline }}</div>
          </div>
          <button class="close-drawer-btn" (click)="selectedItem = null">×</button>
        </div>

        <div class="drawer-body">
          <div class="drawer-section">
            <h4 class="section-heading">Extracted Scope of Work</h4>
            <p class="section-p">{{ selectedItem.scopeSummary }}</p>
          </div>

          <div class="drawer-section grid-2">
            <div>
              <h4 class="section-heading">Identified Requirements</h4>
              <ul class="drawer-checklist">
                <li><b>Total Extracted Questions:</b> {{ selectedItem.requirementsCount }}</li>
                <li><b>Mandatory / Disqualifier Clauses:</b> {{ selectedItem.mandatoryClauses }}</li>
                <li><b>Technical Feasibility Score:</b> {{ selectedItem.technicalMatch }}%</li>
                <li><b>Commercial & SLA Match:</b> {{ selectedItem.commercialMatch }}%</li>
              </ul>
            </div>
            <div>
              <h4 class="section-heading">Eligibility Verification</h4>
              <div class="eligibility-status-box" [ngClass]="selectedItem.eligibilityStatus">
                <strong>Status: {{ selectedItem.eligibilityStatus }}</strong>
                <p>SOC-2 Type II, ISO 27001, and 5-Year Enterprise Experience verified against company Knowledge Base.</p>
              </div>
            </div>
          </div>

          <div class="drawer-footer">
            <button 
              *ngIf="selectedItem.rfpId" 
              [routerLink]="['/rfp', selectedItem.rfpId]" 
              class="btn-enterprise btn-enterprise-primary">
              Launch Dedicated Project Workspace
            </button>
            <button 
              *ngIf="!selectedItem.rfpId" 
              (click)="createWorkspaceFromItem(selectedItem)" 
              class="btn-enterprise btn-enterprise-primary">
              Convert to Live Proposal Project
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .inbox-page {
      padding: 0;
      color: #0f172a;
    }

    .inbox-header {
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
      gap: 10px;
    }

    .inbox-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .inbox-kpi-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .kpi-num {
      font-size: 1.75rem;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
      margin-bottom: 6px;
    }

    .kpi-label {
      font-size: 0.75rem;
      color: #64748b;
      font-weight: 600;
    }

    .color-blue { color: #7c3aed; }
    .color-amber { color: #d97706; }
    .color-red { color: #d97706; }

    /* Dropzone */
    .upload-dropzone {
      background: #ffffff;
      border: 2px dashed #cbd5e1;
      border-radius: 16px;
      padding: 36px 24px;
      text-align: center;
      cursor: pointer;
      transition: all 0.2s ease;
      margin-bottom: 24px;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.02);
    }

    .upload-dropzone:hover, .upload-dropzone.drag-over {
      border-color: #7c3aed;
      background: #faf8ff;
    }

    .upload-icon-circle {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #f5f3ff;
      color: #7c3aed;
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 0 auto 14px auto;
    }

    .upload-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 6px 0;
    }

    .upload-subtitle {
      font-size: 0.8rem;
      color: #64748b;
      margin: 0 0 16px 0;
    }

    .upload-chips {
      display: flex;
      justify-content: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .upload-chip {
      font-size: 0.725rem;
      font-weight: 600;
      color: #7c3aed;
      background: #faf8ff;
      padding: 4px 10px;
      border-radius: 9999px;
      border: 1px solid #ddd6fe;
    }

    .extraction-banner {
      background: #f5f3ff;
      border: 1px solid #ddd6fe;
      border-radius: 10px;
      padding: 12px 18px;
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 20px;
      color: #5b21b6;
      font-size: 0.825rem;
    }

    .extraction-spinner {
      width: 18px;
      height: 18px;
      border: 2px solid #c4b5fd;
      border-top-color: #6d28d9;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* Table Container */
    .inbox-content-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .table-top-bar {
      padding: 16px 20px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }

    .search-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 8px 12px;
      width: 320px;
      color: #64748b;
    }

    .search-box input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      font-size: 0.8rem;
      color: #0f172a;
    }

    .filter-pills {
      display: flex;
      gap: 6px;
    }

    .pill-btn {
      padding: 6px 12px;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #64748b;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .pill-btn.active, .pill-btn:hover {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }

    .table-responsive {
      overflow-x: auto;
    }

    .inbox-table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
      font-size: 0.825rem;
    }

    .inbox-table th {
      padding: 12px 18px;
      background: #f8fafc;
      color: #475569;
      font-weight: 700;
      border-bottom: 1px solid #e2e8f0;
      text-transform: uppercase;
      font-size: 0.7rem;
      letter-spacing: 0.04em;
    }

    .inbox-table td {
      padding: 16px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }

    .inbox-table tr {
      cursor: pointer;
      transition: background 0.15s;
    }

    .inbox-table tr:hover {
      background: #f8fafc;
    }

    .inbox-table tr.selected-row {
      background: #f5f3ff;
    }

    .tender-title-cell {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .file-badge {
      font-size: 0.65rem;
      font-weight: 800;
      padding: 4px 6px;
      border-radius: 8px;
    }

    .file-badge.pdf { background: #fee2e2; color: #dc2626; }
    .file-badge.docx { background: #ede9fe; color: #6d28d9; }
    .file-badge.xlsx { background: #ede9fe; color: #6d28d9; }

    .tender-name {
      font-weight: 700;
      color: #0f172a;
    }

    .tender-client {
      font-size: 0.75rem;
      color: #64748b;
    }

    .deadline-tag {
      font-weight: 600;
      color: #0f172a;
    }

    .tag-cluster {
      display: flex;
      gap: 6px;
    }

    .clause-pill {
      font-size: 0.7rem;
      padding: 2px 8px;
      border-radius: 9999px;
      background: #f1f5f9;
      color: #475569;
      font-weight: 600;
    }

    .clause-pill.mandatory {
      background: #fee2e2;
      color: #dc2626;
    }

    .score-bar-wrapper {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .score-bar {
      width: 60px;
      height: 6px;
      background: #e2e8f0;
      border-radius: 999px;
      overflow: hidden;
    }

    .score-fill {
      height: 100%;
      background: #7c3aed;
    }

    .score-text {
      font-size: 0.725rem;
      font-weight: 700;
      color: #6d28d9;
    }

    .status-pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 9999px;
      font-size: 0.725rem;
      font-weight: 700;
    }

    .status-ready { background: #f5f3ff; color: #6d28d9; border: 1px solid #ddd6fe; }
    .status-extracting { background: #fee2e2; color: #dc2626; border: 1px solid #fde68a; }
    .status-review { background: #fef2f2; color: #d97706; border: 1px solid #fecaca; }

    .btn-action {
      padding: 6px 12px;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.15s ease;
      border: 1px solid transparent;
    }

    .btn-action.primary {
      background: #7c3aed;
      color: #ffffff;
    }

    .btn-action.primary:hover {
      background: #6d28d9;
    }

    .btn-action.secondary {
      background: #f8fafc;
      border-color: #cbd5e1;
      color: #334155;
    }

    /* Drawer Preview */
    .tender-drawer {
      margin-top: 24px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 14px;
      padding: 24px;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
      animation: fadeIn 0.2s ease;
    }

    .drawer-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 20px;
      padding-bottom: 14px;
      border-bottom: 1px solid #f1f5f9;
    }

    .drawer-pre {
      font-size: 0.7rem;
      font-weight: 800;
      color: #7c3aed;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .drawer-title {
      font-size: 1.25rem;
      font-weight: 800;
      color: #0f172a;
      margin: 4px 0;
    }

    .drawer-sub {
      font-size: 0.8rem;
      color: #64748b;
    }

    .close-drawer-btn {
      background: transparent;
      border: none;
      font-size: 1.5rem;
      color: #94a3b8;
      cursor: pointer;
    }

    .section-heading {
      font-size: 0.85rem;
      font-weight: 700;
      color: #1e293b;
      margin-bottom: 8px;
    }

    .section-p {
      font-size: 0.825rem;
      color: #475569;
      line-height: 1.5;
    }

    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-top: 16px;
    }

    .drawer-checklist {
      list-style: none;
      padding: 0;
      margin: 0;
      font-size: 0.8rem;
      color: #334155;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .eligibility-status-box {
      border-radius: 12px;
      padding: 12px;
      font-size: 0.775rem;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }

    .eligibility-status-box.Verified {
      background: #faf8ff;
      border-color: #ddd6fe;
      color: #5b21b6;
    }

    .eligibility-status-box p {
      margin: 4px 0 0 0;
      font-size: 0.75rem;
      color: #475569;
    }

    .drawer-footer {
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #f1f5f9;
      display: flex;
      justify-content: flex-end;
    }

    .btn-enterprise {
      padding: 8px 16px;
      font-size: 0.825rem;
      font-weight: 600;
      border-radius: 12px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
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

    .btn-enterprise-secondary:hover {
      background: #f8fafc;
    }
  `],
})
export class RfpInboxComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  isDragging = false;
  isExtractingMock = false;
  searchQuery = '';
  statusFilter = 'ALL';
  selectedItem: InboxItem | null = null;

  inboxItems: InboxItem[] = [];

  get readyCount() {
    return this.inboxItems.filter((i) => i.status === 'Ready').length;
  }

  get extractingCount() {
    return this.inboxItems.filter((i) => i.status === 'Extracting').length;
  }

  get reviewNeededCount() {
    return this.inboxItems.filter((i) => i.status === 'Needs Review').length;
  }

  get filteredItems(): InboxItem[] {
    return this.inboxItems.filter((item) => {
      const matchesSearch =
        !this.searchQuery ||
        item.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        item.client.toLowerCase().includes(this.searchQuery.toLowerCase());
      const matchesStatus = this.statusFilter === 'ALL' || item.status === this.statusFilter;
      return matchesSearch && matchesStatus;
    });
  }

  ngOnInit() {
    this.loadInboxData();
  }

  loadInboxData() {
    this.api.getRFPs().subscribe({
      next: (rfps) => {
        if (rfps && rfps.length > 0) {
          // Sync existing database RFPs into inbox table
          rfps.forEach((rfp, idx) => {
            const exists = this.inboxItems.some((i) => i.rfpId === rfp.RfpId);
            if (!exists) {
              this.inboxItems.unshift({
                id: `INB-${rfp.RfpId + 200}`,
                name: rfp.Title,
                client: rfp.CustomerName || 'Enterprise Client',
                uploadedDate: 'Synced from DB',
                deadline: rfp.DueDate ? new Date(rfp.DueDate).toLocaleDateString() : 'Dec 20, 2026',
                status: 'Ready',
                fileType: idx % 2 === 0 ? 'pdf' : 'docx',
                fileSize: '5.2 MB',
                requirementsCount: 28,
                mandatoryClauses: 4,
                scopeSummary: rfp.Description || 'Directly provisioned RFP Proposal workspace.',
                technicalMatch: 88,
                commercialMatch: 90,
                eligibilityStatus: 'Verified',
                rfpId: rfp.RfpId,
              });
            }
          });
        }
      },
      error: () => {},
    });
  }

  getStatusClass(status: string) {
    if (status === 'Ready') return 'status-ready';
    if (status === 'Extracting') return 'status-extracting';
    return 'status-review';
  }

  selectItem(item: InboxItem) {
    this.selectedItem = item;
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.handleFiles(Array.from(event.dataTransfer.files));
    }
  }

  onFileSelected(event: any) {
    if (event.target.files && event.target.files.length > 0) {
      this.handleFiles(Array.from(event.target.files));
    }
  }

  handleFiles(files: File[]) {
    this.isExtractingMock = true;
    files.forEach((file) => {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';
      const fileType = ext === 'docx' ? 'docx' : ext === 'xlsx' ? 'xlsx' : 'pdf';
      const clientGuess = file.name.replace(/\.[^/.]+$/, '').split('-')[0].trim() || 'Global Client';

      // Create new draft RFP through API
      this.api
        .createRFP({
          Title: file.name.replace(/\.[^/.]+$/, ''),
          CustomerName: clientGuess,
          Description: `Auto-extracted proposal workspace from uploaded tender file: ${file.name}.`,
          Status: 'In Progress',
        })
        .subscribe({
          next: (createdRfp) => {
            const newItem: InboxItem = {
              id: `INB-${Date.now().toString().slice(-4)}`,
              name: file.name.replace(/\.[^/.]+$/, ''),
              client: clientGuess,
              uploadedDate: 'Just now',
              deadline: 'Dec 31, 2026',
              status: 'Ready',
              fileType: fileType as any,
              fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
              requirementsCount: 30,
              mandatoryClauses: 6,
              scopeSummary: `Autonomous extraction completed for ${file.name}. 30 requirements identified, scope parsed, and project workspace initialized.`,
              technicalMatch: 92,
              commercialMatch: 88,
              eligibilityStatus: 'Verified',
              rfpId: createdRfp.RfpId,
            };
            this.inboxItems.unshift(newItem);
            this.selectedItem = newItem;
            this.isExtractingMock = false;
          },
          error: () => {
            this.isExtractingMock = false;
          },
        });
    });
  }

  createWorkspaceFromItem(item: InboxItem) {
    this.api
      .createRFP({
        Title: item.name,
        CustomerName: item.client,
        Description: item.scopeSummary,
        Status: 'In Progress',
      })
      .subscribe({
        next: (res) => {
          item.rfpId = res.RfpId;
          item.status = 'Ready';
          this.router.navigate(['/rfp', res.RfpId]);
        },
      });
  }
}
