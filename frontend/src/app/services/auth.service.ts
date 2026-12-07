import { Injectable, signal, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ApplicationUser, AuthResponse } from '../models/rfp.model';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiHost =
    typeof window !== 'undefined' && window.location.hostname === 'localhost' ? 'localhost' : '127.0.0.1';
  private baseUrl = `http://${this.apiHost}:8000/api/v1/auth`;

  currentUser = signal<ApplicationUser | null>(this.getStoredUser());
  token = signal<string | null>(localStorage.getItem('apex_rfp_token'));

  get isAuthenticated(): boolean {
    return !!this.token();
  }

  get isManager(): boolean {
    const user = this.currentUser();
    return user?.role === 'Company Manager' || user?.Role === 'Company Manager' || user?.role === 'Admin';
  }

  private getStoredUser(): ApplicationUser | null {
    const stored = localStorage.getItem('apex_rfp_user');
    if (!stored) return null;
    try {
      return JSON.parse(stored);
    } catch {
      return null;
    }
  }

  register(data: {
    display_name: string;
    email: string;
    password: string;
    role: string;
    company: string;
  }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/register`, data).pipe(
      tap((res) => this.setSession(res))
    );
  }

  login(data: { email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, data).pipe(
      tap((res) => this.setSession(res))
    );
  }

  loginWithGoogle(data: {
    email: string;
    display_name?: string;
    avatar_url?: string;
    role?: string;
    company?: string;
    credential?: string;
  }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/google`, data).pipe(
      tap((res) => this.setSession(res))
    );
  }

  getAuthConfig(): Observable<{ google_client_id: string; google_oauth_enabled?: boolean }> {
    return this.http.get<{ google_client_id: string; google_oauth_enabled?: boolean }>(`${this.baseUrl}/config`);
  }

  getGoogleAuthorizeUrl(origin: string): Observable<{ authorization_url: string }> {
    return this.http.get<{ authorization_url: string }>(
      `${this.baseUrl}/google/authorize?origin=${encodeURIComponent(origin)}`
    );
  }

  completeSessionFromToken(token: string): Observable<ApplicationUser> {
    return this.http
      .get<ApplicationUser>(`${this.baseUrl}/me?token=${encodeURIComponent(token)}`)
      .pipe(
        tap((user) => {
          this.setSession({ access_token: token, token_type: 'bearer', user });
        })
      );
  }

  updateProfile(data: { display_name: string; role: string; company: string }): Observable<ApplicationUser> {
    const token = this.token();
    const url = token ? `${this.baseUrl}/profile?token=${encodeURIComponent(token)}` : `${this.baseUrl}/profile`;
    return this.http.put<ApplicationUser>(url, data).pipe(
      tap((updated) => {
        const current = this.currentUser() || ({} as ApplicationUser);
        const merged = { ...current, ...updated };
        localStorage.setItem('apex_rfp_user', JSON.stringify(merged));
        this.currentUser.set(merged);
      })
    );
  }

  setSession(res: AuthResponse): void {
    localStorage.setItem('apex_rfp_token', res.access_token);
    localStorage.setItem('apex_rfp_user', JSON.stringify(res.user));
    this.token.set(res.access_token);
    this.currentUser.set(res.user);
  }

  logout(): void {
    localStorage.removeItem('apex_rfp_token');
    localStorage.removeItem('apex_rfp_user');
    this.token.set(null);
    this.currentUser.set(null);
    this.router.navigate(['/login']);
  }
}
