import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface IntegrationItem {
  id: string;
  name: string;
  description: string;
  connected: boolean;
  iconBg: string;
  iconStroke: string;
}

@Component({
  selector: 'app-settings-integrations',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="settings-page animate-fade-in">
      <div class="settings-header">
        <div class="header-text">
          <div class="header-pretitle">ENTERPRISE ADMINISTRATION</div>
          <h1 class="header-title">Settings &amp; Cloud Integrations</h1>
          <p class="header-desc">
            Manage company profile, AI &amp; ChromaDB RAG defaults, connected document storages, and enterprise security controls.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-primary" (click)="saveSettings()">
            ✓ Save Settings
          </button>
        </div>
      </div>

      <div class="save-toast" *ngIf="saved">
        ✓ Enterprise settings and integration preferences saved.
      </div>

      <div class="settings-sections-grid">
        <!-- Card 1: Company Profile & Branding -->
        <div class="settings-card">
          <div class="card-head">
            <h3>Company Profile &amp; Proposal Branding</h3>
            <p class="card-desc">Configure legal entity identity used across AI response generation and exported proposals.</p>
          </div>

          <div class="form-grid">
            <div class="form-group">
              <label>Legal Company Name</label>
              <input type="text" [(ngModel)]="company.name" placeholder="Enter legal company name" />
            </div>
            <div class="form-group">
              <label>Primary Industry &amp; Domain</label>
              <input type="text" [(ngModel)]="company.industry" placeholder="e.g. Enterprise Cloud & Software" />
            </div>
            <div class="form-group">
              <label>Headquarters &amp; Jurisdiction</label>
              <input type="text" [(ngModel)]="company.location" placeholder="City, Country" />
            </div>
            <div class="form-group">
              <label>Corporate Website</label>
              <input type="url" [(ngModel)]="company.website" placeholder="https://example.com" />
            </div>
          </div>
        </div>

        <!-- Card 2: AI & ChromaDB RAG Engine -->
        <div class="settings-card">
          <div class="card-head">
            <h3>AI &amp; ChromaDB RAG Engine</h3>
            <p class="card-desc">Grounded response synthesis settings using Gemini Flash 2.5 and local ChromaDB vectors.</p>
          </div>

          <div class="form-grid">
            <div class="form-row-2">
              <div class="form-group">
                <label>Primary LLM Model</label>
                <input type="text" [(ngModel)]="ragConfig.model" readonly class="readonly-input" />
              </div>
              <div class="form-group">
                <label>Embedding Model</label>
                <input type="text" [(ngModel)]="ragConfig.embeddingModel" readonly class="readonly-input" />
              </div>
            </div>

            <div class="form-row-2">
              <div class="form-group">
                <label>Default Top-K Chunks</label>
                <input type="number" min="1" max="20" [(ngModel)]="ragConfig.topK" />
              </div>
              <div class="form-group">
                <label>Default Response Tone</label>
                <select [(ngModel)]="ragConfig.tone">
                  <option value="Executive & Concise">Executive &amp; Concise</option>
                  <option value="Technical & Detailed">Technical &amp; Detailed</option>
                  <option value="Compliance & Formal">Compliance &amp; Formal</option>
                </select>
              </div>
            </div>
          </div>

          <div class="toggle-list">
            <div class="toggle-row">
              <div class="toggle-copy">
                <strong>Strict Evidence Grounding Guardrail</strong>
                <p>Mark questions as insufficient evidence when ChromaDB citations lack factual support.</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" [(ngModel)]="ragConfig.strictGrounding" />
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>

        <!-- Card 3: Cloud Storage Integrations -->
        <div class="settings-card">
          <div class="card-head">
            <h3>Cloud Storage &amp; Tender Ingestion</h3>
            <p class="card-desc">Connect enterprise repositories for continuous RAG indexing and notifications.</p>
          </div>

          <div class="integration-list">
            <div class="integration-item" *ngFor="let item of integrations">
              <div class="int-icon" [style.background]="item.iconBg">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" [attr.stroke]="item.iconStroke" stroke-width="2">
                  <path *ngIf="item.id === 'gdrive'" d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                  <rect *ngIf="item.id === 'sharepoint'" x="2" y="2" width="20" height="20" rx="3"></rect>
                  <path *ngIf="item.id === 'slack'" d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
              </div>
              <div class="int-info">
                <strong>{{ item.name }}</strong>
                <span>{{ item.description }}</span>
              </div>
              <button
                type="button"
                class="btn-int-status"
                [class.connected]="item.connected"
                [class.connect]="!item.connected"
                (click)="toggleIntegration(item)"
              >
                {{ item.connected ? 'Connected' : 'Connect' }}
              </button>
            </div>
          </div>
        </div>

        <!-- Card 4: Security, SOC2 & Access -->
        <div class="settings-card">
          <div class="card-head">
            <h3>Enterprise Security &amp; Access Controls</h3>
            <p class="card-desc">SSO configurations, tenant isolation, and compliance audit retention.</p>
          </div>

          <div class="toggle-list">
            <div class="toggle-row">
              <div class="toggle-copy">
                <strong>Enforce SAML 2.0 / Okta SSO</strong>
                <p>Require single sign-on for all proposal authors and reviewers.</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" [(ngModel)]="security.enforceSSO" />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="toggle-row">
              <div class="toggle-copy">
                <strong>Tenant-Isolated Vector Namespaces</strong>
                <p>Enforce strict tenant and RFP metadata filtering across ChromaDB collections.</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" [(ngModel)]="security.encryptEmbeddings" />
                <span class="toggle-slider"></span>
              </label>
            </div>

            <div class="toggle-row">
              <div class="toggle-copy">
                <strong>Audit Trail Retention</strong>
                <p>Maintain immutable action logs across proposal edits, approvals, and exports.</p>
              </div>
              <label class="toggle-switch">
                <input type="checkbox" [(ngModel)]="security.longRetention" />
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-page {
      padding: 0;
      color: #0f172a;
      max-width: 1380px;
      margin: 0 auto;
    }

    .settings-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: 16px;
      margin-bottom: 24px;
    }

    .header-text {
      min-width: 0;
      flex: 1 1 420px;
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
      font-size: 1.55rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 6px 0;
    }

    .header-desc {
      font-size: 0.85rem;
      color: #64748b;
      max-width: 720px;
      margin: 0;
      line-height: 1.5;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }

    .save-toast {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #059669;
      padding: 11px 16px;
      border-radius: 10px;
      font-size: 0.825rem;
      font-weight: 600;
      margin-bottom: 20px;
    }

    .settings-sections-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px;
      align-items: stretch;
    }

    .settings-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 16px;
      padding: 24px;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
      box-sizing: border-box;
    }

    .card-head h3 {
      font-size: 1.02rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 4px 0;
    }

    .card-desc {
      font-size: 0.78rem;
      color: #64748b;
      margin: 0;
      line-height: 1.45;
    }

    .form-grid {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .form-row-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
    }

    .form-group {
      min-width: 0;
    }

    .form-group label {
      display: block;
      font-size: 0.76rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 5px;
    }

    .form-group input,
    .form-group select {
      width: 100%;
      height: 40px;
      box-sizing: border-box;
      padding: 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 9px;
      font-size: 0.83rem;
      color: #0f172a;
      background: #ffffff;
      outline: none;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }

    .form-group input:focus,
    .form-group select:focus {
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
    }

    .form-group input.readonly-input {
      background: #f8fafc;
      color: #475569;
      font-weight: 600;
    }

    .integration-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .integration-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
    }

    .int-icon {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #e2e8f0;
      flex-shrink: 0;
    }

    .int-info {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .int-info strong {
      font-size: 0.83rem;
      color: #0f172a;
      overflow-wrap: anywhere;
    }

    .int-info span {
      font-size: 0.72rem;
      color: #64748b;
      line-height: 1.35;
    }

    .btn-int-status {
      padding: 6px 12px;
      font-size: 0.74rem;
      font-weight: 700;
      border-radius: 7px;
      border: 1px solid transparent;
      cursor: pointer;
      flex-shrink: 0;
      transition: all 0.15s ease;
    }

    .btn-int-status.connected {
      background: #ecfdf5;
      color: #059669;
      border-color: #a7f3d0;
    }

    .btn-int-status.connected:hover {
      background: #d1fae5;
    }

    .btn-int-status.connect {
      background: #ffffff;
      border-color: #cbd5e1;
      color: #334155;
    }

    .btn-int-status.connect:hover {
      border-color: #2563eb;
      color: #2563eb;
      background: #eff6ff;
    }

    .toggle-list {
      display: flex;
      flex-direction: column;
    }

    .toggle-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 13px 0;
      border-top: 1px solid #f1f5f9;
    }

    .toggle-list .toggle-row:first-child {
      border-top: none;
      padding-top: 4px;
    }

    .toggle-copy {
      flex: 1;
      min-width: 0;
    }

    .toggle-copy strong {
      display: block;
      font-size: 0.82rem;
      color: #0f172a;
    }

    .toggle-copy p {
      margin: 3px 0 0 0;
      font-size: 0.73rem;
      color: #64748b;
      line-height: 1.4;
    }

    .toggle-switch {
      position: relative;
      display: inline-block;
      width: 44px;
      height: 24px;
      flex-shrink: 0;
      cursor: pointer;
    }

    .toggle-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }

    .toggle-slider {
      position: absolute;
      inset: 0;
      background: #cbd5e1;
      border-radius: 9999px;
      transition: background 0.2s ease;
    }

    .toggle-slider::before {
      content: '';
      position: absolute;
      width: 18px;
      height: 18px;
      left: 3px;
      top: 3px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.25);
      transition: transform 0.2s ease;
    }

    .toggle-switch input:checked + .toggle-slider {
      background: #2563eb;
    }

    .toggle-switch input:checked + .toggle-slider::before {
      transform: translateX(20px);
    }

    .btn-enterprise {
      padding: 9px 18px;
      font-size: 0.84rem;
      font-weight: 600;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      border: none;
      transition: all 0.15s ease;
    }

    .btn-enterprise-primary {
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #ffffff;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.28);
    }

    .btn-enterprise-primary:hover {
      background: linear-gradient(135deg, #1d4ed8, #1e40af);
      transform: translateY(-1px);
    }

    @media (max-width: 960px) {
      .settings-sections-grid {
        grid-template-columns: 1fr;
      }
    }

    @media (max-width: 600px) {
      .form-row-2 {
        grid-template-columns: 1fr;
      }
    }
  `],
})
export class SettingsIntegrationsComponent implements OnInit {
  private readonly storageKey = 'rfp_assistant_enterprise_settings_v1';
  saved = false;

  company = {
    name: 'Apex Enterprise Technologies Inc.',
    industry: 'Enterprise Software & Cloud Platforms',
    location: 'San Francisco, CA & London, UK',
    website: 'https://apexenterprise.tech',
  };

  ragConfig = {
    model: 'Gemini 2.5 Flash',
    embeddingModel: 'all-MiniLM-L6-v2 (ChromaDB)',
    topK: 5,
    tone: 'Executive & Concise',
    strictGrounding: true,
  };

  integrations: IntegrationItem[] = [
    {
      id: 'gdrive',
      name: 'Google Drive Enterprise',
      description: 'Auto-sync incoming tenders from Shared Drives',
      connected: true,
      iconBg: '#eff6ff',
      iconStroke: '#2563eb',
    },
    {
      id: 'sharepoint',
      name: 'Microsoft SharePoint / OneDrive',
      description: 'Enterprise policy & security document indexing',
      connected: false,
      iconBg: '#f0f9ff',
      iconStroke: '#0284c7',
    },
    {
      id: 'slack',
      name: 'Slack & Microsoft Teams Notifications',
      description: 'Broadcast SLA alerts & approval review requests',
      connected: true,
      iconBg: '#faf5ff',
      iconStroke: '#7c3aed',
    },
  ];

  security = {
    enforceSSO: true,
    encryptEmbeddings: true,
    longRetention: true,
  };

  ngOnInit(): void {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.company) this.company = { ...this.company, ...parsed.company };
        if (parsed.ragConfig) this.ragConfig = { ...this.ragConfig, ...parsed.ragConfig };
        if (parsed.security) this.security = { ...this.security, ...parsed.security };
        if (Array.isArray(parsed.integrations)) {
          this.integrations = this.integrations.map((item) => {
            const match = parsed.integrations.find((x: any) => x.id === item.id);
            return match ? { ...item, connected: Boolean(match.connected) } : item;
          });
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    }
  }

  toggleIntegration(item: IntegrationItem): void {
    item.connected = !item.connected;
    this.persist();
  }

  saveSettings(): void {
    this.persist();
    this.saved = true;
    setTimeout(() => (this.saved = false), 3000);
  }

  private persist(): void {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          company: this.company,
          ragConfig: this.ragConfig,
          security: this.security,
          integrations: this.integrations.map(({ id, connected }) => ({ id, connected })),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}
