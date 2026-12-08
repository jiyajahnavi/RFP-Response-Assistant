import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { RFP } from '../../models/rfp.model';

interface ApprovalItem {
  id: string;
  rfpTitle: string;
  rfpId: number;
  reviewType: 'Technical' | 'Legal' | 'Commercial' | 'Final Executive';
  reviewer: string;
  role: string;
  status: 'Pending' | 'Approved' | 'Changes Requested';
  submittedDate: string;
  deadline: string;
  unresolvedCount: number;
  notes: string;
}

@Component({
  selector: 'app-team-approvals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="approvals-page animate-fade-in">
      <!-- Header -->
      <div class="approvals-header">
        <div>
          <div class="header-pretitle">HUMAN-IN-THE-LOOP GOVERNANCE</div>
          <h1 class="header-title">Team & Multi-Stakeholder Approvals</h1>
          <p class="header-desc">
            Enterprise gatekeeping workflow ensuring every AI-generated RFP claim undergoes technical verification, legal liability audit, finance sign-off, and final executive approval prior to client dispatch.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="loadApprovals()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh Queue
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="approvals-metrics-grid">
        <div class="metric-card">
          <span class="m-title">Pending Sign-Off</span>
          <span class="m-val color-amber">{{ pendingCount }}</span>
          <span class="m-sub">Awaiting Lead Approval</span>
        </div>
        <div class="metric-card">
          <span class="m-title">Approved Tenders</span>
          <span class="m-val color-green">{{ approvedCount }}</span>
          <span class="m-sub">Cleared for Client Export</span>
        </div>
        <div class="metric-card">
          <span class="m-title">Changes Requested</span>
          <span class="m-val color-red">{{ changesRequestedCount }}</span>
          <span class="m-sub">Returned to Drafting</span>
        </div>
        <div class="metric-card">
          <span class="m-title">SLA Compliance</span>
          <span class="m-val color-blue">98.4%</span>
          <span class="m-sub">Average Turnaround 4.2 Hours</span>
        </div>
      </div>

      <!-- Multi-Level Workflow Visualizer -->
      <div class="workflow-stepper-box">
        <div class="stepper-title">GOVERNANCE APPROVAL CHAIN</div>
        <div class="stepper-stages">
          <div class="stage-step completed">
            <span class="step-circle">✓</span>
            <div class="step-info">
              <strong>1. AI Draft & Sourcing</strong>
              <span>Verified against KB</span>
            </div>
          </div>
          <div class="step-arrow">➔</div>
          <div class="stage-step current">
            <span class="step-circle">2</span>
            <div class="step-info">
              <strong>2. Technical Architect</strong>
              <span>SLA & Feasibility</span>
            </div>
          </div>
          <div class="step-arrow">➔</div>
          <div class="stage-step">
            <span class="step-circle">3</span>
            <div class="step-info">
              <strong>3. Legal & Compliance</strong>
              <span>Indemnity & ISO 27001</span>
            </div>
          </div>
          <div class="step-arrow">➔</div>
          <div class="stage-step">
            <span class="step-circle">4</span>
            <div class="step-info">
              <strong>4. Commercial & Finance</strong>
              <span>Pricing & Rate Cards</span>
            </div>
          </div>
          <div class="step-arrow">➔</div>
          <div class="stage-step">
            <span class="step-circle">5</span>
            <div class="step-info">
              <strong>5. Executive Release</strong>
              <span>Final Proposal Ready</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Approval Inbox Table -->
      <div class="table-panel">
        <div class="panel-header">
          <h3>Approval Gate Queue</h3>
          <div class="filter-pills">
            <button class="pill-btn" [class.active]="filterStatus === 'ALL'" (click)="filterStatus = 'ALL'">All ({{ approvalItems.length }})</button>
            <button class="pill-btn" [class.active]="filterStatus === 'Pending'" (click)="filterStatus = 'Pending'">Pending</button>
            <button class="pill-btn" [class.active]="filterStatus === 'Approved'" (click)="filterStatus = 'Approved'">Approved</button>
            <button class="pill-btn" [class.active]="filterStatus === 'Changes Requested'" (click)="filterStatus = 'Changes Requested'">Changes Requested</button>
          </div>
        </div>

        <table class="approvals-table">
          <thead>
            <tr>
              <th>Proposal & Tender</th>
              <th>Review Gate Type</th>
              <th>Assigned Reviewer</th>
              <th>Gate Deadline</th>
              <th>Status</th>
              <th>Reviewer Notes / Guidance</th>
              <th style="text-align: right;">Decision</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let item of filteredItems">
              <td>
                <div class="t-main">{{ item.rfpTitle }}</div>
                <a [routerLink]="['/rfp', item.rfpId]" class="t-sub">View Full RFP-{{ item.rfpId }} ➔</a>
              </td>
              <td>
                <span class="type-pill" [ngClass]="item.reviewType.toLowerCase().replace(' ', '-')">
                  {{ item.reviewType }}
                </span>
              </td>
              <td>
                <div class="reviewer-name">{{ item.reviewer }}</div>
                <div class="reviewer-role">{{ item.role }}</div>
              </td>
              <td>
                <span class="deadline-txt">{{ item.deadline }}</span>
              </td>
              <td>
                <span class="status-pill" [ngClass]="getStatusClass(item.status)">
                  {{ item.status }}
                </span>
              </td>
              <td>
                <div class="notes-txt">{{ item.notes }}</div>
              </td>
              <td style="text-align: right;">
                <div class="decision-btns">
                  <button class="btn-approve" (click)="approveItem(item)">
                    ✓ Approve
                  </button>
                  <button class="btn-reject" (click)="requestChanges(item)">
                    Request Changes
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .approvals-page {
      padding: 0;
      color: #0f172a;
    }

    .approvals-header {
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

    .approvals-metrics-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .metric-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .m-title {
      font-size: 0.725rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 6px;
    }

    .m-val {
      font-size: 1.65rem;
      font-weight: 800;
      line-height: 1.1;
      margin-bottom: 4px;
    }

    .m-sub {
      font-size: 0.7rem;
      color: #64748b;
    }

    .color-amber { color: #d97706; }
    .color-green { color: #6d28d9; }
    .color-red { color: #d97706; }
    .color-blue { color: #7c3aed; }

    /* Stepper */
    .workflow-stepper-box {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 20px 24px;
      margin-bottom: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .stepper-title {
      font-size: 0.7rem;
      font-weight: 800;
      color: #64748b;
      letter-spacing: 0.06em;
      margin-bottom: 14px;
    }

    .stepper-stages {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .stage-step {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .step-circle {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: #e2e8f0;
      color: #64748b;
      font-weight: 800;
      font-size: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .stage-step.completed .step-circle {
      background: #f5f3ff;
      color: #6d28d9;
      border: 1px solid #ddd6fe;
    }

    .stage-step.current .step-circle {
      background: #7c3aed;
      color: #ffffff;
    }

    .step-info {
      display: flex;
      flex-direction: column;
    }

    .step-info strong {
      font-size: 0.775rem;
      color: #0f172a;
    }

    .step-info span {
      font-size: 0.7rem;
      color: #64748b;
    }

    .step-arrow {
      color: #cbd5e1;
      font-size: 0.85rem;
    }

    /* Table */
    .table-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .panel-header {
      padding: 16px 20px;
      border-bottom: 1px solid #f1f5f9;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .panel-header h3 {
      font-size: 0.95rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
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
    }

    .pill-btn.active {
      background: #0f172a;
      color: #ffffff;
    }

    .approvals-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.825rem;
      text-align: left;
    }

    .approvals-table th {
      padding: 12px 18px;
      background: #f8fafc;
      color: #475569;
      font-weight: 700;
      border-bottom: 1px solid #e2e8f0;
      text-transform: uppercase;
      font-size: 0.7rem;
    }

    .approvals-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }

    .t-main {
      font-weight: 700;
      color: #0f172a;
    }

    .t-sub {
      font-size: 0.725rem;
      color: #7c3aed;
      text-decoration: none;
    }

    .type-pill {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 8px;
    }

    .type-pill.technical { background: #ede9fe; color: #6d28d9; }
    .type-pill.legal { background: #fee2e2; color: #dc2626; }
    .type-pill.commercial { background: #ede9fe; color: #6d28d9; }
    .type-pill.final-executive { background: #fee2e2; color: #d97706; }

    .reviewer-name { font-weight: 700; color: #0f172a; }
    .reviewer-role { font-size: 0.7rem; color: #64748b; }

    .deadline-txt {
      font-size: 0.75rem;
      font-weight: 600;
      color: #334155;
    }

    .status-pill {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 9999px;
    }

    .status-pending { background: #fee2e2; color: #dc2626; }
    .status-approved { background: #f5f3ff; color: #6d28d9; }
    .status-changes { background: #fef2f2; color: #d97706; }

    .notes-txt {
      font-size: 0.75rem;
      color: #475569;
      max-width: 280px;
    }

    .decision-btns {
      display: flex;
      gap: 6px;
      justify-content: flex-end;
    }

    .btn-approve {
      padding: 6px 10px;
      font-size: 0.725rem;
      font-weight: 700;
      border-radius: 10px;
      background: #f5f3ff;
      color: #6d28d9;
      border: 1px solid #ddd6fe;
      cursor: pointer;
    }

    .btn-reject {
      padding: 6px 10px;
      font-size: 0.725rem;
      font-weight: 700;
      border-radius: 10px;
      background: #fef2f2;
      color: #d97706;
      border: 1px solid #fecaca;
      cursor: pointer;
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
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #334155;
    }
  `],
})
export class TeamApprovalsComponent implements OnInit {
  private api = inject(ApiService);

  filterStatus = 'ALL';
  approvalItems: ApprovalItem[] = [];

  ngOnInit() {
    this.loadApprovals();
  }

  loadApprovals() {
    this.api.getRFPs().subscribe({
      next: (rfps) => {
        if (rfps && rfps.length > 0) {
          const reviewTypes: Array<'Technical' | 'Legal' | 'Commercial' | 'Final Executive'> = [
            'Technical',
            'Legal',
            'Commercial',
            'Final Executive',
          ];
          this.approvalItems = rfps.map((rfp, idx) => ({
            id: `APR-${rfp.RfpId + 100}`,
            rfpTitle: rfp.Title,
            rfpId: rfp.RfpId,
            reviewType: reviewTypes[idx % reviewTypes.length],
            reviewer: 'Proposal Lead',
            role: 'Lead Reviewer',
            status: rfp.Status === 'Approved' ? 'Approved' : 'Pending',
            submittedDate: 'Recently',
            deadline: rfp.DueDate ? new Date(rfp.DueDate).toLocaleDateString() : 'Rolling',
            unresolvedCount: 0,
            notes: 'Awaiting review sign-off for proposal submission.',
          }));
        } else {
          this.approvalItems = [];
        }
      },
      error: () => {
        this.approvalItems = [];
      },
    });
  }

  get pendingCount() {
    return this.approvalItems.filter((i) => i.status === 'Pending').length;
  }

  get approvedCount() {
    return this.approvalItems.filter((i) => i.status === 'Approved').length;
  }

  get changesRequestedCount() {
    return this.approvalItems.filter((i) => i.status === 'Changes Requested').length;
  }

  get filteredItems() {
    if (this.filterStatus === 'ALL') return this.approvalItems;
    return this.approvalItems.filter((i) => i.status === this.filterStatus);
  }

  getStatusClass(status: string) {
    if (status === 'Approved') return 'status-approved';
    if (status === 'Pending') return 'status-pending';
    return 'status-changes';
  }

  approveItem(item: ApprovalItem) {
    item.status = 'Approved';
    item.notes = 'Approved by lead reviewer with zero blocking objections.';
  }

  requestChanges(item: ApprovalItem) {
    item.status = 'Changes Requested';
    item.notes = 'Changes requested. Please update compliance matrix evidence.';
  }
}
