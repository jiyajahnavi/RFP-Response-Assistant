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
          <span>⚠️ {{ errorMessage }}</span>
        </div>
        <div class="alert-box success-alert" *ngIf="successMessage">
          <span>✓ {{ successMessage }}</span>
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

        <!-- Official Google OAuth Button Container (GSI) -->
        <div class="google-gsi-wrapper">
          <div id="google-signin-btn-target"></div>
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
      width: 100vw;
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
      background: #050505;
      padding: 24px;
    }

    /* Ambient Animated Orbs in Monochrome */
    .ambient-glow {
      position: absolute;
      border-radius: 50%;
      filter: blur(120px);
      pointer-events: none;
      opacity: 0.18;
      animation: floatOrb 18s ease-in-out infinite alternate;
    }

    .orb-1 {
      width: 450px;
      height: 450px;
      background: #ffffff;
      top: -100px;
      left: 10%;
    }

    .orb-2 {
      width: 500px;
      height: 500px;
      background: #737373;
      bottom: -150px;
      right: 15%;
      animation-duration: 24s;
    }

    .orb-3 {
      width: 300px;
      height: 300px;
      background: #d4d4d4;
      top: 50%;
      left: 60%;
      animation-duration: 16s;
    }

    @keyframes floatOrb {
      0% { transform: translate(0, 0) scale(1); }
      50% { transform: translate(40px, -30px) scale(1.1); }
      100% { transform: translate(-30px, 40px) scale(0.95); }
    }

    /* Auth Card */
    .auth-card {
      position: relative;
      z-index: 10;
      width: 460px;
      max-width: 100%;
      padding: 36px;
      border-radius: var(--radius-xl);
      background: rgba(14, 14, 14, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.14);
      box-shadow: 0 24px 60px 0 rgba(0, 0, 0, 0.8);
      backdrop-filter: blur(28px);
    }

    .onboarding-card {
      width: 480px;
    }

    .animate-scale-in {
      animation: scaleIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes scaleIn {
      from { opacity: 0; transform: scale(0.94) translateY(10px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }

    /* Brand Header */
    .auth-brand {
      text-align: center;
      margin-bottom: 24px;
    }

    .brand-badge-large {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 48px;
      height: 48px;
      border-radius: var(--radius-md);
      background: #ffffff;
      color: #000000;
      font-weight: 900;
      font-size: 1.15rem;
      margin-bottom: 12px;
      box-shadow: 0 4px 20px rgba(255, 255, 255, 0.25);
    }

    .brand-monochrome-pulse {
      position: absolute;
      top: -3px;
      right: -3px;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      background: #ffffff;
      box-shadow: 0 0 10px #ffffff;
      animation: pulseDot 2s infinite ease-in-out;
    }

    @keyframes pulseDot {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.4); opacity: 0.6; }
    }

    .brand-title {
      font-size: 1.1rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #ffffff;
      margin: 0;
    }

    .brand-subtitle {
      font-size: 0.775rem;
      color: var(--text-dim);
      margin-top: 4px;
      line-height: 1.4;
    }

    /* Mode Switcher Pill Slider */
    .mode-switcher {
      position: relative;
      display: flex;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: var(--radius-full);
      padding: 3px;
      margin-bottom: 22px;
    }

    .pill-slider {
      position: absolute;
      top: 3px;
      bottom: 3px;
      left: 3px;
      width: calc(50% - 3px);
      background: #ffffff;
      border-radius: var(--radius-full);
      transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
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
      color: var(--text-muted);
      font-size: 0.825rem;
      font-weight: 600;
      cursor: pointer;
      transition: color var(--transition-fast);
      text-align: center;
    }

    .switch-btn.active-btn {
      color: #000000;
    }

    /* Feedback Alerts */
    .alert-box {
      padding: 10px 14px;
      border-radius: var(--radius-md);
      font-size: 0.775rem;
      margin-bottom: 16px;
      animation: fadeIn 0.2s ease forwards;
    }

    .error-alert {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.25);
      color: #ffffff;
    }

    .success-alert {
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.4);
      color: #ffffff;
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
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-muted);
    }

    .label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .forgot-txt {
      font-size: 0.675rem;
      color: var(--text-dim);
    }

    .input-icon-wrapper {
      position: relative;
      display: flex;
      align-items: center;
    }

    .input-icon {
      position: absolute;
      left: 12px;
      color: var(--text-dim);
      pointer-events: none;
    }

    .auth-input {
      padding: 10px 14px;
      font-size: 0.85rem;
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
      margin-top: 6px;
    }

    /* Divider */
    .auth-divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 18px 0 12px;
    }

    .divider-line {
      flex: 1;
      height: 1px;
      background: rgba(255, 255, 255, 0.1);
    }

    .divider-text {
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--text-dim);
    }

    /* Google Button Wrapper */
    .google-gsi-wrapper {
      display: flex;
      flex-direction: column;
      gap: 10px;
      align-items: center;
      width: 100%;
    }

    #google-signin-btn-target {
      display: flex;
      justify-content: center;
      width: 100%;
    }

    /* Hint card */
    .role-hint-card {
      margin-top: 20px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.03);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }

    .hint-bullet {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #ffffff;
      margin-top: 6px;
      flex-shrink: 0;
    }

    .hint-text {
      font-size: 0.725rem;
      color: var(--text-dim);
      line-height: 1.4;
    }

    .hint-text b {
      color: #ffffff;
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

  ngOnInit(): void {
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
            google.accounts.id.renderButton(btnTarget, {
              theme: 'filled_black',
              size: 'large',
              shape: 'pill',
              width: 388,
              text: 'continue_with',
            });
          }
        } catch (e) {
          console.warn('Google Identity initialize notice:', e);
        }
      } else {
        setTimeout(checkGsi, 300);
      }
    };
    checkGsi();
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
            this.errorMessage = err?.error?.detail || 'Google token authentication failed.';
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
          this.errorMessage = err?.error?.detail || 'Failed to update enterprise profile.';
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
            this.errorMessage = err?.error?.detail || 'Registration failed. Please check details.';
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
            this.errorMessage = err?.error?.detail || 'Invalid email or password credentials.';
          },
        });
    }
  }
}
