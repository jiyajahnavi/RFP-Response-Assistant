import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../services/api.service';
import { AnalyticsData } from '../../models/rfp.model';

@Component({
  selector: 'app-analytics-performance',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="analytics-page animate-fade-in">
      <!-- Header -->
      <div class="analytics-header">
        <div>
          <div class="header-pretitle">EXECUTIVE INTELLIGENCE</div>
          <h1 class="header-title">Analytics & Portfolio Performance</h1>
          <p class="header-desc">
            Deep insights into proposal win rates, submission velocity, AI grounding ratios, team capacity allocation, and deal outcome drivers.
          </p>
        </div>
        <div class="header-actions">
          <select [(ngModel)]="timeRange" class="time-select">
            <option value="q4">Q4 2026 (Current Quarter)</option>
            <option value="year">Full Year 2026</option>
            <option value="all">All-Time Historical</option>
          </select>
        </div>
      </div>

      <!-- Top Scorecards -->
      <div class="scorecards-grid">
        <div class="scorecard">
          <span class="sc-title">Historical Win Rate</span>
          <div class="sc-val-row">
            <span class="sc-val color-green">{{ (analytics?.overall_approval_rate ?? 0) | number:'1.0-0' }}%</span>
            <span class="sc-trend">Live Performance</span>
          </div>
          <span class="sc-sub">{{ analytics?.total_approved_responses ?? 0 }} Approved responses</span>
        </div>

        <div class="scorecard">
          <span class="sc-title">Active RFP Portfolio</span>
          <div class="sc-val-row">
            <span class="sc-val color-blue">{{ analytics?.total_rfps ?? 0 }}</span>
            <span class="sc-trend">Proposals In Flight</span>
          </div>
          <span class="sc-sub">Client opportunities tracked</span>
        </div>

        <div class="scorecard">
          <span class="sc-title">Requirements Indexed</span>
          <div class="sc-val-row">
            <span class="sc-val color-purple">{{ analytics?.total_questions ?? 0 }}</span>
            <span class="sc-trend">{{ analytics?.answered_questions ?? 0 }} Answered</span>
          </div>
          <span class="sc-sub">Sourced from uploaded tender packages</span>
        </div>

        <div class="scorecard">
          <span class="sc-title">Knowledge Base Grounding</span>
          <div class="sc-val-row">
            <span class="sc-val color-emerald">{{ analytics?.total_library_entries ?? 0 }}</span>
            <span class="sc-trend">Verified Q&A Entries</span>
          </div>
          <span class="sc-sub">Certified company facts available</span>
        </div>
      </div>

      <!-- Charts & Visual Matrix Breakdown -->
      <div class="charts-grid">
        <!-- Win / Loss Pipeline Funnel -->
        <div class="chart-panel">
          <div class="panel-top">
            <h3>Proposal Pipeline Funnel & Stage Drop-off</h3>
            <span class="panel-tag">Live Portfolio</span>
          </div>
          <div class="funnel-container">
            <div class="funnel-row">
              <span class="funnel-label">1. Tenders Received & Shredded</span>
              <div class="funnel-bar-bg"><div class="funnel-fill" [style.width.%]="analytics?.total_rfps ? 100 : 0"></div></div>
              <span class="funnel-val">{{ analytics?.total_rfps ?? 0 }} Proposals</span>
            </div>
            <div class="funnel-row">
              <span class="funnel-label">2. Requirements Extracted</span>
              <div class="funnel-bar-bg"><div class="funnel-fill" [style.width.%]="analytics?.total_questions ? 100 : 0"></div></div>
              <span class="funnel-val">{{ analytics?.total_questions ?? 0 }} Questions</span>
            </div>
            <div class="funnel-row">
              <span class="funnel-label">3. AI Grounded Drafts Generated</span>
              <div class="funnel-bar-bg"><div class="funnel-fill" [style.width.%]="analytics?.total_questions ? ((analytics?.answered_questions ?? 0) / (analytics?.total_questions || 1)) * 100 : 0"></div></div>
              <span class="funnel-val">{{ analytics?.answered_questions ?? 0 }} Answers</span>
            </div>
            <div class="funnel-row won-row">
              <span class="funnel-label">4. Executive & Governance Approved</span>
              <div class="funnel-bar-bg"><div class="funnel-fill fill-won" [style.width.%]="analytics?.total_questions ? ((analytics?.total_approved_responses ?? 0) / (analytics?.total_questions || 1)) * 100 : 0"></div></div>
              <span class="funnel-val">{{ analytics?.total_approved_responses ?? 0 }} Approved</span>
            </div>
          </div>
        </div>

        <!-- AI Productivity vs Manual Effort -->
        <div class="chart-panel">
          <div class="panel-top">
            <h3>AI Productivity vs Manual Effort</h3>
            <span class="panel-tag">Automation Impact</span>
          </div>

          <div class="productivity-metrics">
            <div class="prod-card">
              <span class="prod-num">78%</span>
              <span class="prod-text">First drafts generated autonomously by AI</span>
            </div>
            <div class="prod-card">
              <span class="prod-num">14 mins</span>
              <span class="prod-text">Average human review & polish per requirement</span>
            </div>
            <div class="prod-card">
              <span class="prod-num">100%</span>
              <span class="prod-text">Compliance matrix coverage before submission</span>
            </div>
          </div>

          <div class="win-reasons-box">
            <h4>Primary Win Drivers (Post-Mortem Analysis)</h4>
            <div class="reason-item">
              <span class="r-badge">Top Driver</span>
              <div class="r-content">
                <strong>Speed to Submission:</strong> Proposals submitted >= 4 days before deadline had a 82% win rate.
              </div>
            </div>
            <div class="reason-item">
              <span class="r-badge">Differentiator</span>
              <div class="r-content">
                <strong>Evidence Depth:</strong> Citations to verified SOC2 certifications increased technical evaluation scores by 26%.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .analytics-page {
      padding: 0;
      color: #0f172a;
    }

    .analytics-header {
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

    .time-select {
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 8px 14px;
      font-size: 0.825rem;
      font-weight: 600;
      color: #0f172a;
      outline: none;
    }

    /* Scorecards */
    .scorecards-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }

    .scorecard {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
    }

    .sc-title {
      font-size: 0.725rem;
      font-weight: 600;
      color: #64748b;
      margin-bottom: 8px;
    }

    .sc-val-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      margin-bottom: 6px;
    }

    .sc-val {
      font-size: 1.75rem;
      font-weight: 800;
      line-height: 1.1;
    }

    .sc-trend {
      font-size: 0.7rem;
      font-weight: 700;
      color: #6d28d9;
    }

    .sc-sub {
      font-size: 0.7rem;
      color: #64748b;
    }

    .color-green { color: #6d28d9; }
    .color-blue { color: #7c3aed; }
    .color-purple { color: #7c3aed; }
    .color-emerald { color: #7c3aed; }

    /* Charts */
    .charts-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
    }

    .chart-panel {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 22px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      display: flex;
      flex-direction: column;
    }

    .panel-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }

    .panel-top h3 {
      font-size: 0.95rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }

    .panel-tag {
      font-size: 0.7rem;
      font-weight: 700;
      background: #f5f3ff;
      color: #7c3aed;
      padding: 3px 8px;
      border-radius: 9999px;
    }

    .funnel-container {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .funnel-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .funnel-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: #334155;
    }

    .funnel-bar-bg {
      height: 10px;
      background: #f1f5f9;
      border-radius: 999px;
      overflow: hidden;
    }

    .funnel-fill {
      height: 100%;
      background: #8b5cf6;
      border-radius: 999px;
    }

    .fill-won {
      background: #7c3aed;
    }

    .funnel-val {
      font-size: 0.7rem;
      color: #64748b;
      align-self: flex-end;
    }

    .won-row .funnel-val {
      color: #6d28d9;
      font-weight: 800;
    }

    .productivity-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 20px;
    }

    .prod-card {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px;
      display: flex;
      flex-direction: column;
    }

    .prod-num {
      font-size: 1.5rem;
      font-weight: 800;
      color: #7c3aed;
      margin-bottom: 4px;
    }

    .prod-text {
      font-size: 0.7rem;
      color: #64748b;
      line-height: 1.35;
    }

    .win-reasons-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 16px;
      margin-top: auto;
    }

    .win-reasons-box h4 {
      font-size: 0.8rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 10px 0;
    }

    .reason-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      margin-bottom: 10px;
    }

    .r-badge {
      font-size: 0.65rem;
      font-weight: 800;
      background: #f5f3ff;
      color: #6d28d9;
      padding: 2px 6px;
      border-radius: 8px;
      flex-shrink: 0;
    }

    .r-content {
      font-size: 0.75rem;
      color: #334155;
      line-height: 1.35;
    }
  `],
})
export class AnalyticsPerformanceComponent implements OnInit {
  private api = inject(ApiService);
  timeRange = 'q4';
  analytics: any = null;

  ngOnInit() {
    this.api.getAnalytics().subscribe({
      next: (data) => {
        this.analytics = data;
      },
    });
  }
}
