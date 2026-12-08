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
    <ng-container *ngIf="isAuthPage">
      <router-outlet></router-outlet>
    </ng-container>

    <!-- Main Zentriq Enterprise SaaS Shell -->
    <div class="enterprise-layout" [class.sidebar-collapsed]="sidebarCollapsed" *ngIf="!isAuthPage">
      <!-- Solid Slate Navigation Rail -->
      <aside class="enterprise-sidebar">
        <div class="sidebar-brand">
          <div class="brand-mark" title="Zentriq">Z</div>
          <div class="brand-info" *ngIf="!sidebarCollapsed">
            <span class="brand-title">Zentriq</span>
          </div>
          <button class="collapse-toggle-btn" (click)="toggleSidebar()" [title]="sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path [attr.d]="sidebarCollapsed ? 'M9 18l6-6-6-6' : 'M15 18l-6-6 6-6'" />
            </svg>
          </button>
        </div>

        <div class="sidebar-scroll">
          <div class="nav-section-label" *ngIf="!sidebarCollapsed">WORKSPACE</div>
          <nav class="nav-menu">
            <a routerLink="/" routerLinkActive="active-nav" [routerLinkActiveOptions]="{ exact: true }" class="nav-item" title="Dashboard">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="7" height="7" rx="1"></rect>
                  <rect x="14" y="3" width="7" height="7" rx="1"></rect>
                  <rect x="14" y="14" width="7" height="7" rx="1"></rect>
                  <rect x="3" y="14" width="7" height="7" rx="1"></rect>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Dashboard</span>
            </a>

            <a routerLink="/proposals" routerLinkActive="active-nav" class="nav-item" title="RFPs">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Proposals</span>
            </a>

            <a routerLink="/inbox" routerLinkActive="active-nav" class="nav-item" title="RFP Inbox">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="22 12 16 12 14 15 10 15 8 12 2 12"></polyline>
                  <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"></path>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">RFP Inbox</span>
            </a>

            <a routerLink="/approvals" routerLinkActive="active-nav" class="nav-item" title="Approval Hub">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Approvals</span>
            </a>

            <a routerLink="/compliance" routerLinkActive="active-nav" class="nav-item" title="Compliance Matrix">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Compliance</span>
            </a>
          </nav>

          <div class="nav-section-label" *ngIf="!sidebarCollapsed">KNOWLEDGE &amp; ANALYTICS</div>
          <nav class="nav-menu">
            <a routerLink="/knowledge" routerLinkActive="active-nav" class="nav-item" title="Company Knowledge Base">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
                  <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"></path>
                  <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"></path>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Knowledge Base</span>
            </a>

            <a routerLink="/studio" routerLinkActive="active-nav" class="nav-item" title="Response Studio">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Response Studio</span>
            </a>

            <a routerLink="/analytics" routerLinkActive="active-nav" class="nav-item" title="Analytics">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="18" y1="20" x2="18" y2="10"></line>
                  <line x1="12" y1="20" x2="12" y2="4"></line>
                  <line x1="6" y1="20" x2="6" y2="14"></line>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Analytics</span>
            </a>
          </nav>

          <div class="nav-section-label" *ngIf="!sidebarCollapsed">ADMINISTRATION</div>
          <nav class="nav-menu">
            <a routerLink="/audit" routerLinkActive="active-nav" class="nav-item" title="Audit Logs">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="10"></circle>
                  <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Audit Trail</span>
            </a>

            <a routerLink="/automation" routerLinkActive="active-nav" class="nav-item" title="Workflow Rules">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="16 18 22 12 16 6"></polyline>
                  <polyline points="8 6 2 12 8 18"></polyline>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Workflow Rules</span>
            </a>

            <a routerLink="/settings" routerLinkActive="active-nav" class="nav-item" title="Settings">
              <span class="nav-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="12" cy="12" r="3"></circle>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                </svg>
              </span>
              <span class="nav-text" *ngIf="!sidebarCollapsed">Settings</span>
            </a>
          </nav>
        </div>

        <!-- Sidebar User Row -->
        <div class="sidebar-user" *ngIf="!sidebarCollapsed" (click)="openSettingsModal()" title="Account Settings">
          <div class="user-avatar">
            <span *ngIf="!currentUser?.avatar_url">{{ userInitials }}</span>
            <img *ngIf="currentUser?.avatar_url" [src]="currentUser?.avatar_url" class="avatar-img" alt="avatar" />
          </div>
          <div class="user-details">
            <span class="user-name">{{ currentUser?.display_name || currentUser?.DisplayName || 'Enterprise User' }}</span>
            <span class="user-role">{{ currentUser?.role || currentUser?.Role || 'Company Manager' }}</span>
          </div>
          <svg class="user-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="6 9 12 15 18 9"></polyline>
          </svg>
        </div>
      </aside>

      <!-- Main Application Area -->
      <div class="enterprise-main">
        <!-- Crisp Top Utility Bar -->
        <header class="enterprise-header">
          <div class="header-search">
            <svg class="search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              class="search-input"
              [(ngModel)]="globalSearch"
              (keyup.enter)="runGlobalSearch()"
              placeholder="Search knowledge base or documents..."
            />
            <kbd class="search-kbd">Enter</kbd>
          </div>

          <div class="header-actions">
            <div class="notifications-wrapper">
              <button class="icon-button" (click)="toggleNotifications()" title="Notifications">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                <span class="notification-badge" *ngIf="unreadNotificationCount > 0">{{ unreadNotificationCount }}</span>
              </button>

              <div class="notifications-dropdown" *ngIf="showNotifications">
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
                    No new notifications.
                  </div>
                </div>
              </div>
            </div>

            <button class="header-user-btn" (click)="openSettingsModal()" title="Account & Profile">
              <span class="header-avatar">{{ userInitials }}</span>
              <span class="header-company">{{ currentUser?.company || 'Workspace' }}</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polyline points="6 9 12 15 18 9"></polyline>
              </svg>
            </button>
          </div>
        </header>

        <!-- Router Content Viewport -->
        <main class="enterprise-content">
          <router-outlet></router-outlet>
        </main>
      </div>

      <!-- Profile & Settings Modal -->
      <div class="settings-modal-backdrop" *ngIf="showSettingsModal" (click)="closeSettingsModal()">
        <div class="settings-modal-card" (click)="$event.stopPropagation()">
          <div class="settings-modal-header">
            <div>
              <h2 class="settings-title">Profile &amp; Workspace Settings</h2>
              <p class="settings-subtitle">Manage your credentials, company identity, and preferences.</p>
            </div>
            <button class="modal-close-btn" (click)="closeSettingsModal()" title="Close Settings">✕</button>
          </div>

          <div class="settings-tabs">
            <button class="settings-tab" [class.active-tab]="activeSettingsTab === 'profile'" (click)="activeSettingsTab = 'profile'">
              Profile
            </button>
            <button class="settings-tab" [class.active-tab]="activeSettingsTab === 'workspace'" (click)="activeSettingsTab = 'workspace'">
              Workspace
            </button>
          </div>

          <div class="settings-feedback error" *ngIf="settingsError">{{ settingsError }}</div>
          <div class="settings-feedback success" *ngIf="settingsSuccess">{{ settingsSuccess }}</div>

          <div class="settings-body" *ngIf="activeSettingsTab === 'profile'">
            <div class="avatar-hero-section">
              <div class="user-avatar-large">
                <span *ngIf="!currentUser?.avatar_url">{{ userInitials }}</span>
                <img *ngIf="currentUser?.avatar_url" [src]="currentUser?.avatar_url" class="avatar-img-large" alt="avatar" />
              </div>
              <div>
                <div class="user-display-email">{{ currentUser?.email }}</div>
                <div class="user-auth-tag">Auth Provider: {{ (currentUser?.auth_provider || 'local') | uppercase }}</div>
              </div>
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Full Name</label>
              <input type="text" class="input-enterprise" [(ngModel)]="editProfileName" placeholder="Full name" />
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Role in Organization</label>
              <select class="input-enterprise" [(ngModel)]="editProfileRole">
                <option value="Company Manager">Company Manager</option>
                <option value="Proposal Staff">Proposal Staff</option>
                <option value="Reviewer">Compliance Reviewer</option>
                <option value="Admin">System Administrator</option>
              </select>
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Company / Organization</label>
              <input type="text" class="input-enterprise" [(ngModel)]="editProfileCompany" placeholder="Company name" />
            </div>
          </div>

          <div class="settings-body" *ngIf="activeSettingsTab === 'workspace'">
            <div class="settings-form-row">
              <label class="settings-label">Evidence Verification Mode</label>
              <select class="input-enterprise" [(ngModel)]="evidenceMode">
                <option value="strict">Strict (Require verified company document citations)</option>
                <option value="balanced">Balanced (Knowledge library + document retrieval)</option>
                <option value="exploratory">Exploratory (Allow drafting with review flags)</option>
              </select>
            </div>

            <div class="settings-form-row">
              <label class="settings-label">Default Currency</label>
              <input type="text" class="input-enterprise" [(ngModel)]="defaultCurrency" placeholder="USD ($)" />
            </div>

            <div class="settings-info-box">
              <div class="info-title">RAG Engine Configuration</div>
              <div class="info-desc">Local ChromaDB embeddings (all-MiniLM-L6-v2) paired with Gemini 2.5 Flash synthesis.</div>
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
                {{ savingSettings ? 'Saving...' : 'Save Changes' }}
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
      background: #f8fafc;
    }

    /* Solid Slate Navigation Rail */
    .enterprise-sidebar {
      width: 232px;
      height: 100%;
      background: #0f172a;
      border-right: 1px solid #1e293b;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
      transition: width var(--transition-normal);
      z-index: 40;
    }

    .enterprise-layout.sidebar-collapsed .enterprise-sidebar {
      width: 64px;
    }

    .sidebar-brand {
      height: 56px;
      padding: 0 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      border-bottom: 1px solid #1e293b;
    }

    .brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 6px;
      background: #4338ca;
      color: #ffffff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.9rem;
      flex-shrink: 0;
    }

    .brand-info {
      overflow: hidden;
    }

    .brand-title {
      font-size: 1rem;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #f8fafc;
    }

    .collapse-toggle-btn {
      margin-left: auto;
      background: transparent;
      border: none;
      color: #94a3b8;
      cursor: pointer;
      padding: 4px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .collapse-toggle-btn:hover {
      color: #ffffff;
      background: #1e293b;
    }

    .sidebar-scroll {
      flex: 1;
      padding: 10px 10px 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
    }

    .nav-section-label {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #64748b;
      padding: 14px 10px 6px;
    }

    .nav-menu {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 8px 10px;
      border-radius: 6px;
      color: #94a3b8;
      text-decoration: none;
      font-size: 0.8125rem;
      font-weight: 500;
      transition: background-color 0.12s ease, color 0.12s ease;
    }

    .nav-item:hover {
      color: #f8fafc;
      background: rgba(255, 255, 255, 0.06);
    }

    .nav-item.active-nav {
      color: #ffffff;
      background: #1e293b;
      font-weight: 600;
      box-shadow: inset 3px 0 0 #6366f1;
    }

    .nav-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .sidebar-user {
      padding: 10px 12px;
      border-top: 1px solid #1e293b;
      display: flex;
      align-items: center;
      gap: 10px;
      cursor: pointer;
    }

    .sidebar-user:hover {
      background: #1e293b;
    }

    .user-avatar {
      width: 30px;
      height: 30px;
      border-radius: 6px;
      background: #334155;
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.72rem;
      font-weight: 700;
      overflow: hidden;
      flex-shrink: 0;
    }

    .avatar-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .user-details {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      flex: 1;
    }

    .user-name {
      font-size: 0.78rem;
      font-weight: 600;
      color: #f8fafc;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .user-role {
      font-size: 0.68rem;
      color: #94a3b8;
    }

    .user-chevron {
      color: #94a3b8;
      flex-shrink: 0;
    }

    /* Main Content Area */
    .enterprise-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
      overflow: hidden;
      background: #f8fafc;
    }

    .enterprise-header {
      height: 56px;
      background: #ffffff;
      border-bottom: 1px solid #e2e8f0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      gap: 16px;
      flex-shrink: 0;
      z-index: 30;
    }

    .header-search {
      position: relative;
      display: flex;
      align-items: center;
      width: 360px;
      max-width: 100%;
    }

    .search-icon {
      position: absolute;
      left: 11px;
      color: #64748b;
      pointer-events: none;
    }

    .search-input {
      width: 100%;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 6px 52px 6px 34px;
      color: #0f172a;
      font-size: 0.8125rem;
      font-family: var(--font-sans);
    }

    .search-input:focus {
      outline: none;
      background: #ffffff;
      border-color: #4338ca;
      box-shadow: 0 0 0 2px rgba(67, 56, 202, 0.14);
    }

    .search-kbd {
      position: absolute;
      right: 8px;
      font-size: 0.65rem;
      padding: 1px 6px;
      border-radius: 4px;
      background: #e2e8f0;
      color: #475569;
      font-weight: 600;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .notifications-wrapper {
      position: relative;
    }

    .icon-button {
      position: relative;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      color: #475569;
      width: 34px;
      height: 34px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }

    .icon-button:hover {
      background: #f8fafc;
      color: #0f172a;
    }

    .notification-badge {
      position: absolute;
      top: -4px;
      right: -4px;
      background: #dc2626;
      color: #ffffff;
      font-size: 0.6rem;
      font-weight: 700;
      min-width: 15px;
      height: 15px;
      padding: 0 3px;
      border-radius: 9999px;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .notifications-dropdown {
      position: absolute;
      top: 42px;
      right: 0;
      width: 320px;
      border-radius: 8px;
      padding: 12px;
      z-index: 50;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.1);
    }

    .dropdown-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8125rem;
      font-weight: 700;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid #f1f5f9;
      color: #0f172a;
    }

    .unread-count {
      font-size: 0.7rem;
      color: #64748b;
      font-weight: 600;
    }

    .notifications-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 260px;
      overflow-y: auto;
    }

    .notification-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 8px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #f1f5f9;
    }

    .notif-bullet {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #4338ca;
      margin-top: 6px;
      flex-shrink: 0;
    }

    .notif-title {
      font-size: 0.775rem;
      font-weight: 600;
      color: #0f172a;
    }

    .notif-msg {
      font-size: 0.725rem;
      color: #475569;
      line-height: 1.35;
    }

    .notification-empty {
      font-size: 0.75rem;
      color: #64748b;
      text-align: center;
      padding: 12px 0;
    }

    .header-user-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 4px 10px 4px 5px;
      border-radius: 6px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      color: #1e293b;
      font-size: 0.78rem;
      font-weight: 600;
      cursor: pointer;
    }

    .header-user-btn:hover {
      background: #f8fafc;
      border-color: #94a3b8;
    }

    .header-avatar {
      width: 24px;
      height: 24px;
      border-radius: 4px;
      background: #0f172a;
      color: #ffffff;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 0.68rem;
      font-weight: 700;
    }

    .header-company {
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .enterprise-content {
      flex: 1;
      overflow-y: auto;
      padding: 20px 24px;
      background: #f8fafc;
    }

    /* Profile Modal */
    .settings-modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.45);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .settings-modal-card {
      width: 520px;
      max-width: 100%;
      border-radius: 8px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .settings-modal-header {
      padding: 18px 22px 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #e2e8f0;
    }

    .settings-title {
      font-size: 1.05rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 2px;
    }

    .settings-subtitle {
      font-size: 0.78rem;
      color: #64748b;
      margin: 0;
    }

    .modal-close-btn {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      width: 28px;
      height: 28px;
      border-radius: 6px;
      color: #475569;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }

    .settings-tabs {
      display: flex;
      padding: 0 22px;
      gap: 16px;
      border-bottom: 1px solid #e2e8f0;
      background: #f8fafc;
    }

    .settings-tab {
      padding: 10px 4px;
      font-size: 0.8rem;
      font-weight: 600;
      color: #64748b;
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      cursor: pointer;
    }

    .settings-tab.active-tab {
      color: #0f172a;
      border-bottom-color: #4338ca;
    }

    .settings-body {
      padding: 18px 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-height: 58vh;
      overflow-y: auto;
    }

    .avatar-hero-section {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }

    .user-avatar-large {
      width: 44px;
      height: 44px;
      border-radius: 6px;
      background: #0f172a;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.95rem;
      font-weight: 700;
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
      font-size: 0.84rem;
      font-weight: 600;
      color: #0f172a;
    }

    .user-auth-tag {
      font-size: 0.7rem;
      color: #64748b;
      margin-top: 2px;
    }

    .settings-form-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .settings-label {
      font-size: 0.76rem;
      font-weight: 600;
      color: #334155;
    }

    .settings-info-box {
      padding: 12px;
      border-radius: 6px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
    }

    .info-title {
      font-size: 0.78rem;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 3px;
    }

    .info-desc {
      font-size: 0.74rem;
      color: #475569;
    }

    .settings-feedback {
      margin: 12px 22px 0;
      padding: 8px 12px;
      border-radius: 6px;
      font-size: 0.78rem;
      font-weight: 600;
    }

    .settings-feedback.error {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
    }

    .settings-feedback.success {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #047857;
    }

    .settings-modal-footer {
      padding: 14px 22px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #f8fafc;
    }

    .footer-right-actions {
      display: flex;
      gap: 8px;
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
  globalSearch = '';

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

  runGlobalSearch(): void {
    const q = this.globalSearch.trim();
    if (!q) return;
    this.router.navigate(['/knowledge'], { queryParams: { q } });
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
        next: () => {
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
