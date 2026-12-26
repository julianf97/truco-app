import type {
  AuthOperationResponse,
  AuthResponse,
  AuthUser,
  GoogleRegistrationCredentials,
  LoginCredentials,
  RegisterCredentials,
} from '../types/auth.js';
import { request } from './http-client.js';

export function registerUser(credentials: RegisterCredentials) {
  return request<AuthOperationResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function loginUser(credentials: LoginCredentials) {
  return request<AuthOperationResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function loginWithGoogle(credential: string) {
  return request<AuthOperationResponse>('/auth/google/login', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  });
}

export function registerWithGoogle(
  credentials: GoogleRegistrationCredentials,
) {
  return request<AuthOperationResponse>('/auth/google/register', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });
}

export function verifyEmail(email: string, code: string) {
  return request<AuthResponse>('/auth/email-verification/verify', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  });
}

export function resendEmailVerificationCode(email: string) {
  return request<void>('/auth/email-verification/resend', {
    method: 'POST',
    body: JSON.stringify({ email }),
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
