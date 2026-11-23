import { Component, OnInit, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router, NavigationEnd } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs/operators';
import { ApiService } from './services/api.service';
import { AuthService } from './services/auth.service';
import { NotificationItem } from './models/rfp.model';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, FormsModule],
  template: `
    <!-- Top-Level Route Outlet if on /login page -->
    <ng-container *ngIf="isAuthPage">
      <router-outlet></router-outlet>
    </ng-container>

    <!-- Main Enterprise Platform Shell for Authenticated Managers & Staff -->
    <div class="enterprise-layout" [class.sidebar-collapsed]="sidebarCollapsed" *ngIf="!isAuthPage">
      <!-- Enterprise Sidebar (Monochrome Black/White) -->
      <aside class="enterprise-sidebar">
        <!-- Brand Header -->
        <div class="sidebar-brand">
          <div class="brand-badge">
            <span class="brand-monochrome-dot"></span>
            <div class="brand-logo-icon">RFP</div>
          </div>
          <div class="brand-info" *ngIf="!sidebarCollapsed">
            <h1 class="brand-title">RFP RESPONSE ASSISTANT</h1>
          </div>
          <button class="collapse-toggle-btn" (click)="toggleSidebar()" [title]="sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path [attr.d]="sidebarCollapsed ? 'M9 18l6-6-6-6' : 'M15 18l-6-6 6-6'" />
            </svg>
          </button>
        </div>

        <!-- Navigation Links -->
        <div class="sidebar-scroll">
          <div class="nav-section-label" *ngIf="!sidebarCollapsed">WORKSPACE</div>
          <nav class="nav-menu">
            <a routerLink="/" routerLinkActive="active-nav" [routerLinkActiveOptions]="{ exact: true }" class="nav-item">
              <span class="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="7" height="9" rx="1.5" />
                  <rect x="14" y="3" width="7" height="5" rx="1.5" />
                  <rect x="14" y="12" width="7" height="9" rx="1.5" />
                  <rect x="3" y="16" width="7" height="5" rx="1.5" />
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Executive Cockpit</span>
            </a>

            <a routerLink="/library" routerLinkActive="active-nav" class="nav-item">
              <span class="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                  <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Response Library (RAG)</span>
            </a>
          </nav>

          <div class="nav-section-label" *ngIf="!sidebarCollapsed">ADMINISTRATION</div>
          <nav class="nav-menu">
            <div class="nav-item static-nav-item">
              <span class="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Enterprise Security</span>
              <span class="nav-pill" *ngIf="!sidebarCollapsed">SOC2</span>
            </div>

            <div class="nav-item static-nav-item">
              <span class="nav-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="8.5" cy="7" r="4" />
                  <line x1="20" y1="8" x2="20" y2="14" />
                  <line x1="23" y1="11" x2="17" y2="11" />
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Team & Roles</span>
              <span class="nav-pill" *ngIf="!sidebarCollapsed">{{ currentUser?.role || 'Staff' }}</span>
            </div>
          </nav>
        </div>

        <!-- Sidebar User Card with Profile & Settings Trigger -->
        <div class="sidebar-user" *ngIf="!sidebarCollapsed" (click)="openSettingsModal()" title="Open Profile & Workspace Settings">
          <div class="user-avatar-interactive">
            <span *ngIf="!currentUser?.avatar_url">{{ userInitials }}</span>
            <img *ngIf="currentUser?.avatar_url" [src]="currentUser?.avatar_url" class="avatar-img" alt="avatar" />
            <div class="online-indicator"></div>
          </div>
          <div class="user-details">
            <span class="user-name">{{ currentUser?.display_name || currentUser?.DisplayName || 'Enterprise User' }}</span>
            <span class="user-role">{{ currentUser?.role || currentUser?.Role || 'Company Manager' }}</span>
          </div>
          <button class="settings-trigger-btn" (click)="$event.stopPropagation(); openSettingsModal()" title="Edit Profile & Settings">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </button>
        </div>
      </aside>

      <!-- Main Application Shell -->
      <div class="enterprise-main">
        <!-- Top Navigation Bar -->
        <header class="enterprise-header">
          <!-- Global Search -->
          <div class="header-search">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input type="text" class="search-input" placeholder="Search RFPs, knowledge base, compliance clauses... (Cmd+K)" />
            <kbd class="search-kbd">⌘K</kbd>
          </div>

          <!-- Header Right Utilities -->
          <div class="header-actions">
            <!-- AI Engine Status Pill (Black & White) -->
            <div class="ai-status-badge" [class.ai-online]="backendOnline">
              <span class="status-indicator-dot"></span>
              <span class="ai-label">Gemini AI</span>
              <span class="ai-sublabel">RAG Engine Active</span>
            </div>

            <!-- Notifications Bell -->
            <div class="notifications-wrapper">
              <button class="icon-button" (click)="toggleNotifications()" title="Notifications">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span class="notification-badge" *ngIf="unreadNotificationCount > 0">{{ unreadNotificationCount }}</span>
              </button>

              <!-- Notifications Dropdown -->
              <div class="notifications-dropdown glass-panel" *ngIf="showNotifications">
                <div class="dropdown-header">
                  <span>Notifications</span>
                  <span class="unread-count">{{ notifications.length }} recent</span>
                </div>
                <div class="notifications-list">
                  <div class="notification-row" *ngFor="let n of notifications">
                    <div class="notif-bullet"></div>
                    <div class="notif-content">
                      <div class="notif-title">{{ n.Title }}</div>
                      <div class="notif-msg">{{ n.Message }}</div>
                    </div>
                  </div>
                  <div class="notification-empty" *ngIf="notifications.length === 0">
                    No new alerts or risk triggers.
                  </div>
                </div>
              </div>
            </div>

            <!-- User Workspace Pill -->
            <div class="user-pill">
              <div class="user-dot"></div>
              <span>{{ currentUser?.company || 'Corporate Enterprise' }}</span>
            </div>
          </div>
        </header>

        <!-- Router Content Viewport -->
        <main class="enterprise-content">
          <router-outlet></router-outlet>
        </main>
      </div>

      <!-- Profile & Settings Modal -->
      <div class="settings-modal-backdrop" *ngIf="showSettingsModal" (click)="closeSettingsModal()">
        <div class="settings-modal-card glass-panel" (click)="$event.stopPropagation()">
          <div class="settings-modal-header">
            <div class="settings-header-info">
              <h2 class="settings-title">Profile & Workspace Settings</h2>
              <p class="settings-subtitle">Manage your manager/staff credentials, company identity, and proposal preferences.</p>
            </div>
            <button class="modal-close-btn" (click)="closeSettingsModal()" title="Close Settings">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="settings-tabs">
            <button class="settings-tab" [class.active-tab]="activeSettingsTab === 'profile'" (click)="activeSettingsTab = 'profile'">
              Profile Information
            </button>
            <button class="settings-tab" [class.active-tab]="activeSettingsTab === 'workspace'" (click)="activeSettingsTab = 'workspace'">
              Organization & AI Setup
            </button>
          </div>

          <!-- Alert / Status Feedback -->
          <div class="settings-feedback error" *ngIf="settingsError">{{ settingsError }}</div>
          <div class="settings-feedback success" *ngIf="settingsSuccess">{{ settingsSuccess }}</div>

          <!-- Tab 1: Profile Information -->
          <div class="settings-body" *ngIf="activeSettingsTab === 'profile'">
            <div class="avatar-hero-section">
              <div class="user-avatar-large">
                <span *ngIf="!currentUser?.avatar_url">{{ userInitials }}</span>
                <img *ngIf="currentUser?.avatar_url" [src]="currentUser?.avatar_url" class="avatar-img-large" alt="avatar" />
              </div>
              <div class="avatar-hero-meta">
                <div class="user-display-email">{{ currentUser?.email }}</div>
                <div class="user-auth-tag">Authenticated via {{ (currentUser?.auth_provider || 'Google') | uppercase }}</div>
              </div>
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Full Name</label>
              <input type="text" class="input-enterprise settings-input" [(ngModel)]="editProfileName" placeholder="e.g. Sarah Jenkins" />
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Role in Organization</label>
              <select class="input-enterprise settings-input select-dark" [(ngModel)]="editProfileRole">
                <option value="Company Manager">Company Manager (Executive / Proposal Lead)</option>
                <option value="Proposal Staff">Proposal Staff (Specialist / RFP Author)</option>
                <option value="Reviewer">Compliance Reviewer / Auditor</option>
                <option value="Admin">System Administrator</option>
              </select>
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Company / Enterprise</label>
              <input type="text" class="input-enterprise settings-input" [(ngModel)]="editProfileCompany" placeholder="e.g. Acme Aerospace Corp" />
            </div>
          </div>

          <!-- Tab 2: Workspace & AI Setup -->
          <div class="settings-body" *ngIf="activeSettingsTab === 'workspace'">
            <div class="settings-form-row">
              <label class="settings-label">RFP Evidence Verification Mode</label>
              <select class="input-enterprise settings-input select-dark" [(ngModel)]="evidenceMode">
                <option value="strict">Strict (Require 100% cited company document grounding)</option>
                <option value="balanced">Balanced (Prioritize knowledge library with contextual synthesis)</option>
                <option value="exploratory">Exploratory (Allow drafting with unverified flags)</option>
              </select>
              <span class="settings-hint">Configures how aggressively the RAG retrieval engine validates claims.</span>
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Default Proposal Currency & Locale</label>
              <input type="text" class="input-enterprise settings-input" [(ngModel)]="defaultCurrency" placeholder="USD ($) - United States" />
            </div>

            <div class="settings-info-box">
              <div class="info-title">Connected AI Proposal Models</div>
              <div class="info-desc">Connected to Google Gemini API for real-time requirement decomposition, risk radar scans, and grounded drafting.</div>
            </div>
          </div>

          <div class="settings-modal-footer">
            <button class="btn-enterprise btn-enterprise-danger" (click)="logout(); closeSettingsModal()">
              Sign Out
            </button>
            <div class="footer-right-actions">
              <button class="btn-enterprise btn-enterprise-secondary" (click)="closeSettingsModal()">
                Cancel
              </button>
              <button class="btn-enterprise btn-enterprise-primary" (click)="saveProfileSettings()" [disabled]="savingSettings">
                <span *ngIf="!savingSettings">Save Changes</span>
                <span *ngIf="savingSettings">Saving...</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .enterprise-layout {
      display: flex;
      height: 100vh;
      width: 100vw;
      overflow: hidden;
      background: var(--bg-primary);
    }

    /* Sidebar */
    .enterprise-sidebar {
      width: 260px;
      height: 100%;
      background: rgba(10, 10, 10, 0.96);
      border-right: 1px solid var(--glass-border);
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      transition: width var(--transition-normal);
      z-index: 40;
    }

    .enterprise-layout.sidebar-collapsed .enterprise-sidebar {
      width: 76px;
    }

    .sidebar-brand {
      height: 64px;
      padding: 0 18px;
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid var(--glass-border);
    }

    .brand-badge {
      position: relative;
      width: 36px;
      height: 36px;
      border-radius: var(--radius-md);
      background: #ffffff;
      color: #000000;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.9rem;
      flex-shrink: 0;
      box-shadow: 0 2px 10px rgba(255, 255, 255, 0.2);
    }

    .brand-monochrome-dot {
      position: absolute;
      top: -2px;
      right: -2px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ffffff;
      border: 2px solid #000000;
    }

    .brand-info {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .brand-title {
      font-size: 0.95rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      color: #ffffff;
      margin: 0;
      line-height: 1.2;
    }

    .brand-tag {
      font-size: 0.65rem;
      color: var(--text-dim);
      font-weight: 600;
      letter-spacing: 0.1em;
    }

    .collapse-toggle-btn {
      margin-left: auto;
      background: transparent;
      border: none;
      color: var(--text-dim);
      cursor: pointer;
      padding: 4px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--transition-fast);
    }

    .collapse-toggle-btn:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.08);
    }

    .sidebar-scroll {
      flex: 1;
      padding: 20px 12px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .nav-section-label {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: var(--text-dim);
      padding: 12px 10px 4px;
    }

    .nav-menu {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      color: var(--text-muted);
      text-decoration: none;
      font-size: 0.85rem;
      font-weight: 500;
      transition: all var(--transition-fast);
      border: 1px solid transparent;
    }

    .nav-item:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.05);
      border-color: rgba(255, 255, 255, 0.08);
    }

    .nav-item.active-nav {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.3);
      font-weight: 600;
    }

    .nav-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-muted);
      flex-shrink: 0;
    }

    .nav-item.active-nav .nav-icon {
      color: #ffffff;
    }

    .static-nav-item {
      cursor: default;
      opacity: 0.7;
    }

    .nav-pill {
      margin-left: auto;
      font-size: 0.65rem;
      padding: 2px 6px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-muted);
      font-weight: 600;
    }

    .sidebar-user {
      padding: 14px 16px;
      border-top: 1px solid var(--glass-border);
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(18, 18, 18, 0.5);
      cursor: pointer;
      transition: background var(--transition-fast);
    }

    .sidebar-user:hover {
      background: rgba(255, 255, 255, 0.05);
    }

    .user-avatar-interactive {
      position: relative;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: #222222;
      border: 1px solid rgba(255, 255, 255, 0.2);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.75rem;
      font-weight: 700;
      color: #ffffff;
      flex-shrink: 0;
    }

    .avatar-img {
      width: 100%;
      height: 100%;
      border-radius: 50%;
      object-fit: cover;
    }

    .online-indicator {
      position: absolute;
      bottom: -1px;
      right: -1px;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ffffff;
      border: 2px solid #000000;
    }

    .user-details {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      flex: 1;
    }

    .user-name {
      font-size: 0.8rem;
      font-weight: 600;
      color: #ffffff;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-role {
      font-size: 0.7rem;
      color: var(--text-dim);
    }

    .settings-trigger-btn {
      background: transparent;
      border: none;
      color: var(--text-dim);
      cursor: pointer;
      padding: 6px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all var(--transition-fast);
    }

    .settings-trigger-btn:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
    }

    /* Modal Backdrop & Glass Card */
    .settings-modal-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(8px);
      z-index: 100;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      animation: fadeInBackdrop 0.2s ease-out;
    }

    @keyframes fadeInBackdrop {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .settings-modal-card {
      width: 540px;
      max-width: 100%;
      border-radius: var(--radius-xl);
      background: rgba(14, 14, 14, 0.95);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 24px 60px 0 rgba(0, 0, 0, 0.9);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      animation: scaleInModal 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes scaleInModal {
      from { opacity: 0; transform: scale(0.95) translateY(8px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }

    .settings-modal-header {
      padding: 24px 28px 16px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .settings-title {
      font-size: 1.15rem;
      font-weight: 700;
      color: #ffffff;
      margin: 0 0 4px;
    }

    .settings-subtitle {
      font-size: 0.775rem;
      color: var(--text-muted);
      margin: 0;
    }

    .modal-close-btn {
      background: transparent;
      border: none;
      color: var(--text-dim);
      cursor: pointer;
      padding: 4px;
      border-radius: var(--radius-sm);
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color var(--transition-fast);
    }

    .modal-close-btn:hover {
      color: #ffffff;
    }

    .settings-tabs {
      display: flex;
      padding: 12px 28px 0;
      gap: 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      background: rgba(0, 0, 0, 0.2);
    }

    .settings-tab {
      padding: 10px 14px;
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--text-dim);
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .settings-tab:hover {
      color: #ffffff;
    }

    .settings-tab.active-tab {
      color: #ffffff;
      border-bottom-color: #ffffff;
    }

    .settings-body {
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      max-height: 55vh;
      overflow-y: auto;
    }

    .avatar-hero-section {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 14px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      margin-bottom: 4px;
    }

    .user-avatar-large {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: #242424;
      border: 1px solid rgba(255, 255, 255, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.15rem;
      font-weight: 800;
      color: #ffffff;
      overflow: hidden;
      flex-shrink: 0;
    }

    .avatar-img-large {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .user-display-email {
      font-size: 0.85rem;
      font-weight: 600;
      color: #ffffff;
    }

    .user-auth-tag {
      font-size: 0.675rem;
      color: var(--text-dim);
      margin-top: 3px;
    }

    .settings-form-row {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .settings-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-muted);
    }

    .settings-input {
      width: 100%;
      padding: 9px 12px;
      font-size: 0.825rem;
    }

    .select-dark {
      cursor: pointer;
    }

    .settings-hint {
      font-size: 0.675rem;
      color: var(--text-dim);
      line-height: 1.35;
    }

    .settings-info-box {
      padding: 14px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .info-title {
      font-size: 0.775rem;
      font-weight: 700;
      color: #ffffff;
    }

    .info-desc {
      font-size: 0.725rem;
      color: var(--text-dim);
      line-height: 1.4;
    }

    .settings-feedback {
      margin: 12px 28px 0;
      padding: 8px 12px;
      border-radius: var(--radius-sm);
      font-size: 0.75rem;
    }

    .settings-feedback.error {
      background: rgba(255, 59, 48, 0.12);
      border: 1px solid rgba(255, 59, 48, 0.3);
      color: #ff6b6b;
    }

    .settings-feedback.success {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.25);
      color: #ffffff;
    }

    .settings-modal-footer {
      padding: 18px 28px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(0, 0, 0, 0.2);
    }

    .footer-right-actions {
      display: flex;
      gap: 10px;
    }

    /* Main Area */
    .enterprise-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
    }

    /* Header */
    .enterprise-header {
      height: 64px;
      background: rgba(10, 10, 10, 0.88);
      backdrop-filter: var(--glass-blur);
      border-bottom: 1px solid var(--glass-border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      gap: 20px;
      flex-shrink: 0;
      z-index: 30;
    }

    .header-search {
      position: relative;
      display: flex;
      align-items: center;
      width: 420px;
      max-width: 100%;
    }

    .search-icon {
      position: absolute;
      left: 12px;
      color: var(--text-dim);
      pointer-events: none;
    }

    .search-input {
      width: 100%;
      background: rgba(22, 22, 22, 0.8);
      border: 1px solid var(--glass-border);
      border-radius: var(--radius-md);
      padding: 8px 60px 8px 36px;
      color: #ffffff;
      font-size: 0.825rem;
      font-family: var(--font-sans);
      transition: all var(--transition-fast);
    }

    .search-input:focus {
      outline: none;
      background: rgba(28, 28, 28, 0.98);
      border-color: rgba(255, 255, 255, 0.4);
      box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.1);
    }

    .search-kbd {
      position: absolute;
      right: 10px;
      font-size: 0.65rem;
      padding: 2px 6px;
      border-radius: var(--radius-sm);
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-dim);
      border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .ai-status-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 5px 12px;
      border-radius: var(--radius-full);
      background: rgba(24, 24, 24, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.15);
    }

    .status-indicator-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 8px rgba(255, 255, 255, 0.8);
    }

    .ai-label {
      font-size: 0.75rem;
      font-weight: 600;
      color: #ffffff;
    }

    .ai-sublabel {
      font-size: 0.65rem;
      color: var(--text-dim);
      font-weight: 500;
    }

    .notifications-wrapper {
      position: relative;
    }

    .icon-button {
      position: relative;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--glass-border);
      border-radius: var(--radius-md);
      color: var(--text-muted);
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .icon-button:hover {
      color: #ffffff;
      background: rgba(255, 255, 255, 0.1);
      border-color: rgba(255, 255, 255, 0.25);
    }

    .notification-badge {
      position: absolute;
      top: -3px;
      right: -3px;
      background: #ffffff;
      color: #000000;
      font-size: 0.6rem;
      font-weight: 800;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid var(--bg-primary);
    }

    .notifications-dropdown {
      position: absolute;
      top: 46px;
      right: 0;
      width: 320px;
      border-radius: var(--radius-lg);
      padding: 14px;
      z-index: 50;
      animation: fadeIn 0.2s ease forwards;
    }

    .dropdown-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.85rem;
      font-weight: 600;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--glass-border);
      color: #ffffff;
    }

    .unread-count {
      font-size: 0.7rem;
      color: var(--text-dim);
    }

    .notifications-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-height: 280px;
      overflow-y: auto;
    }

    .notification-row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px;
      border-radius: var(--radius-sm);
      background: rgba(255, 255, 255, 0.03);
    }

    .notif-bullet {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #ffffff;
      margin-top: 6px;
      flex-shrink: 0;
    }

    .notif-title {
      font-size: 0.775rem;
      font-weight: 600;
      color: #ffffff;
    }

    .notif-msg {
      font-size: 0.725rem;
      color: var(--text-muted);
      line-height: 1.35;
    }

    .notification-empty {
      font-size: 0.75rem;
      color: var(--text-dim);
      text-align: center;
      padding: 14px 0;
    }

    .user-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.75rem;
      color: var(--text-muted);
      padding: 6px 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--glass-border);
    }

    .user-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #ffffff;
    }

    /* Content Area */
    .enterprise-content {
      flex: 1;
      overflow-y: auto;
      padding: 24px;
    }
  `],
})
export class AppComponent implements OnInit {
  api = inject(ApiService);
  authService = inject(AuthService);
  router = inject(Router);

  sidebarCollapsed = false;
  backendOnline = true;
  showNotifications = false;
  notifications: NotificationItem[] = [];
  unreadNotificationCount = 0;
  isAuthPage = false;

  // Settings & Profile Modal State
  showSettingsModal = false;
  activeSettingsTab: 'profile' | 'workspace' = 'profile';
  editProfileName = '';
  editProfileRole = 'Company Manager';
  editProfileCompany = '';
  evidenceMode = 'strict';
  defaultCurrency = 'USD ($)';
  savingSettings = false;
  settingsError = '';
  settingsSuccess = '';

  get currentUser() {
    return this.authService.currentUser();
  }

  get userInitials(): string {
    const user = this.currentUser;
    const name = user?.display_name || user?.DisplayName || user?.email || 'EU';
    return name.slice(0, 2).toUpperCase();
  }

  ngOnInit(): void {
    this.checkCurrentRoute();

    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        this.checkCurrentRoute();
      });

    this.api.checkHealth().subscribe({
      next: () => (this.backendOnline = true),
      error: () => (this.backendOnline = false),
    });

    this.api.getNotifications().subscribe({
      next: (items) => {
        this.notifications = items;
        this.unreadNotificationCount = items.filter((n) => !n.IsRead).length;
      },
      error: () => {
        this.notifications = [
          {
            NotificationId: 1,
            Title: 'AI Risk Radar Active',
            Message: 'Automated liability scan active for all incoming RFP clauses.',
            Type: 'info',
            IsRead: false,
            CreatedAt: new Date().toISOString(),
          },
        ];
        this.unreadNotificationCount = 1;
      },
    });
  }

  checkCurrentRoute(): void {
    const url = this.router.url;
    this.isAuthPage = url.includes('/login') || (!this.authService.isAuthenticated && (url === '' || url === '/'));
  }

  toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  toggleNotifications(): void {
    this.showNotifications = !this.showNotifications;
  }

  openSettingsModal(): void {
    const user = this.currentUser;
    this.editProfileName = user?.display_name || user?.DisplayName || '';
    this.editProfileRole = user?.role || user?.Role || 'Company Manager';
    this.editProfileCompany = user?.company || '';
    this.settingsError = '';
    this.settingsSuccess = '';
    this.showSettingsModal = true;
  }

  closeSettingsModal(): void {
    this.showSettingsModal = false;
    this.settingsError = '';
    this.settingsSuccess = '';
  }

  saveProfileSettings(): void {
    if (!this.editProfileName.trim() || !this.editProfileCompany.trim()) {
      this.settingsError = 'Full name and company name are required.';
      return;
    }

    this.savingSettings = true;
    this.settingsError = '';
    this.settingsSuccess = '';

    this.authService
      .updateProfile({
        display_name: this.editProfileName.trim(),
        role: this.editProfileRole,
        company: this.editProfileCompany.trim(),
      })
      .subscribe({
        next: (updatedUser) => {
          this.savingSettings = false;
          this.settingsSuccess = 'Profile & workspace settings updated successfully!';
          setTimeout(() => {
            this.closeSettingsModal();
          }, 1000);
        },
        error: (err) => {
          this.savingSettings = false;
          this.settingsError = err.error?.detail || 'Failed to update profile settings.';
        },
      });
  }

  logout(): void {
    this.authService.logout();
  }
}
