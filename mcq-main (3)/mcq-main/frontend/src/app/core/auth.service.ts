import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap } from 'rxjs';

export type UserRole = 'admin' | 'teacher' | 'student';

interface LoginRequest {
  username: string;
  password: string;
}

interface StudentRegisterRequest {
  username: string;
  password: string;
  first_name: string;
  last_name: string;
  email: string;
}

interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

interface MessageResponse {
  message: string;
}

interface LoginResponse {
  id: number;
  access_token: string;
  token_type: string;
  role: UserRole;
  username: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
}

interface JwtPayload {
  id?: number;
  user_id?: number;
  sub?: string;
  role?: string;
  exp?: number;
  username?: string;
  first_name?: string;
  last_name?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly apiBaseUrl = 'http://localhost:8000';
  private readonly tokenStorageKey = 'mcq_access_token';
  private readonly profileStorageKey = 'mcq_user_profile';

  constructor(private readonly http: HttpClient) {}

  login(username: string, password: string): Observable<UserRole> {
    const payload: LoginRequest = { username, password };

    return this.http
      .post<LoginResponse>(`${this.apiBaseUrl}/auth/login`, payload)
      .pipe(
        tap((response) => {
          this.setToken(response.access_token);
          this.setProfile(response);
        }),
        map((response) => response.role),
      );
  }

  registerStudent(payload: StudentRegisterRequest): Observable<void> {
    return this.http
      .post(`${this.apiBaseUrl}/auth/register/student`, payload)
      .pipe(map(() => void 0));
  }

  changePassword(currentPassword: string, newPassword: string): Observable<string> {
    const payload: ChangePasswordRequest = {
      current_password: currentPassword,
      new_password: newPassword,
    };

    return this.http
      .post<MessageResponse>(`${this.apiBaseUrl}/auth/change-password`, payload)
      .pipe(map((response) => response.message));
  }

  logout(): void {
    localStorage.removeItem(this.tokenStorageKey);
    localStorage.removeItem(this.profileStorageKey);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenStorageKey);
  }

  isAuthenticated(): boolean {
    const token = this.getToken();
    if (!token) {
      return false;
    }

    const payload = this.decodeToken(token);
    if (!payload?.exp) {
      return true;
    }

    return payload.exp * 1000 > Date.now();
  }

  getRole(): UserRole | null {
    const profile = this.getProfile();
    if (profile?.role) {
      return profile.role;
    }

    const token = this.getToken();
    if (!token) {
      return null;
    }

    return this.extractRole(token);
  }

  getUsername(): string | null {
    const profile = this.getProfile();
    if (profile?.username) {
      return profile.username;
    }

    const token = this.getToken();
    if (!token) {
      return null;
    }

    const payload = this.decodeToken(token);
    return payload?.username ?? payload?.sub ?? null;
  }

  getUserId(): number | null {
    const profile = this.getProfile();
    if (typeof profile?.id === 'number') {
      return profile.id;
    }

    const token = this.getToken();
    if (!token) {
      return null;
    }

    const payload = this.decodeToken(token);
    if (typeof payload?.id === 'number') {
      return payload.id;
    }
    if (typeof payload?.user_id === 'number') {
      return payload.user_id;
    }
    return null;
  }

  getRedirectPathForRole(role: UserRole): string {
    if (role === 'admin') {
      return '/admin';
    }

    if (role === 'teacher') {
      return '/teacher';
    }

    return '/student';
  }

  getDisplayName(): string {
    const profile = this.getProfile();
    if (profile) {
      const firstName = profile.first_name?.trim() ?? '';
      const lastName = profile.last_name?.trim() ?? '';
      const fullName = `${firstName} ${lastName}`.trim();
      if (fullName) {
        return fullName;
      }
      if (profile.username) {
        return profile.username;
      }
    }

    const token = this.getToken();
    if (!token) {
      return 'User';
    }

    const payload = this.decodeToken(token);
    const firstName = payload?.first_name?.trim() ?? '';
    const lastName = payload?.last_name?.trim() ?? '';
    const fullName = `${firstName} ${lastName}`.trim();
    if (fullName) {
      return fullName;
    }

    const username = payload?.username?.trim() || payload?.sub?.trim();
    return username || 'User';
  }

  private setToken(token: string): void {
    localStorage.setItem(this.tokenStorageKey, token);
  }

  private setProfile(response: LoginResponse): void {
    const profile = {
      id: response.id,
      role: response.role,
      username: response.username,
      first_name: response.first_name,
      last_name: response.last_name,
      email: response.email,
    };
    localStorage.setItem(this.profileStorageKey, JSON.stringify(profile));
  }

  private getProfile():
    | {
        role: UserRole;
        id: number;
        username: string;
        first_name: string | null;
        last_name: string | null;
        email: string | null;
      }
    | null {
    const rawProfile = localStorage.getItem(this.profileStorageKey);
    if (!rawProfile) {
      return null;
    }

    try {
      return JSON.parse(rawProfile);
    } catch {
      return null;
    }
  }

  private decodeToken(token: string): JwtPayload | null {
    const parts = token.split('.');
    if (parts.length < 2) {
      return null;
    }

    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const jsonPayload = atob(padded);
      return JSON.parse(jsonPayload) as JwtPayload;
    } catch {
      return null;
    }
  }

  private extractRole(token: string): UserRole {
    const payload = this.decodeToken(token);
    const role = payload?.role;

    if (role === 'admin' || role === 'teacher' || role === 'student') {
      return role;
    }

    // Fallback for backends that only include "sub" and not "role" in JWT payload.
    if (payload?.sub === 'admin') {
      return 'admin';
    }

    return 'student';
  }
}
