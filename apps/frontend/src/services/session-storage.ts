import { IS_AUTH0 } from '../constants/auth-provider.js';
import { AUTH_STORAGE_KEYS } from '../constants/auth.js';
import type { AuthResponse, AuthUser } from '../types/auth.js';

let memoryToken: string | null = null;
let memoryUser: AuthUser | null = null;
const listeners = new Set<() => void>();
export function subscribeToSession(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function setMemorySession(accessToken: string | null, user: AuthUser | null) {
  memoryToken = accessToken;
  memoryUser = user;
  listeners.forEach((listener) => listener());
}
export function saveSession({ accessToken, refreshToken, user }: AuthResponse) {
  if (IS_AUTH0) { setMemorySession(accessToken, user); return; }
  sessionStorage.setItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN, accessToken);
  sessionStorage.setItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN, refreshToken);
  sessionStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(user));
}

export function isAuthUser(value: unknown): value is AuthUser {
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
  if (IS_AUTH0) return memoryUser;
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
  return IS_AUTH0 ? null : sessionStorage.getItem(AUTH_STORAGE_KEYS.REFRESH_TOKEN);
}

export function getAccessToken() {
  return IS_AUTH0 ? memoryToken : sessionStorage.getItem(AUTH_STORAGE_KEYS.ACCESS_TOKEN);
}

export function updateStoredUser(user: AuthUser) {
  if (IS_AUTH0) { setMemorySession(memoryToken, user); return; }
  sessionStorage.setItem(AUTH_STORAGE_KEYS.USER, JSON.stringify(user));
}

export function clearSession() {
  setMemorySession(null, null);
  Object.values(AUTH_STORAGE_KEYS).forEach((key) => {
    sessionStorage.removeItem(key);
  });
}
