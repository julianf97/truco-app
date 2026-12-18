import type { AuthResponse, AuthUser, LoginCredentials, RegisterCredentials } from '../types/auth.js';
import { request } from './http-client.js';

export function registerUser(credentials: RegisterCredentials) {
  return request<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function loginUser(credentials: LoginCredentials) {
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function loginWithGoogle(credential: string) {
  return request<AuthResponse>('/auth/google/login', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
}

export function registerWithGoogle(credential: string) {
  return request<AuthResponse>('/auth/google/register', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
}

export function setPassword(accessToken: string, password: string) {
  return request<{ user: AuthUser }>('/auth/password', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ password }),
  });
}
export function logoutUser(refreshToken: string) {
  return request<null>('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
}
