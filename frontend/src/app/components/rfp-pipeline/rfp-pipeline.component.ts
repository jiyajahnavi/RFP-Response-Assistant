import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { RFP } from '../../models/rfp.model';

interface PipelineStage {
  id: string;
  name: string;
  color: string;
  order: number;
}

interface ProposalDeal {
  rfp: RFP;
  stageId: string;
  contractValue: string;
  probability: number;
  owner: string;
  slaRisk: boolean;
  dueDateStr: string;
  outcomeStatus?: 'Submitted' | 'Client Evaluation' | 'Clarification' | 'Negotiation' | 'Won' | 'Lost' | 'Cancelled';
}

@Component({
  selector: 'app-rfp-pipeline',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="pipeline-page animate-fade-in">
      <!-- Top Header -->
      <div class="pipeline-header">
        <div>
          <div class="header-pretitle">RFP WORKSPACE</div>
          <h1 class="header-title">RFP Pipeline & Deal Tracking</h1>
          <p class="header-desc">
            Visual lifecycle management tracking opportunities from initial tender intake through drafting, internal review, client submission, negotiation, and win/loss analysis.
          </p>
        </div>
        <div class="header-actions">
          <div class="view-mode-toggle">
            <button class="toggle-btn" [class.active]="viewMode === 'kanban'" (click)="viewMode = 'kanban'">
              Kanban Board
            </button>
            <button class="toggle-btn" [class.active]="viewMode === 'list'" (click)="viewMode = 'list'">
              List Table
            </button>
          </div>
          <button class="btn-enterprise btn-enterprise-primary" (click)="loadPipeline()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh Pipeline
          </button>
        </div>
      </div>

      <!-- Pipeline Value Metrics -->
      <div class="pipeline-metrics-grid">
        <div class="metric-card">
          <span class="m-title">Total Active Pipeline</span>
          <span class="m-val">{{ deals.length }}</span>
          <span class="m-sub">{{ deals.length }} Proposals Tracked</span>
        </div>
        <div class="metric-card">
          <span class="m-title">Submitted & Evaluating</span>
          <span class="m-val color-blue">{{ submittedCount }}</span>
          <span class="m-sub">Awaiting Client Awards</span>
        </div>
        <div class="metric-card">
          <span class="m-title">Won Proposals</span>
          <span class="m-val color-green">{{ wonCount }}</span>
          <span class="m-sub">Awarded Opportunities</span>
        </div>
        <div class="metric-card">
          <span class="m-title">In Drafting & Review</span>
          <span class="m-val color-purple">{{ draftingCount }}</span>
          <span class="m-sub">Active Proposal Workspaces</span>
        </div>
      </div>

      <!-- Kanban View -->
      <div class="kanban-container" *ngIf="viewMode === 'kanban'">
        <div class="kanban-stage-col" *ngFor="let stage of stages">
          <div class="stage-header">
            <div class="stage-name-wrap">
              <span class="stage-indicator" [style.background]="stage.color"></span>
              <h4>{{ stage.name }}</h4>
            </div>
            <span class="stage-count">{{ getDealsForStage(stage.id).length }}</span>
          </div>

          <div class="stage-cards-lane">
            <div 
              class="deal-card" 
              *ngFor="let deal of getDealsForStage(stage.id)"
              [routerLink]="['/rfp', deal.rfp.RfpId]">
              
              <div class="card-top">
                <span class="deal-id">RFP-{{ deal.rfp.RfpId }}</span>
                <span class="deal-value">{{ deal.contractValue }}</span>
              </div>

              <h5 class="deal-title">{{ deal.rfp.Title }}</h5>
              <div class="deal-client">{{ deal.rfp.CustomerName }}</div>

              <div class="deal-meta-row">
                <div class="deal-owner">👤 {{ deal.owner.split(' ')[0] }}</div>
                <div class="deal-date" [class.sla-danger]="deal.slaRisk">
                  ⏳ {{ deal.dueDateStr }}
                </div>
              </div>

              <!-- Stage Mover Action Bar -->
              <div class="stage-move-bar" (click)="$event.stopPropagation()">
                <select [ngModel]="deal.stageId" (ngModelChange)="moveDealStage(deal, $event)">
                  <option *ngFor="let s of stages" [value]="s.id">Move: {{ s.name }}</option>
                </select>

                <!-- Quick Outcome Trigger for Submitted Deals -->
                <button 
                  *ngIf="deal.stageId === 'submitted' || deal.stageId === 'client_review'"
                  class="btn-win-quick" 
                  (click)="markOutcome(deal, 'Won')">
                  🏆 Won
                </button>
              </div>
            </div>

            <div class="empty-stage-note" *ngIf="getDealsForStage(stage.id).length === 0">
              No deals in this stage
            </div>
          </div>
        </div>
      </div>

      <!-- List Table View -->
      <div class="list-container" *ngIf="viewMode === 'list'">
        <table class="pipeline-table">
          <thead>
            <tr>
              <th>RFP Title & Client</th>
              <th>Pipeline Stage</th>
              <th>Owner</th>
              <th>Target Deadline</th>
              <th>Contract Value</th>
              <th>Win Probability</th>
              <th style="text-align: right;">Workspace</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let deal of deals">
              <td>
                <div class="t-title">{{ deal.rfp.Title }}</div>
                <div class="t-client">{{ deal.rfp.CustomerName }} • RFP-{{ deal.rfp.RfpId }}</div>
              </td>
              <td>
                <select [ngModel]="deal.stageId" (ngModelChange)="moveDealStage(deal, $event)" class="table-stage-select">
                  <option *ngFor="let s of stages" [value]="s.id">{{ s.name }}</option>
                </select>
              </td>
              <td>{{ deal.owner }}</td>
              <td>
                <span [class.color-red]="deal.slaRisk">{{ deal.dueDateStr }}</span>
              </td>
              <td><strong>{{ deal.contractValue }}</strong></td>
              <td>
                <div class="prob-bar">
                  <div class="prob-fill" [style.width.%]="deal.probability"></div>
                  <span>{{ deal.probability }}%</span>
                </div>
              </td>
              <td style="text-align: right;">
                <a [routerLink]="['/rfp', deal.rfp.RfpId]" class="btn-enter">Open ➔</a>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .pipeline-page {
      padding: 0;
      color: #0f172a;
    }

    .pipeline-header {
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
      gap: 12px;
      align-items: center;
    }

    .view-mode-toggle {
      display: flex;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 3px;
    }

    .toggle-btn {
      padding: 5px 12px;
      font-size: 0.75rem;
      font-weight: 600;
      border-radius: 10px;
      border: none;
      background: transparent;
      color: #64748b;
      cursor: pointer;
    }

    .toggle-btn.active {
      background: #0f172a;
      color: #ffffff;
    }

    /* Value Metrics */
    .pipeline-metrics-grid {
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
      color: #0f172a;
      line-height: 1.1;
      margin-bottom: 4px;
    }

    .m-sub {
      font-size: 0.7rem;
      color: #64748b;
    }

    .color-blue { color: #7c3aed; }
    .color-green { color: #6d28d9; }
    .color-purple { color: #7c3aed; }
    .color-red { color: #d97706; }

    /* Kanban */
    .kanban-container {
      display: grid;
      grid-template-columns: repeat(6, minmax(240px, 1fr));
      gap: 14px;
      overflow-x: auto;
      padding-bottom: 16px;
    }

    .kanban-stage-col {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      display: flex;
      flex-direction: column;
      min-height: 540px;
    }

    .stage-header {
      padding: 12px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #e2e8f0;
    }

    .stage-name-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .stage-indicator {
      width: 8px;
      height: 8px;
      border-radius: 50%;
    }

    .stage-header h4 {
      font-size: 0.775rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }

    .stage-count {
      font-size: 0.7rem;
      font-weight: 700;
      background: #e2e8f0;
      color: #475569;
      padding: 1px 7px;
      border-radius: 9999px;
    }

    .stage-cards-lane {
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex: 1;
    }

    .deal-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .deal-card:hover {
      border-color: #8b5cf6;
      box-shadow: 0 4px 12px rgba(124, 58, 237, 0.08);
      transform: translateY(-1px);
    }

    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
    }

    .deal-id {
      font-size: 0.65rem;
      font-weight: 800;
      color: #7c3aed;
      background: #f5f3ff;
      padding: 2px 6px;
      border-radius: 8px;
    }

    .deal-value {
      font-size: 0.775rem;
      font-weight: 800;
      color: #6d28d9;
    }

    .deal-title {
      font-size: 0.825rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 4px 0;
      line-height: 1.3;
    }

    .deal-client {
      font-size: 0.725rem;
      color: #64748b;
      margin-bottom: 8px;
    }

    .deal-meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.675rem;
      color: #64748b;
      padding-top: 6px;
      border-top: 1px solid #f1f5f9;
      margin-bottom: 8px;
    }

    .sla-danger {
      color: #d97706;
      font-weight: 700;
    }

    .stage-move-bar {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .stage-move-bar select {
      flex: 1;
      font-size: 0.675rem;
      padding: 4px;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      color: #334155;
      outline: none;
    }

    .btn-win-quick {
      font-size: 0.65rem;
      font-weight: 700;
      padding: 3px 6px;
      border-radius: 8px;
      background: #f5f3ff;
      color: #6d28d9;
      border: 1px solid #ddd6fe;
      cursor: pointer;
    }

    .empty-stage-note {
      text-align: center;
      padding: 30px 10px;
      font-size: 0.725rem;
      color: #94a3b8;
    }

    /* List Table */
    .list-container {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      overflow: hidden;
    }

    .pipeline-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.825rem;
      text-align: left;
    }

    .pipeline-table th {
      padding: 12px 18px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
      color: #475569;
      font-size: 0.7rem;
      text-transform: uppercase;
      font-weight: 700;
    }

    .pipeline-table td {
      padding: 14px 18px;
      border-bottom: 1px solid #f1f5f9;
      vertical-align: middle;
    }

    .t-title { font-weight: 700; color: #0f172a; }
    .t-client { font-size: 0.725rem; color: #64748b; }

    .table-stage-select {
      font-size: 0.75rem;
      padding: 5px 8px;
      border-radius: 10px;
      border: 1px solid #cbd5e1;
    }

    .prob-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.725rem;
      font-weight: 700;
    }

    .prob-fill {
      width: 50px;
      height: 6px;
      border-radius: 999px;
      background: #7c3aed;
    }

    .btn-enter {
      font-size: 0.75rem;
      font-weight: 700;
      color: #7c3aed;
      text-decoration: none;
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
    }

    .btn-enterprise-primary {
      background: #7c3aed;
      color: #ffffff;
    }
  `],
})
export class RfpPipelineComponent implements OnInit {
  private api = inject(ApiService);

  viewMode: 'kanban' | 'list' = 'kanban';
  deals: ProposalDeal[] = [];

  stages: PipelineStage[] = [
    { id: 'intake', name: '1. Received & Shredded', color: '#94a3b8', order: 1 },
    { id: 'drafting', name: '2. AI & Author Drafting', color: '#8b5cf6', order: 2 },
    { id: 'review', name: '3. Multi-Lead Review', color: '#f59e0b', order: 3 },
    { id: 'approved', name: '4. Executive Approved', color: '#8b5cf6', order: 4 },
    { id: 'submitted', name: '5. Client Submission', color: '#8b5cf6', order: 5 },
    { id: 'won_lost', name: '6. Won / Awarded', color: '#7c3aed', order: 6 },
  ];

  ngOnInit() {
    this.loadPipeline();
  }

  get submittedCount(): number {
    return this.deals.filter((d) => d.stageId === 'submitted').length;
  }

  get wonCount(): number {
    return this.deals.filter((d) => d.stageId === 'won_lost').length;
  }

  get draftingCount(): number {
    return this.deals.filter((d) => d.stageId === 'drafting' || d.stageId === 'review' || d.stageId === 'intake').length;
  }

  loadPipeline() {
    this.api.getRFPs().subscribe({
      next: (rfps) => {
        if (!rfps || rfps.length === 0) {
          this.deals = [];
          return;
        }

        this.deals = rfps.map((rfp) => {
          let stageId = 'drafting';
          if (rfp.Status === 'Submitted') stageId = 'submitted';
          else if (rfp.Status === 'Approved') stageId = 'approved';
          else if (rfp.Status === 'Won') stageId = 'won_lost';
          else if (rfp.Status === 'Draft') stageId = 'intake';
          else if (rfp.Status === 'In Review' || rfp.Status === 'Under Review') stageId = 'review';

          return {
            rfp,
            stageId,
            contractValue: '$500,000',
            probability: stageId === 'won_lost' ? 100 : stageId === 'submitted' ? 75 : 50,
            owner: 'Proposal Lead',
            slaRisk: false,
            dueDateStr: rfp.DueDate ? new Date(rfp.DueDate).toLocaleDateString() : 'Rolling Deadline',
            outcomeStatus: rfp.Status === 'Won' ? 'Won' : undefined,
          };
        });
      },
      error: () => {
        this.deals = [];
      },
    });
  }

  getDealsForStage(stageId: string): ProposalDeal[] {
    return this.deals.filter((d) => d.stageId === stageId);
  }

  moveDealStage(deal: ProposalDeal, nextStageId: string) {
    deal.stageId = nextStageId;
    if (nextStageId === 'won_lost') {
      deal.outcomeStatus = 'Won';
      this.api.updateRFP(deal.rfp.RfpId, { Status: 'Won' }).subscribe();
    } else if (nextStageId === 'submitted') {
      deal.outcomeStatus = 'Submitted';
      this.api.updateRFP(deal.rfp.RfpId, { Status: 'Submitted' }).subscribe();
    }
  }

  markOutcome(deal: ProposalDeal, outcome: 'Won' | 'Lost') {
    deal.stageId = 'won_lost';
    deal.outcomeStatus = outcome;
    this.api.updateRFP(deal.rfp.RfpId, { Status: outcome }).subscribe();
  }
}
