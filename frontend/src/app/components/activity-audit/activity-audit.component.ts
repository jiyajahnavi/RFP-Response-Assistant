import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AuditLogItem } from '../../models/rfp.model';

@Component({
  selector: 'app-activity-audit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="audit-page animate-fade-in">
      <div class="audit-header">
        <div>
          <div class="header-pretitle">ENTERPRISE ACCOUNTABILITY</div>
          <h1 class="header-title">Activity Feed & Audit Trail</h1>
          <p class="header-desc">
            Immutable log of all user actions, AI drafting jobs, compliance verifications, reviewer sign-offs, and exported document packages.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-secondary" (click)="loadAuditLogs()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M23 4v6h-6"></path>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>
            Refresh Logs
          </button>
        </div>
      </div>

      <!-- Audit Timeline Feed -->
      <div class="audit-timeline-panel">
        <div class="timeline-controls">
          <input type="text" [(ngModel)]="searchQuery" placeholder="Filter audit trail by action, user, or RFP ID..." />
        </div>

        <div class="timeline-stream">
          <div class="timeline-entry" *ngFor="let log of filteredLogs">
            <div class="entry-time-col">
              <span class="time-main">{{ log.Timestamp | date:'shortTime' }}</span>
              <span class="time-date">{{ log.Timestamp | date:'mediumDate' }}</span>
            </div>

            <div class="entry-dot-col">
              <div class="dot-indicator" [ngClass]="getDotClass(log.Action)"></div>
              <div class="dot-line"></div>
            </div>

            <div class="entry-card">
              <div class="entry-top">
                <div class="entry-badges-left">
                  <span class="action-badge" [ngClass]="getActionBadgeClass(log.Action)">{{ formatAction(log.Action) }}</span>
                  <span class="rfp-target-badge" *ngIf="log.rfp_id || log.RfpId">
                    RFP #{{ log.rfp_id || log.RfpId }}<ng-container *ngIf="log.rfp_title"> • {{ log.rfp_title }}</ng-container>
                  </span>
                  <span class="rfp-target-badge global-badge" *ngIf="!log.rfp_id && !log.RfpId">
                    {{ log.Resource || log.EntityType || 'System' }}<ng-container *ngIf="log.ResourceId"> #{{ log.ResourceId }}</ng-container>
                  </span>
                </div>
                <span class="entity-badge">By {{ log.user_display_name || 'System' }}</span>
              </div>
              <div class="entry-content">
                <strong>{{ getHeadline(log) }}</strong>
                <div class="detail-chips" *ngIf="getDetailChips(log.Details).length > 0">
                  <span class="detail-chip" *ngFor="let chip of getDetailChips(log.Details)">
                    <b>{{ chip.label }}:</b> {{ chip.value }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .audit-page {
      padding: 0;
      color: #0f172a;
    }

    .audit-header {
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

    .audit-timeline-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 24px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .timeline-controls {
      margin-bottom: 24px;
    }

    .timeline-controls input {
      width: 100%;
      max-width: 400px;
      box-sizing: border-box;
      padding: 8px 14px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      font-size: 0.825rem;
      outline: none;
    }

    .timeline-stream {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .timeline-entry {
      display: flex;
      gap: 16px;
      align-items: flex-start;
    }

    .entry-time-col {
      width: 100px;
      display: flex;
      flex-direction: column;
      text-align: right;
      flex-shrink: 0;
    }

    .time-main {
      font-size: 0.825rem;
      font-weight: 800;
      color: #0f172a;
    }

    .time-date {
      font-size: 0.7rem;
      color: #64748b;
    }

    .entry-dot-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      align-self: stretch;
    }

    .dot-indicator {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: #7c3aed;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 2px #ddd6fe;
      flex-shrink: 0;
    }

    .dot-line {
      width: 2px;
      background: #e2e8f0;
      flex: 1;
      margin-top: 4px;
    }

    .entry-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 18px;
      flex: 1;
    }

    .entry-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 8px;
    }

    .entry-badges-left {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
    }

    .action-badge {
      font-size: 0.7rem;
      font-weight: 800;
      background: #f5f3ff;
      color: #7c3aed;
      padding: 3px 9px;
      border-radius: 8px;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .badge-approved-log { background: #f5f3ff; color: #6d28d9; }
    .badge-ai-log { background: #f5f3ff; color: #6d28d9; }
    .badge-warn-log { background: #fef2f2; color: #d97706; }

    .rfp-target-badge {
      font-size: 0.725rem;
      font-weight: 700;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #0f172a;
      padding: 2px 9px;
      border-radius: 8px;
    }

    .global-badge {
      color: #475569;
      background: #f1f5f9;
    }

    .detail-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }

    .detail-chip {
      font-size: 0.725rem;
      color: #475569;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      padding: 2px 8px;
      border-radius: 8px;
    }

    .entity-badge {
      font-size: 0.7rem;
      color: #64748b;
    }

    .entry-content strong {
      font-size: 0.825rem;
      color: #0f172a;
    }

    .entry-content p {
      font-size: 0.75rem;
      color: #475569;
      margin: 4px 0 0 0;
    }

    .dot-green { background: #7c3aed; box-shadow: 0 0 0 2px #ddd6fe; }
    .dot-purple { background: #8b5cf6; box-shadow: 0 0 0 2px #ddd6fe; }
    .dot-blue { background: #7c3aed; box-shadow: 0 0 0 2px #ddd6fe; }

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
export class ActivityAuditComponent implements OnInit {
  private api = inject(ApiService);
  searchQuery = '';
  logs: AuditLogItem[] = [];

  ngOnInit() {
    this.loadAuditLogs();
  }

  loadAuditLogs() {
    this.api.getAuditLogs().subscribe({
      next: (res) => {
        this.logs = res || [];
      },
      error: () => {
        this.logs = [];
      },
    });
  }

  get filteredLogs(): AuditLogItem[] {
    if (!this.searchQuery) return this.logs;
    const q = this.searchQuery.toLowerCase();
    return this.logs.filter(
      (l) =>
        l.Action.toLowerCase().includes(q) ||
        this.formatAction(l.Action).toLowerCase().includes(q) ||
        (l.summary && l.summary.toLowerCase().includes(q)) ||
        (l.rfp_title && l.rfp_title.toLowerCase().includes(q)) ||
        (l.rfp_id && String(l.rfp_id).includes(q)) ||
        (l.user_display_name && l.user_display_name.toLowerCase().includes(q)) ||
        (l.Resource && l.Resource.toLowerCase().includes(q))
    );
  }

  formatAction(action: string): string {
    return (action || '').replace(/_/g, ' ');
  }

  getActionBadgeClass(action: string): string {
    const a = (action || '').toUpperCase();
    if (a.includes('APPROVE') || a.includes('EXPORT') || a.includes('CREATED')) return 'badge-approved-log';
    if (a.includes('AI_') || a.includes('INDEXED') || a.includes('SYNC')) return 'badge-ai-log';
    if (a.includes('DELETE') || a.includes('REJECT')) return 'badge-warn-log';
    return '';
  }

  getHeadline(log: AuditLogItem): string {
    if (log.summary) return log.summary;
    const actor = log.user_display_name || (log.UserId ? `User #${log.UserId}` : 'System');
    const rfpPart = log.rfp_id
      ? `RFP #${log.rfp_id}${log.rfp_title ? ` (${log.rfp_title})` : ''}`
      : `${log.Resource || 'Resource'}${log.ResourceId ? ` #${log.ResourceId}` : ''}`;
    return `${actor} performed ${this.formatAction(log.Action).toLowerCase()} on ${rfpPart}.`;
  }

  getDetailChips(details: any): Array<{ label: string; value: string }> {
    if (!details || typeof details !== 'object') return [];
    const labelMap: Record<string, string> = {
      customer_name: 'Client',
      estimated_value: 'Est. Value',
      filename: 'File',
      questions_extracted: 'Questions',
      question_sequence: 'Question #',
      evidence_status: 'Evidence',
      confidence_score: 'Confidence',
      citations_count: 'Citations',
      status: 'Status',
      format: 'Format',
      chunks: 'Chunks',
      updated_fields: 'Updated',
    };
    const skip = new Set(['rfp_id', 'rfp_title', 'question_id', 'chroma_collection', 'tenant_id']);
    const chips: Array<{ label: string; value: string }> = [];
    for (const [key, val] of Object.entries(details)) {
      if (skip.has(key) || val === null || val === undefined || val === '') continue;
      let displayVal = Array.isArray(val) ? val.join(', ') : String(val);
      if (key === 'estimated_value' && !Number.isNaN(Number(val))) {
        displayVal = `$${Number(val).toLocaleString()}`;
      } else if (key === 'confidence_score' && !Number.isNaN(Number(val))) {
        displayVal = `${Math.round(Number(val) * 100)}%`;
      }
      chips.push({ label: labelMap[key] || key, value: displayVal });
    }
    return chips;
  }

  getDotClass(action: string) {
    const a = (action || '').toUpperCase();
    if (a.includes('APPROVE') || a.includes('WON') || a.includes('CREATED')) return 'dot-green';
    if (a.includes('DRAFT') || a.includes('AI')) return 'dot-purple';
    return 'dot-blue';
  }
}
