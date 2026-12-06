import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { RFP } from '../../models/rfp.model';

interface ProposalProjectItem {
  rfp: RFP;
  owner: string;
  progress: number;
  dealValue: string;
  riskCount: number;
  unansweredCount: number;
  approvalStatus: 'Approved' | 'In Review' | 'Drafting' | 'Submitted';
  tags: string[];
}

@Component({
  selector: 'app-proposal-projects',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="projects-page animate-fade-in">
      <!-- Header -->
      <div class="projects-header">
        <div>
          <div class="header-pretitle">RFP WORKSPACE</div>
          <h1 class="header-title">Proposal Projects Workspace</h1>
          <p class="header-desc">
            Complete lifecycle project hub. Every tender operates in an autonomous workspace with requirements breakdown, grounded AI drafting, multi-stakeholder approvals, and export history.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="loadProjects()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh
          </button>
          <button class="btn-enterprise btn-enterprise-primary" (click)="openCreateModal = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            New Proposal Project
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="project-stats-grid">
        <div class="stat-card">
          <span class="stat-num">{{ projects.length }}</span>
          <span class="stat-label">Total Active Proposals</span>
        </div>
        <div class="stat-card">
          <span class="stat-num color-blue">{{ inProgressCount }}</span>
          <span class="stat-label">In Active Drafting</span>
        </div>
        <div class="stat-card">
          <span class="stat-num color-amber">{{ underReviewCount }}</span>
          <span class="stat-label">Pending Approval Gate</span>
        </div>
        <div class="stat-card">
          <span class="stat-num color-green">{{ submittedCount }}</span>
          <span class="stat-label">Submitted to Clients</span>
        </div>
      </div>

      <!-- Filter and View Controls -->
      <div class="projects-controls">
        <div class="search-box">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <input type="text" [(ngModel)]="searchTerm" placeholder="Search proposal titles, clients, or lead owners..." />
        </div>

        <div class="filter-tabs">
          <button class="filter-tab" [class.active]="currentFilter === 'ALL'" (click)="currentFilter = 'ALL'">All Projects ({{ projects.length }})</button>
          <button class="filter-tab" [class.active]="currentFilter === 'In Progress'" (click)="currentFilter = 'In Progress'">In Progress</button>
          <button class="filter-tab" [class.active]="currentFilter === 'Under Review'" (click)="currentFilter = 'Under Review'">Under Review</button>
          <button class="filter-tab" [class.active]="currentFilter === 'Submitted'" (click)="currentFilter = 'Submitted'">Submitted</button>
        </div>
      </div>

      <!-- Proposal Workspace Grid -->
      <div class="proposal-grid">
        <div 
          class="project-card" 
          *ngFor="let item of filteredProjects" 
          [routerLink]="['/rfp', item.rfp.RfpId]">
          
          <div class="card-top-row">
            <span class="rfp-code">RFP-{{ item.rfp.RfpId }}</span>
            <span class="status-badge" [ngClass]="getStatusBadgeClass(item.rfp.Status)">{{ item.rfp.Status }}</span>
          </div>

          <h3 class="project-title">{{ item.rfp.Title }}</h3>
          <div class="client-name">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
            {{ item.rfp.CustomerName }}
          </div>

          <!-- Progress bar -->
          <div class="progress-section">
            <div class="progress-labels">
              <span>Proposal Completion</span>
              <span class="progress-pct">{{ item.progress }}%</span>
            </div>
            <div class="progress-bar-bg">
              <div class="progress-bar-fill" [style.width.%]="item.progress" [ngClass]="getProgressColor(item.progress)"></div>
            </div>
          </div>

          <!-- Workspace Highlights -->
          <div class="workspace-chips">
            <span class="chip-item">
              <strong>Owner:</strong> {{ item.owner }}
            </span>
            <span class="chip-item">
              <strong>Deadline:</strong> {{ item.rfp.DueDate ? (item.rfp.DueDate | date:'mediumDate') : 'Dec 24, 2026' }}
            </span>
            <span class="chip-item highlight">
              <strong>Est. Value:</strong> {{ item.dealValue }}
            </span>
          </div>

          <!-- Card Bottom Quick Links -->
          <div class="card-footer" (click)="$event.stopPropagation()">
            <div class="risk-flags" *ngIf="item.riskCount > 0">
              <span class="risk-bullet"></span>
              {{ item.riskCount }} SLA risks flagged
            </div>
            <div class="risk-flags zero" *ngIf="item.riskCount === 0">
              ✓ Clean SLA
            </div>

            <a [routerLink]="['/rfp', item.rfp.RfpId]" class="btn-enter-workspace">
              Enter Workspace ➔
            </a>
          </div>
        </div>
      </div>

      <!-- Create Project Modal -->
      <div class="modal-backdrop" *ngIf="openCreateModal">
        <div class="modal-box">
          <div class="modal-header">
            <h3>Initialize Proposal Project Workspace</h3>
            <button class="modal-close" (click)="openCreateModal = false">×</button>
          </div>
          <div class="modal-body">
            <div class="form-group">
              <label>Project Title *</label>
              <input type="text" [(ngModel)]="newProject.Title" placeholder="e.g. Next-Gen Enterprise Data Platform SOW" />
            </div>
            <div class="form-group">
              <label>Client Organization *</label>
              <input type="text" [(ngModel)]="newProject.CustomerName" placeholder="e.g. Barclays Global Wealth" />
            </div>
            <div class="form-group">
              <label>Target Submission Deadline</label>
              <input type="date" [(ngModel)]="newProject.DueDate" />
            </div>
            <div class="form-group">
              <label>Est. Project Value (USD, Optional)</label>
              <input type="number" min="0" step="1000" [(ngModel)]="newProject.EstimatedValue" placeholder="e.g. 500000" />
            </div>
            <div class="form-group">
              <label>Executive Description & Scope</label>
              <textarea [(ngModel)]="newProject.Description" rows="3" placeholder="Core requirements, compliance mandates, and proposal objectives..."></textarea>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-enterprise btn-enterprise-secondary" (click)="openCreateModal = false">Cancel</button>
            <button class="btn-enterprise btn-enterprise-primary" (click)="createProject()">Provision Workspace</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .projects-page {
      padding: 0;
      color: #0f172a;
    }

    .projects-header {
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
      color: #2563eb;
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

    .project-stats-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .stat-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .stat-num {
      font-size: 1.75rem;
      font-weight: 800;
      color: #0f172a;
      line-height: 1.1;
      margin-bottom: 6px;
    }

    .stat-label {
      font-size: 0.75rem;
      color: #64748b;
      font-weight: 600;
    }

    .color-blue { color: #2563eb; }
    .color-amber { color: #d97706; }
    .color-green { color: #059669; }

    .projects-controls {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      margin-bottom: 24px;
      flex-wrap: wrap;
    }

    .search-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 14px;
      width: 320px;
      color: #64748b;
    }

    .search-box input {
      border: none;
      background: transparent;
      outline: none;
      width: 100%;
      font-size: 0.825rem;
      color: #0f172a;
    }

    .filter-tabs {
      display: flex;
      gap: 6px;
    }

    .filter-tab {
      padding: 7px 14px;
      font-size: 0.775rem;
      font-weight: 600;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      color: #64748b;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .filter-tab.active, .filter-tab:hover {
      background: #0f172a;
      color: #ffffff;
      border-color: #0f172a;
    }

    /* Cards Grid */
    .proposal-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
      gap: 20px;
    }

    .project-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 22px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      transition: all 0.2s ease;
      cursor: pointer;
    }

    .project-card:hover {
      border-color: #3b82f6;
      box-shadow: 0 8px 24px rgba(37, 99, 235, 0.08);
      transform: translateY(-2px);
    }

    .card-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
    }

    .rfp-code {
      font-size: 0.725rem;
      font-weight: 800;
      background: #eff6ff;
      color: #2563eb;
      padding: 3px 8px;
      border-radius: 6px;
      letter-spacing: 0.04em;
    }

    .status-badge {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 9999px;
    }

    .status-progress { background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; }
    .status-review { background: #fef3c7; color: #b45309; border: 1px solid #fde68a; }
    .status-submitted { background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; }
    .status-draft { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }

    .project-title {
      font-size: 1.1rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px 0;
      line-height: 1.35;
    }

    .client-name {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 16px;
    }

    .progress-section {
      margin-bottom: 16px;
    }

    .progress-labels {
      display: flex;
      justify-content: space-between;
      font-size: 0.725rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 6px;
    }

    .progress-pct {
      color: #0f172a;
      font-weight: 800;
    }

    .progress-bar-bg {
      height: 7px;
      background: #f1f5f9;
      border-radius: 9999px;
      overflow: hidden;
    }

    .progress-bar-fill {
      height: 100%;
      border-radius: 9999px;
      transition: width 0.3s ease;
    }

    .fill-green { background: #10b981; }
    .fill-blue { background: #2563eb; }
    .fill-amber { background: #f59e0b; }

    .workspace-chips {
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: #f8fafc;
      border-radius: 8px;
      padding: 10px 12px;
      font-size: 0.75rem;
      color: #475569;
      margin-bottom: 18px;
    }

    .chip-item strong {
      color: #0f172a;
    }

    .chip-item.highlight strong {
      color: #2563eb;
    }

    .card-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 14px;
      border-top: 1px solid #f1f5f9;
      margin-top: auto;
    }

    .risk-flags {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.725rem;
      font-weight: 700;
      color: #dc2626;
    }

    .risk-flags.zero {
      color: #059669;
    }

    .risk-bullet {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #dc2626;
    }

    .btn-enter-workspace {
      font-size: 0.775rem;
      font-weight: 700;
      color: #2563eb;
      text-decoration: none;
    }

    .btn-enter-workspace:hover {
      text-decoration: underline;
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(15, 23, 42, 0.6);
      backdrop-filter: blur(4px);
      z-index: 100;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .modal-box {
      background: #ffffff;
      border-radius: 14px;
      width: 520px;
      max-width: 90vw;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
      overflow: hidden;
      animation: fadeIn 0.2s ease;
    }

    .modal-header {
      padding: 18px 24px;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .modal-header h3 {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 800;
      color: #0f172a;
    }

    .modal-close {
      background: transparent;
      border: none;
      font-size: 1.5rem;
      color: #94a3b8;
      cursor: pointer;
    }

    .modal-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .form-group label {
      display: block;
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 6px;
    }

    .form-group input, .form-group textarea {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 12px;
      font-size: 0.825rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      outline: none;
      font-family: inherit;
    }

    .form-group input:focus, .form-group textarea:focus {
      border-color: #2563eb;
    }

    .modal-footer {
      padding: 16px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

    .btn-enterprise {
      padding: 8px 16px;
      font-size: 0.825rem;
      font-weight: 600;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      border: none;
      transition: all 0.2s ease;
    }

    .btn-enterprise-primary {
      background: #2563eb;
      color: #ffffff;
    }

    .btn-enterprise-secondary {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #334155;
    }
  `],
})
export class ProposalProjectsComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);

  projects: ProposalProjectItem[] = [];
  searchTerm = '';
  currentFilter = 'ALL';
  openCreateModal = false;

  newProject: Partial<RFP> = {
    Title: '',
    CustomerName: '',
    DueDate: '',
    Description: '',
    Status: 'In Progress',
  };

  ngOnInit() {
    this.loadProjects();
  }

  loadProjects() {
    this.api.getRFPs().subscribe({
      next: (rfps) => {
        if (!rfps || rfps.length === 0) {
          this.projects = [];
          return;
        }

        this.projects = rfps.map((rfp) => {
          const progress = rfp.Status === 'Submitted' ? 100 : rfp.Status === 'Approved' ? 90 : 25;
          const formattedValue =
            rfp.EstimatedValue !== null && rfp.EstimatedValue !== undefined
              ? `$${Number(rfp.EstimatedValue).toLocaleString()}`
              : 'Not Specified';
          return {
            rfp,
            owner: 'Proposal Lead',
            progress,
            dealValue: formattedValue,
            riskCount: 0,
            unansweredCount: 0,
            approvalStatus: (rfp.Status as any) || 'In Progress',
            tags: ['RFP Workspace'],
          };
        });
      },
      error: () => {
        this.projects = [];
      },
    });
  }

  get inProgressCount() {
    return this.projects.filter((p) => p.rfp.Status === 'In Progress' || p.rfp.Status === 'Draft').length;
  }

  get underReviewCount() {
    return this.projects.filter((p) => p.rfp.Status === 'Under Review' || p.rfp.Status === 'In Review').length;
  }

  get submittedCount() {
    return this.projects.filter((p) => p.rfp.Status === 'Submitted' || p.rfp.Status === 'Won').length;
  }

  get filteredProjects(): ProposalProjectItem[] {
    return this.projects.filter((item) => {
      const matchSearch =
        !this.searchTerm ||
        item.rfp.Title.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        item.rfp.CustomerName.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        item.owner.toLowerCase().includes(this.searchTerm.toLowerCase());

      const matchFilter =
        this.currentFilter === 'ALL' ||
        (this.currentFilter === 'In Progress' && (item.rfp.Status === 'In Progress' || item.rfp.Status === 'Draft')) ||
        (this.currentFilter === 'Under Review' && (item.rfp.Status === 'Under Review' || item.rfp.Status === 'In Review')) ||
        (this.currentFilter === 'Submitted' && (item.rfp.Status === 'Submitted' || item.rfp.Status === 'Won'));

      return matchSearch && matchFilter;
    });
  }

  getStatusBadgeClass(status: string) {
    if (status === 'Submitted' || status === 'Won') return 'status-submitted';
    if (status === 'Under Review' || status === 'In Review') return 'status-review';
    if (status === 'In Progress') return 'status-progress';
    return 'status-draft';
  }

  getProgressColor(progress: number) {
    if (progress >= 85) return 'fill-green';
    if (progress >= 60) return 'fill-blue';
    return 'fill-amber';
  }

  createProject() {
    if (!this.newProject.Title || !this.newProject.CustomerName) return;

    const payload: Partial<RFP> = {
      Title: this.newProject.Title,
      CustomerName: this.newProject.CustomerName,
      Description: this.newProject.Description || undefined,
      DueDate: this.newProject.DueDate ? this.newProject.DueDate : undefined,
      EstimatedValue:
        this.newProject.EstimatedValue !== null &&
        this.newProject.EstimatedValue !== undefined &&
        String(this.newProject.EstimatedValue).trim() !== ''
          ? Number(this.newProject.EstimatedValue)
          : undefined,
      Status: this.newProject.Status || 'In Progress',
    };

    this.api.createRFP(payload).subscribe({
      next: (created) => {
        this.openCreateModal = false;
        this.router.navigate(['/rfp', created.RfpId]);
      },
    });
  }
}
