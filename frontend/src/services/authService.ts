import { apiClient, getCsrfToken } from "./apiClient";

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegistrationPayload extends LoginPayload {
  full_name: string;
}

export const authService = {
  /** GET /api/v1/auth/csrf; the backend also sets its matching readable cookie. */
  getCsrfToken: () => getCsrfToken(),

  /** POST /api/v1/auth/register; backend registration also establishes a session. */
  register: (payload: RegistrationPayload) =>
    apiClient.post<AuthUser, RegistrationPayload>("/api/v1/auth/register", payload),

  /** POST /api/v1/auth/login; access and refresh tokens remain HttpOnly cookies. */
  login: (payload: LoginPayload) =>
    apiClient.post<AuthUser, LoginPayload>("/api/v1/auth/login", payload),

  /** GET /api/v1/auth/me; the shared client refreshes an expired access cookie once. */
  getCurrentUser: () => apiClient.get<AuthUser>("/api/v1/auth/me"),

  /** POST /api/v1/auth/refresh; the shared client coalesces simultaneous refreshes. */
  refresh: () => apiClient.post<AuthUser>("/api/v1/auth/refresh"),

  /** POST /api/v1/auth/logout; server revokes the refresh session and clears cookies. */
  logout: () => apiClient.post<void>("/api/v1/auth/logout"),
};
