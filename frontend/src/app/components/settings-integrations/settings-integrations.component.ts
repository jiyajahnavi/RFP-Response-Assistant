import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-settings-integrations',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="settings-page animate-fade-in">
      <div class="settings-header">
        <div>
          <div class="header-pretitle">ENTERPRISE ADMINISTRATION</div>
          <h1 class="header-title">Settings & Cloud Integrations</h1>
          <p class="header-desc">
            Manage company profile, enterprise team roles, connected document cloud storages (Google Drive, SharePoint), and external notification webhooks.
          </p>
        </div>
        <div class="header-actions">
          <button class="btn-enterprise btn-enterprise-primary" (click)="saveSettings()">
            ✓ Save Settings
          </button>
        </div>
      </div>

      <div class="save-toast" *ngIf="saved">
        ✓ Enterprise settings and integration credentials saved.
      </div>

      <div class="settings-sections-grid">
        <!-- Company Profile & Branding -->
        <div class="settings-card">
          <h3>Company Profile & Proposal Branding</h3>
          <p class="card-desc">Configure legal entity identity used across AI response generation and cover letters.</p>
          
          <div class="form-group">
            <label>Legal Company Name</label>
            <input type="text" [(ngModel)]="company.name" />
          </div>
          <div class="form-group">
            <label>Primary Industry & Domain</label>
            <input type="text" [(ngModel)]="company.industry" />
          </div>
          <div class="form-group">
            <label>Headquarters & Jurisdiction</label>
            <input type="text" [(ngModel)]="company.location" />
          </div>
          <div class="form-group">
            <label>Corporate Website</label>
            <input type="text" [(ngModel)]="company.website" />
          </div>
        </div>

        <!-- Cloud Storage Integrations -->
        <div class="settings-card">
          <h3>Cloud Storage & Tender Ingestion</h3>
          <p class="card-desc">Connect enterprise repositories for continuous RAG indexing and document sync.</p>

          <div class="integration-item">
            <div class="int-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
              </svg>
            </div>
            <div class="int-info">
              <strong>Google Drive Enterprise</strong>
              <span>Auto-sync incoming tenders from Shared Drives</span>
            </div>
            <button class="btn-int-status connected">Connected</button>
          </div>

          <div class="integration-item">
            <div class="int-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0078d4" stroke-width="2">
                <rect x="2" y="2" width="20" height="20" rx="3"></rect>
              </svg>
            </div>
            <div class="int-info">
              <strong>Microsoft SharePoint / OneDrive</strong>
              <span>Enterprise policy & security document indexing</span>
            </div>
            <button class="btn-int-status connect">Connect</button>
          </div>

          <div class="integration-item">
            <div class="int-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#4a154b" stroke-width="2">
                <rect x="3" y="3" width="18" height="18" rx="4"></rect>
              </svg>
            </div>
            <div class="int-info">
              <strong>Slack & Microsoft Teams Notifications</strong>
              <span>Broadcast SLA alerts & approval review requests</span>
            </div>
            <button class="btn-int-status connected">Connected</button>
          </div>
        </div>

        <!-- Security, SOC2 & Access -->
        <div class="settings-card">
          <h3>Enterprise Security & Access Controls</h3>
          <p class="card-desc">SSO configurations, session lifetimes, and encryption enforcement.</p>

          <div class="toggle-row">
            <div>
              <strong>Enforce SAML 2.0 / Okta SSO</strong>
              <p>Require single sign-on for all proposal authors and reviewers.</p>
            </div>
            <input type="checkbox" [(ngModel)]="security.enforceSSO" />
          </div>

          <div class="toggle-row">
            <div>
              <strong>AES-256 Vector Index Encryption</strong>
              <p>Hardware-level encryption for indexed proposal knowledge embeddings.</p>
            </div>
            <input type="checkbox" [(ngModel)]="security.encryptEmbeddings" />
          </div>

          <div class="toggle-row">
            <div>
              <strong>Audit Trail Retention</strong>
              <p>Maintain immutable logs for a minimum of 7 years (SOC2 compliance).</p>
            </div>
            <input type="checkbox" [(ngModel)]="security.longRetention" />
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .settings-page {
      padding: 0;
      color: #0f172a;
    }

    .settings-header {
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

    .save-toast {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #059669;
      padding: 10px 16px;
      border-radius: 8px;
      font-size: 0.825rem;
      font-weight: 600;
      margin-bottom: 20px;
    }

    .settings-sections-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }

    .settings-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 22px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
      display: flex;
      flex-direction: column;
    }

    .settings-card h3 {
      font-size: 1rem;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 4px 0;
    }

    .card-desc {
      font-size: 0.75rem;
      color: #64748b;
      margin: 0 0 16px 0;
    }

    .form-group {
      margin-bottom: 12px;
    }

    .form-group label {
      display: block;
      font-size: 0.75rem;
      font-weight: 700;
      color: #334155;
      margin-bottom: 4px;
    }

    .form-group input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px 12px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 0.825rem;
      outline: none;
    }

    .integration-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      margin-bottom: 10px;
    }

    .int-icon {
      width: 40px;
      height: 40px;
      border-radius: 8px;
      background: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 1px solid #e2e8f0;
      flex-shrink: 0;
    }

    .int-info {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .int-info strong {
      font-size: 0.8rem;
      color: #0f172a;
    }

    .int-info span {
      font-size: 0.7rem;
      color: #64748b;
    }

    .btn-int-status {
      padding: 6px 12px;
      font-size: 0.725rem;
      font-weight: 700;
      border-radius: 6px;
      border: 1px solid transparent;
      cursor: pointer;
    }

    .btn-int-status.connected {
      background: #ecfdf5;
      color: #059669;
      border-color: #a7f3d0;
    }

    .btn-int-status.connect {
      background: #ffffff;
      border-color: #cbd5e1;
      color: #334155;
    }

    .toggle-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 0;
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
    }

    .btn-enterprise-primary {
      background: #2563eb;
      color: #ffffff;
    }
  `],
})
export class SettingsIntegrationsComponent {
  saved = false;

  company = {
    name: 'Apex Enterprise Technologies Inc.',
    industry: 'Enterprise Software & Cloud Platforms',
    location: 'San Francisco, CA & London, UK',
    website: 'https://apexenterprise.tech',
  };

  security = {
    enforceSSO: true,
    encryptEmbeddings: true,
    longRetention: true,
  };

  saveSettings() {
    this.saved = true;
    setTimeout(() => (this.saved = false), 3000);
  }
}
