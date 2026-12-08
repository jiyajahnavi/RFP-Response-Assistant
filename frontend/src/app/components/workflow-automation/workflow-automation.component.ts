import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-workflow-automation',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="automation-page animate-fade-in">
      <div class="automation-header">
        <div>
          <div class="header-pretitle">AI ORCHESTRATION & ENGINE RULES</div>
          <h1 class="header-title">Workflow Automation & Engine Builder</h1>
          <p class="header-desc">
            Configure how the AI agent operates: model routing, mandatory approval stages, automated grounding thresholds, SLA alert triggers, and document export rules.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-primary" (click)="saveConfig()">
            ✓ Save Workflow Profile
          </button>
        </div>
      </div>

      <!-- Config Saved Banner -->
      <div class="save-banner" *ngIf="savedBanner">
        ✓ Automation rules and model thresholds saved successfully.
      </div>

      <!-- Settings Cards Grid -->
      <div class="config-grid">
        <!-- 1. AI Model & Reasoning Engine -->
        <div class="config-card">
          <div class="card-head">
            <span class="step-num">01</span>
            <h3>AI Model & LLM Orchestration</h3>
          </div>
          <p class="card-desc">Choose primary and fallback models for proposal drafting, classification, and grounding.</p>

          <div class="form-item">
            <label>Primary Generation LLM</label>
            <select [(ngModel)]="modelConfig.primaryModel">
              <option value="gemini-2.0-flash">Gemini 2.0 Flash (Low-Latency Enterprise Production)</option>
              <option value="gemini-1.5-pro">Gemini 1.5 Pro (Deep Reasoning & Long-Context SOW)</option>
              <option value="claude-3-5-sonnet">Claude 3.5 Sonnet (Nuanced Legal Drafting)</option>
            </select>
          </div>

          <div class="form-item">
            <label>Minimum Evidence Grounding Threshold</label>
            <div class="slider-row">
              <input type="range" min="60" max="95" [(ngModel)]="modelConfig.confidenceThreshold" />
              <span class="range-val">{{ modelConfig.confidenceThreshold }}%</span>
            </div>
            <span class="hint">Responses scoring below this threshold will automatically be flagged for human review.</span>
          </div>

          <div class="toggle-row">
            <div>
              <strong>Auto-Generate Drafts on RFP Ingestion</strong>
              <p>Immediately run RAG drafting when an RFP document is shredded.</p>
            </div>
            <input type="checkbox" [(ngModel)]="modelConfig.autoDraft" />
          </div>
        </div>

        <!-- 2. Governance Approval Pipeline -->
        <div class="config-card">
          <div class="card-head">
            <span class="step-num">02</span>
            <h3>Mandatory Approval Gates</h3>
          </div>
          <p class="card-desc">Define required stakeholder sign-offs before a proposal can be marked 'Approved'.</p>

          <div class="gate-checklist">
            <label class="gate-item">
              <input type="checkbox" [(ngModel)]="gates.technical" />
              <div>
                <strong>Technical Lead Review</strong>
                <span>Validates architecture diagrams, SLAs, and technical viability.</span>
              </div>
            </label>
            <label class="gate-item">
              <input type="checkbox" [(ngModel)]="gates.legal" />
              <div>
                <strong>Legal & Regulatory Counsel</strong>
                <span>Scrutinizes indemnity caps, liabilities, and data sovereignty.</span>
              </div>
            </label>
            <label class="gate-item">
              <input type="checkbox" [(ngModel)]="gates.commercial" />
              <div>
                <strong>Finance & Commercial Lead</strong>
                <span>Confirms staffing pricing, discount models, and rate cards.</span>
              </div>
            </label>
            <label class="gate-item">
              <input type="checkbox" [(ngModel)]="gates.executive" />
              <div>
                <strong>Company Manager Final Release</strong>
                <span>Final executive lock prior to client distribution.</span>
              </div>
            </label>
          </div>
        </div>

        <!-- 3. Knowledge Retrieval Rules -->
        <div class="config-card">
          <div class="card-head">
            <span class="step-num">03</span>
            <h3>RAG Grounding & Citations</h3>
          </div>
          <p class="card-desc">Control which organizational knowledge bases are referenced during generation.</p>

          <div class="toggle-row">
            <div>
              <strong>Enforce Document Excerpt Citations</strong>
              <p>Force every generated paragraph to include page/section citations.</p>
            </div>
            <input type="checkbox" [(ngModel)]="ragConfig.enforceCitations" />
          </div>

          <div class="toggle-row">
            <div>
              <strong>Exclude Expired Certifications</strong>
              <p>Automatically suppress SOC2 or ISO certificates expired over 30 days.</p>
            </div>
            <input type="checkbox" [(ngModel)]="ragConfig.excludeExpired" />
          </div>

          <div class="form-item" style="margin-top: 14px;">
            <label>Auto-Promote Approved Responses to RAG Library</label>
            <select [(ngModel)]="ragConfig.autoPromote">
              <option value="always">Always Auto-Index on Approval</option>
              <option value="manager_prompt">Ask Manager on Final Sign-off</option>
              <option value="manual">Manual Selection Only</option>
            </select>
          </div>
        </div>

        <!-- 4. Export & Templates -->
        <div class="config-card">
          <div class="card-head">
            <span class="step-num">04</span>
            <h3>Export Templates & Deliverables</h3>
          </div>
          <p class="card-desc">Configure automated generation of Word, PDF, and Excel deliverables.</p>

          <div class="form-item">
            <label>Default Enterprise Document Template</label>
            <select [(ngModel)]="exportConfig.template">
              <option value="modern_blue">Zentriq Enterprise Modern (Navy &amp; Slate)</option>
              <option value="minimalist">Minimalist Swiss Black & White</option>
              <option value="gov_contract">Federal & Defense Standard SOW Format</option>
            </select>
          </div>

          <div class="toggle-row">
            <div>
              <strong>Include Compliance Matrix in PDF Appendices</strong>
              <p>Appends requirement checklist and verification table to final proposal.</p>
            </div>
            <input type="checkbox" [(ngModel)]="exportConfig.includeCompliance" />
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .automation-page {
      padding: 0;
      color: #0f172a;
    }

    .automation-header {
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

    .save-banner {
      background: #f5f3ff;
      border: 1px solid #ddd6fe;
      color: #6d28d9;
      padding: 10px 16px;
      border-radius: 12px;
      font-size: 0.825rem;
      font-weight: 600;
      margin-bottom: 20px;
    }

    .config-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }

    .config-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 22px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      display: flex;
      flex-direction: column;
    }

    .card-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 6px;
    }

    .step-num {
      font-size: 0.725rem;
      font-weight: 800;
      background: #f5f3ff;
      color: #7c3aed;
      padding: 3px 8px;
      border-radius: 10px;
    }

    .card-head h3 {
      font-size: 1rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0;
    }

    .card-desc {
      font-size: 0.775rem;
      color: #64748b;
      margin: 0 0 16px 0;
      line-height: 1.4;
    }

    .form-item {
      display: flex;
      flex-direction: column;
      gap: 6px;
      margin-bottom: 14px;
    }

    .form-item label {
      font-size: 0.775rem;
      font-weight: 700;
      color: #334155;
    }

    .form-item select {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 8px 12px;
      font-size: 0.8rem;
      color: #0f172a;
      outline: none;
    }

    .slider-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .slider-row input[type="range"] {
      flex: 1;
    }

    .range-val {
      font-size: 0.85rem;
      font-weight: 800;
      color: #7c3aed;
      width: 44px;
    }

    .hint {
      font-size: 0.7rem;
      color: #64748b;
    }

    .toggle-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 0;
      border-top: 1px solid #f1f5f9;
    }

    .toggle-row strong {
      display: block;
      font-size: 0.775rem;
      color: #0f172a;
    }

    .toggle-row p {
      margin: 2px 0 0 0;
      font-size: 0.7rem;
      color: #64748b;
    }

    .gate-checklist {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .gate-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 10px 12px;
      cursor: pointer;
    }

    .gate-item strong {
      display: block;
      font-size: 0.775rem;
      color: #0f172a;
    }

    .gate-item span {
      font-size: 0.7rem;
      color: #64748b;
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
    }

    .btn-enterprise-primary {
      background: #7c3aed;
      color: #ffffff;
    }
  `],
})
export class WorkflowAutomationComponent {
  savedBanner = false;

  modelConfig = {
    primaryModel: 'gemini-2.0-flash',
    confidenceThreshold: 85,
    autoDraft: true,
  };

  gates = {
    technical: true,
    legal: true,
    commercial: true,
    executive: true,
  };

  ragConfig = {
    enforceCitations: true,
    excludeExpired: true,
    autoPromote: 'manager_prompt',
  };

  exportConfig = {
    template: 'modern_blue',
    includeCompliance: true,
  };

  saveConfig() {
    this.savedBanner = true;
    setTimeout(() => (this.savedBanner = false), 3000);
  }
}
