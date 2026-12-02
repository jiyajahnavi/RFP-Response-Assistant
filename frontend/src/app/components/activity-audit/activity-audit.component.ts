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
                <span class="action-badge">{{ log.Action }}</span>
                <span class="entity-badge" *ngIf="log.EntityType">{{ log.EntityType }} #{{ log.EntityId }}</span>
              </div>
              <div class="entry-content">
                <strong>User #{{ log.UserId || 1 }} performed action on RFP #{{ log.RfpId || 1 }}.</strong>
                <p *ngIf="log.Details">{{ formatDetails(log.Details) }}</p>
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
      border-radius: 8px;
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
      background: #2563eb;
      border: 2px solid #ffffff;
      box-shadow: 0 0 0 2px #bfdbfe;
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
      margin-bottom: 6px;
    }

    .action-badge {
      font-size: 0.7rem;
      font-weight: 800;
      background: #eff6ff;
      color: #2563eb;
      padding: 2px 8px;
      border-radius: 4px;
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

    .dot-green { background: #10b981; box-shadow: 0 0 0 2px #a7f3d0; }
    .dot-purple { background: #8b5cf6; box-shadow: 0 0 0 2px #ddd6fe; }
    .dot-blue { background: #2563eb; box-shadow: 0 0 0 2px #bfdbfe; }

    .btn-enterprise {
      padding: 8px 14px;
      font-size: 0.775rem;
      font-weight: 600;
      border-radius: 8px;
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
    return this.logs.filter(
      (l) =>
        l.Action.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        (l.EntityType && l.EntityType.toLowerCase().includes(this.searchQuery.toLowerCase()))
    );
  }

  getDotClass(action: string) {
    if (action.includes('Approve') || action.includes('Won')) return 'dot-green';
    if (action.includes('Draft') || action.includes('AI')) return 'dot-purple';
    return 'dot-blue';
  }

  formatDetails(details: any): string {
    if (typeof details === 'string') return details;
    return JSON.stringify(details);
  }
}
