import { Component, OnInit, inject, NgZone } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

declare const google: any;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="auth-viewport">
      <!-- Animated Ambient Background Monotone Orbs -->
      <div class="ambient-glow orb-1"></div>
      <div class="ambient-glow orb-2"></div>
      <div class="ambient-glow orb-3"></div>

      <!-- Center Auth Glass Card (Sign In / Register) -->
      <div class="auth-card glass-panel animate-scale-in" *ngIf="!showOnboardingModal">
        <!-- Logo & Branding -->
        <div class="auth-brand">
          <div class="brand-badge-large">
            <span class="brand-monochrome-pulse"></span>
            <span>AI</span>
          </div>
          <h1 class="brand-title">RFP RESPONSE ASSISTANT</h1>
          <p class="brand-subtitle">
            Enterprise Proposal Automation & Grounded Knowledge Platform
          </p>
        </div>

        <!-- Mode Toggle (Unified Login / Signup) -->
        <div class="mode-switcher">
          <div class="pill-slider" [class.slide-right]="isSignUp"></div>
          <button
            type="button"
            class="switch-btn"
            [class.active-btn]="!isSignUp"
            (click)="setMode(false)"
          >
            Sign In
          </button>
          <button
            type="button"
            class="switch-btn"
            [class.active-btn]="isSignUp"
            (click)="setMode(true)"
          >
            Create Account
          </button>
        </div>

        <!-- Feedback Alert -->
        <div class="alert-box error-alert" *ngIf="errorMessage">
          <span>{{ errorMessage }}</span>
        </div>
        <div class="alert-box success-alert" *ngIf="successMessage">
          <span>{{ successMessage }}</span>
        </div>

        <!-- Form (Login & Signup Shared) -->
        <form (ngSubmit)="submitAuth()" class="auth-form">
          <!-- Sign Up Exclusive Fields -->
          <div class="form-transition" *ngIf="isSignUp">
            <div class="form-group">
              <label class="form-label">Full Name</label>
              <input
                type="text"
                class="input-enterprise auth-input"
                [(ngModel)]="displayName"
                name="displayName"
                required
                placeholder="e.g. Jordan Vance"
              />
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Role in Organization</label>
                <select class="input-enterprise auth-input select-dark" [(ngModel)]="role" name="role">
                  <option value="Company Manager">Company Manager (Executive / Lead)</option>
                  <option value="Proposal Staff">Proposal Staff (Author / Specialist)</option>
                  <option value="Reviewer">Compliance Reviewer</option>
                  <option value="Admin">System Administrator</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Company / Enterprise Name</label>
              <input
                type="text"
                class="input-enterprise auth-input"
                [(ngModel)]="company"
                name="company"
                placeholder="e.g. Acme Cloud Corp"
              />
            </div>
          </div>

          <!-- Common Fields -->
          <div class="form-group">
            <label class="form-label">Gmail / Corporate Email Address</label>
            <div class="input-icon-wrapper">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
              <input
                type="email"
                class="input-enterprise auth-input with-icon"
                [(ngModel)]="email"
                name="email"
                required
                placeholder="manager@company.com or name@gmail.com"
              />
            </div>
          </div>

          <div class="form-group">
            <div class="label-row">
              <label class="form-label">Password</label>
              <span class="forgot-txt" *ngIf="!isSignUp">Secured via Bcrypt</span>
            </div>
            <div class="input-icon-wrapper">
              <svg class="input-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
              <input
                type="password"
                class="input-enterprise auth-input with-icon"
                [(ngModel)]="password"
                name="password"
                required
                placeholder="••••••••••••"
              />
            </div>
          </div>

          <!-- Submit Button -->
          <button type="submit" class="btn-enterprise btn-enterprise-primary submit-btn" [disabled]="loading">
            <span *ngIf="!loading">{{ isSignUp ? 'Create Enterprise Account' : 'Sign In to Workspace' }}</span>
            <span *ngIf="loading" class="spinner">Verifying credentials...</span>
          </button>
        </form>

        <!-- Divider -->
        <div class="auth-divider">
          <span class="divider-line"></span>
          <span class="divider-text">OR CONTINUE WITH GOOGLE</span>
          <span class="divider-line"></span>
        </div>

        <!-- Official Google OAuth Button Container (GSI + Redirect Fallback) -->
        <div class="google-gsi-wrapper">
          <div id="google-signin-btn-target" [class.gsi-hidden]="!gsiRendered"></div>

          <button
            type="button"
            class="btn-google-oauth"
            [class.btn-google-secondary]="gsiRendered"
            (click)="continueWithGoogleOAuth()"
            [disabled]="loading"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"/>
            </svg>
            <span>{{ gsiRendered ? 'Continue with Google (Browser Redirect)' : 'Continue with Google' }}</span>
          </button>
        </div>

        <div class="role-hint-card">
          <span class="hint-bullet"></span>
          <span class="hint-text">
            Use <b>Google OAuth</b> or corporate email credentials to access RFP workspaces and ChromaDB knowledge bases.
          </span>
        </div>
      </div>

      <!-- Post-OAuth Enterprise Onboarding Card (Ask Name, Role, Company) -->
      <div class="auth-card glass-panel animate-scale-in onboarding-card" *ngIf="showOnboardingModal">
        <div class="auth-brand">
          <div class="brand-badge-large">
            <span class="brand-monochrome-pulse"></span>
            <span>AI</span>
          </div>
          <h1 class="brand-title">WELCOME TO RFP RESPONSE ASSISTANT</h1>
          <p class="brand-subtitle">
            Authenticated via Google. Complete your company profile to initialize your proposal workspace.
          </p>
        </div>

        <div class="alert-box error-alert" *ngIf="errorMessage">
          <span>{{ errorMessage }}</span>
        </div>

        <form (ngSubmit)="submitOnboardingProfile()" class="auth-form">
          <div class="form-group">
            <label class="form-label">Full Name *</label>
            <input
              type="text"
              class="input-enterprise auth-input"
              [(ngModel)]="onboardingName"
              name="onboardingName"
              required
              placeholder="e.g. Alex Morgan"
            />
          </div>

          <div class="form-group">
            <label class="form-label">Role in Organization *</label>
            <select class="input-enterprise auth-input select-dark" [(ngModel)]="onboardingRole" name="onboardingRole">
              <option value="Company Manager">Company Manager (Executive / Proposal Lead)</option>
              <option value="Proposal Staff">Proposal Staff (Specialist / RFP Author)</option>
              <option value="Reviewer">Compliance Reviewer / Auditor</option>
              <option value="Admin">System Administrator</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">Company / Enterprise Name *</label>
            <input
              type="text"
              class="input-enterprise auth-input"
              [(ngModel)]="onboardingCompany"
              name="onboardingCompany"
              required
              placeholder="e.g. Enterprise Global Solutions"
            />
          </div>

          <button type="submit" class="btn-enterprise btn-enterprise-primary submit-btn" [disabled]="loading || !onboardingName || !onboardingCompany">
            <span *ngIf="!loading">Complete Setup & Open Workspace →</span>
            <span *ngIf="loading" class="spinner">Finalizing Workspace...</span>
          </button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .auth-viewport {
      min-height: 100vh;
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow-x: hidden;
      overflow-y: auto;
      background: linear-gradient(145deg, #0d1527 0%, #16223d 55%, #0f172a 100%);
      padding: 24px;
      box-sizing: border-box;
    }

    .ambient-glow {
      position: absolute;
      border-radius: 50%;
      filter: blur(110px);
      pointer-events: none;
      opacity: 0.25;
      animation: floatOrb 18s ease-in-out infinite alternate;
    }

    .orb-1 {
      width: 440px;
      height: 440px;
      background: #2563eb;
      top: -120px;
      left: 8%;
    }

    .orb-2 {
      width: 460px;
      height: 460px;
      background: #4f46e5;
      bottom: -140px;
      right: 12%;
      animation-duration: 24s;
    }

    .orb-3 {
      width: 280px;
      height: 280px;
      background: #0ea5e9;
      top: 48%;
      left: 58%;
      animation-duration: 16s;
    }

    @keyframes floatOrb {
      0% { transform: translate(0, 0) scale(1); }
      50% { transform: translate(35px, -25px) scale(1.08); }
      100% { transform: translate(-25px, 35px) scale(0.95); }
    }

    /* Auth Card */
    .auth-card {
      position: relative;
      z-index: 10;
      width: 460px;
      max-width: 100%;
      padding: 34px;
      border-radius: 20px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45);
      box-sizing: border-box;
    }

    .onboarding-card {
      width: 480px;
    }

    .animate-scale-in {
      animation: scaleIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.95) translateY(10px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }

    /* Brand Header */
    .auth-brand {
      text-align: center;
      margin-bottom: 22px;
    }

    .brand-badge-large {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: 12px;
      background: linear-gradient(135deg, #2563eb, #1d4ed8);
      color: #ffffff;
      font-weight: 900;
      font-size: 1.15rem;
      margin-bottom: 12px;
      box-shadow: 0 8px 20px rgba(37, 99, 235, 0.3);
    }

    .brand-monochrome-pulse {
      position: absolute;
      top: -3px;
      right: -3px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #10b981;
      border: 2px solid #ffffff;
      animation: pulseDot 2s infinite ease-in-out;
    }

    @keyframes pulseDot {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.25); opacity: 0.75; }
    }

    .brand-title {
      font-size: 1.15rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #0f172a;
      margin: 0;
    }

    .brand-subtitle {
      font-size: 0.8rem;
      color: #64748b;
      margin-top: 5px;
      line-height: 1.45;
    }

    /* Mode Switcher Pill Slider */
    .mode-switcher {
      position: relative;
      display: flex;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 9999px;
      padding: 4px;
      margin-bottom: 20px;
    }

    .pill-slider {
      position: absolute;
      top: 4px;
      bottom: 4px;
      left: 4px;
      width: calc(50% - 4px);
      background: #ffffff;
      border-radius: 9999px;
      transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 1px 4px rgba(15, 23, 42, 0.1);
    }

    .pill-slider.slide-right {
      transform: translateX(100%);
    }

    .switch-btn {
      position: relative;
      z-index: 2;
      flex: 1;
      padding: 7px 0;
      border: none;
      background: transparent;
      color: #64748b;
      font-size: 0.825rem;
      font-weight: 700;
      cursor: pointer;
      transition: color 0.15s ease;
      text-align: center;
    }

    .switch-btn.active-btn {
      color: #0f172a;
    }

    /* Feedback Alerts */
    .alert-box {
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 0.8rem;
      font-weight: 600;
      margin-bottom: 16px;
      line-height: 1.4;
      animation: fadeIn 0.2s ease forwards;
    }

    .error-alert {
      background: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
    }

    .success-alert {
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #047857;
    }

    /* Form */
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-transition {
      display: flex;
      flex-direction: column;
      gap: 14px;
      animation: fadeIn 0.25s ease forwards;
    }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr;
      gap: 12px;
    }

    .form-label {
      font-size: 0.76rem;
      font-weight: 700;
      color: #334155;
    }

    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .forgot-txt {
      font-size: 0.7rem;
      color: #64748b;
      font-weight: 600;
    }

    .input-icon-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-icon {
      position: absolute;
      left: 12px;
      color: #64748b;
      pointer-events: none;
    }

    .auth-input {
      width: 100%;
      box-sizing: border-box;
      padding: 10px 14px;
      font-size: 0.85rem;
      color: #0f172a;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
    }

    .auth-input.with-icon {
      padding-left: 38px;
    }

    .select-dark {
      cursor: pointer;
    }

    .submit-btn {
      width: 100%;
      padding: 11px;
      font-size: 0.875rem;
      margin-top: 4px;
    }

    /* Divider */
    .auth-divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 18px 0 14px;
    }

    .divider-line {
      flex: 1;
      height: 1px;
      background: #e2e8f0;
    }

    .divider-text {
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: #64748b;
    }

    /* Google Button Wrapper */
    .google-gsi-wrapper {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: stretch;
      width: 100%;
    }

    #google-signin-btn-target {
      display: flex;
      justify-content: center;
      width: 100%;
      min-height: 40px;
    }

    #google-signin-btn-target.gsi-hidden {
      display: none;
    }

    .btn-google-oauth {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 10px 16px;
      border-radius: 9999px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      font-size: 0.85rem;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s ease;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
    }

    .btn-google-oauth:hover:not(:disabled) {
      background: #f8fafc;
      border-color: #94a3b8;
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
    }

    .btn-google-oauth.btn-google-secondary {
      background: #f8fafc;
      color: #334155;
      font-size: 0.78rem;
      padding: 8px 14px;
    }

    .btn-google-oauth:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    /* Hint card */
    .role-hint-card {
      margin-top: 18px;
      padding: 11px 13px;
      border-radius: 10px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }

    .hint-bullet {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #2563eb;
      margin-top: 6px;
      flex-shrink: 0;
    }

    .hint-text {
      font-size: 0.74rem;
      color: #475569;
      line-height: 1.45;
    }

    .hint-text b {
      color: #0f172a;
    }
  `],
})
export class LoginComponent implements OnInit {
  authService = inject(AuthService);
  router = inject(Router);
  ngZone = inject(NgZone);

  isSignUp = false;
  loading = false;
  errorMessage = '';
  successMessage = '';

  // Form Model
  displayName = '';
  email = '';
  password = '';
  role = 'Company Manager';
  company = 'Corporate Enterprise';

  // Post-OAuth Onboarding State
  showOnboardingModal = false;
  onboardingName = '';
  onboardingRole = 'Company Manager';
  onboardingCompany = '';

  // Google OAuth Client ID matching .env
  googleClientId = '887884663169-vfk8k9m0t2nkk12clcg5jcvrrj8jn1fq.apps.googleusercontent.com';
  gsiRendered = false;
  private gsiAttempts = 0;

  ngOnInit(): void {
    this.handleOAuthCallbackHash();

    // Fetch dynamic backend configuration
    this.authService.getAuthConfig().subscribe({
      next: (cfg) => {
        if (cfg?.google_client_id) {
          this.googleClientId = cfg.google_client_id.trim();
        }
        this.initGoogleIdentityServices();
      },
      error: () => {
        this.initGoogleIdentityServices();
      },
    });
  }

  private handleOAuthCallbackHash(): void {
    const hash = window.location.hash || '';
    if (!hash || (!hash.includes('oauth_token=') && !hash.includes('oauth_error='))) {
      return;
    }

    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const oauthToken = params.get('oauth_token');
    const oauthError = params.get('oauth_error');
    const isNewUser = params.get('is_new_user') === 'true';

    // Strip fragment from URL bar
    window.history.replaceState(null, '', window.location.pathname);

    if (oauthError) {
      this.errorMessage = oauthError;
      return;
    }

    if (oauthToken) {
      this.loading = true;
      this.authService.completeSessionFromToken(oauthToken).subscribe({
        next: (user) => {
          this.loading = false;
          const needsOnboarding =
            isNewUser ||
            !user.company ||
            user.company === 'Corporate Enterprise' ||
            !user.role;
          if (needsOnboarding) {
            this.onboardingName = user.display_name || user.DisplayName || '';
            this.onboardingRole = user.role || user.Role || 'Company Manager';
            this.onboardingCompany =
              user.company && user.company !== 'Corporate Enterprise' ? user.company : '';
            this.showOnboardingModal = true;
          } else {
            this.router.navigate(['/']);
          }
        },
        error: (err) => {
          this.loading = false;
          this.errorMessage = this.extractError(err, 'Failed to finalize Google OAuth session.');
        },
      });
    }
  }

  continueWithGoogleOAuth(): void {
    this.loading = true;
    this.errorMessage = '';
    this.authService.getGoogleAuthorizeUrl(window.location.origin).subscribe({
      next: (res) => {
        if (res?.authorization_url) {
          window.location.href = res.authorization_url;
        } else {
          this.loading = false;
          this.errorMessage = 'Google OAuth authorization URL is unavailable.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = this.extractError(err, 'Unable to start Google OAuth flow.');
      },
    });
  }

  setMode(signup: boolean): void {
    this.isSignUp = signup;
    this.errorMessage = '';
    this.successMessage = '';
  }

  initGoogleIdentityServices(): void {
    const checkGsi = () => {
      if (typeof google !== 'undefined' && google.accounts && google.accounts.id) {
        try {
          google.accounts.id.initialize({
            client_id: this.googleClientId,
            callback: (response: any) => this.handleGoogleCredentialResponse(response),
            auto_select: false,
            cancel_on_tap_outside: true,
          });

          const btnTarget = document.getElementById('google-signin-btn-target');
          if (btnTarget) {
            btnTarget.innerHTML = '';
            const width = Math.min(390, Math.max(260, btnTarget.parentElement?.clientWidth || 388));
            google.accounts.id.renderButton(btnTarget, {
              theme: 'outline',
              size: 'large',
              shape: 'pill',
              width,
              text: 'continue_with',
            });
            setTimeout(() => {
              this.ngZone.run(() => {
                this.gsiRendered = btnTarget.childElementCount > 0;
              });
            }, 250);
          }
        } catch (e) {
          console.warn('Google Identity initialize notice:', e);
        }
      } else if (this.gsiAttempts < 15) {
        this.gsiAttempts += 1;
        setTimeout(checkGsi, 300);
      }
    };
    checkGsi();
  }

  private extractError(err: any, fallback: string): string {
    if (err?.status === 0) {
      return 'Cannot reach the backend API on port 8000. Verify FastAPI and MySQL are running.';
    }
    return err?.error?.detail || err?.error?.message || fallback;
  }

  handleGoogleCredentialResponse(response: any): void {
    if (!response || !response.credential) {
      this.ngZone.run(() => {
        this.errorMessage = 'Google authentication did not return a credential token.';
      });
      return;
    }

    this.ngZone.run(() => {
      this.loading = true;
      this.errorMessage = '';
    });

    let clientDecodedEmail = '';
    let clientDecodedName = '';
    let clientDecodedPicture = '';

    try {
      const parts = response.credential.split('.');
      if (parts.length === 3) {
        const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
        const payload = JSON.parse(payloadJson);
        clientDecodedEmail = payload.email || '';
        clientDecodedName = payload.name || '';
        clientDecodedPicture = payload.picture || '';
      }
    } catch (e) {
      console.warn('Could not inspect Google token client-side:', e);
    }

    // Authenticate with Google Credential & extracted claims
    this.authService
      .loginWithGoogle({
        credential: response.credential,
        email: clientDecodedEmail || this.email || '',
        display_name: clientDecodedName || this.displayName || '',
        avatar_url: clientDecodedPicture || '',
        role: this.role || 'Company Manager',
        company: this.company || 'Corporate Enterprise',
      })
      .subscribe({
        next: (authRes) => {
          this.ngZone.run(() => {
            this.loading = false;
            const user = authRes.user;

            // Check if user needs to specify/confirm their Name, Role, or Company Name
            const needsOnboarding =
              user.is_new_user ||
              !user.company ||
              user.company === 'Corporate Enterprise' ||
              !user.role;

            if (needsOnboarding) {
              this.onboardingName = user.display_name || user.DisplayName || '';
              this.onboardingRole = user.role || user.Role || 'Company Manager';
              this.onboardingCompany = (user.company && user.company !== 'Corporate Enterprise') ? user.company : '';
              this.showOnboardingModal = true;
            } else {
              this.router.navigate(['/']);
            }
          });
        },
        error: (err) => {
          this.ngZone.run(() => {
            this.loading = false;
            this.errorMessage = this.extractError(err, 'Google token authentication failed.');
          });
        },
      });
  }

  submitOnboardingProfile(): void {
    if (!this.onboardingName || !this.onboardingCompany) {
      this.errorMessage = 'Please provide your full name and company name.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.authService
      .updateProfile({
        display_name: this.onboardingName.trim(),
        role: this.onboardingRole,
        company: this.onboardingCompany.trim(),
      })
      .subscribe({
        next: () => {
          this.loading = false;
          this.showOnboardingModal = false;
          this.router.navigate(['/']);
        },
        error: (err) => {
          this.loading = false;
          this.errorMessage = this.extractError(err, 'Failed to update enterprise profile.');
        },
      });
  }

  submitAuth(): void {
    if (!this.email || !this.password) {
      this.errorMessage = 'Please enter your email and password.';
      return;
    }

    if (this.isSignUp && !this.displayName) {
      this.errorMessage = 'Please enter your full name.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    if (this.isSignUp) {
      this.authService
        .register({
          display_name: this.displayName,
          email: this.email,
          password: this.password,
          role: this.role,
          company: this.company,
        })
        .subscribe({
          next: () => {
            this.loading = false;
            this.router.navigate(['/']);
          },
          error: (err) => {
            this.loading = false;
            this.errorMessage = this.extractError(err, 'Registration failed. Please check details.');
          },
        });
    } else {
      this.authService
        .login({ email: this.email, password: this.password })
        .subscribe({
          next: () => {
            this.loading = false;
            this.router.navigate(['/']);
          },
          error: (err) => {
            this.loading = false;
            this.errorMessage = this.extractError(err, 'Invalid email or password credentials.');
          },
        });
    }
  }
}
