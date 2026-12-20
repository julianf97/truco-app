import { AUTH_STORAGE_KEYS } from '../constants/auth.js';
import type { AuthResponse, AuthUser } from '../types/auth.js';

export function saveSession({ accessToken, refreshToken, user }: AuthResponse) {
  sessionStorage.setItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  sessionStorage.setItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  sessionStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(user));
}

function isAuthUser(value: unknown): value is AuthUser {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { id?: unknown }).id === 'number' &&
    typeof (value as { username?: unknown }).username === 'string' &&
    typeof (value as { email?: unknown }).email === 'string' &&
    typeof (value as { hasGoogleLogin?: unknown }).hasGoogleLogin ===
      'boolean' &&
    typeof (value as { hasPassword?: unknown }).hasPassword === 'boolean' &&
    typeof (value as { emailVerified?: unknown }).emailVerified === 'boolean'
  );
}

export function getStoredUser(): AuthUser | null {
  const serializedUser = sessionStorage.getItem(AUTH_STORAGE_KEYS.USER);

  if (!serializedUser) {
    return null;
  }

  try {
    const user: unknown = JSON.parse(serializedUser);
    return isAuthUser(user) ? user : null;
  } catch {
    clearSession();
    return null;
  }
}

export function getRefreshToken() {
  return sessionStorage.getItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN);
}

export function getAccessToken() {
  return sessionStorage.getItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN);
}

export function updateStoredUser(user: AuthUser) {
  sessionStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(user));
}

export function clearSession() {
  Object.values(AUTH_STORAGE_KEYS).forEach((key) => {
    sessionStorage.removeItem(key);
  });
}
