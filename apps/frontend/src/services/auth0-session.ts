import { AUTH_API_URL } from '../constants/auth-provider.js';
import { clearSession, isAuthUser, setMemorySession } from './session-storage.js';
import type { AuthUser, FormErrors } from '../types/auth.js';

export interface Auth0Session {
  status: 'anonymous' | 'authenticated' | 'verification_required' | 'profile_required' | 'link_required' | 'login_required';
  user?: AuthUser;
  email?: string;
  accessToken?: string;
  expiresAt?: number;
  csrfToken?: string;
}
export interface PasswordRule { code: string; format: number[] }
export class Auth0RequestError extends Error {
  constructor(public code: string, public status: number, public fieldErrors: FormErrors = {}, public rules: PasswordRule[] = []) {
    super(code);
  }
}
const listeners = new Set<() => void>();
let current: Auth0Session = { status: 'anonymous' };
let initialized = false;
let bootstrap: Promise<void> | null = null;
let refresh: Promise<Auth0Session> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
let revision = 0;
const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('truco.auth-session') : null;

export const getAuth0Session = () => current;
export const isAuth0Initialized = () => initialized;
export function subscribeToAuth0Session(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function notify() { listeners.forEach((listener) => listener()); }
export function acceptSession(session: Auth0Session) {
  clearTimeout(refreshTimer);
  current = session;
  initialized = true;
  setMemorySession(session.accessToken ?? null, session.status === 'authenticated' ? session.user ?? null : null);
  if (session.status === 'authenticated' && session.expiresAt) {
    refreshTimer = setTimeout(() => { void refreshAuth0Session().catch(() => undefined); }, Math.max(1000, session.expiresAt - Date.now() - 60000));
  }
  notify();
}
export function resetAuth0Session(broadcast = false) {
  revision += 1;
  acceptSession({ status: 'anonymous' });
  clearSession();
  if (broadcast) channel?.postMessage({ type: 'logout' });
}
channel?.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (typeof event.data === 'object' && event.data !== null && 'type' in event.data && event.data.type === 'logout') resetAuth0Session();
});
function readRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {};
}
export async function auth0Request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (current.csrfToken) headers['X-CSRF-Token'] = current.csrfToken;
  let response: Response;
  try {
    response = await fetch(`${AUTH_API_URL}/auth0${path}`, { method, credentials: 'include', cache: 'no-store', headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  } catch { throw new Auth0RequestError('NETWORK_ERROR', 0); }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = readRecord(readRecord(payload).error);
    const fields: FormErrors = {};
    const details = readRecord(error.details);
    const rawFields = readRecord(details.fieldErrors ?? error.fieldErrors);
    for (const key of ['username', 'email', 'password', 'confirmPassword'] as const) {
      if (typeof rawFields[key] === 'string') fields[key] = rawFields[key];
    }
    const rules: PasswordRule[] = [];
    if (Array.isArray(details.rules)) {
      for (const rule of details.rules) {
        const item = readRecord(rule);
        if (typeof item.code === 'string' && Array.isArray(item.format) && item.format.every((value: unknown) => typeof value === 'number')) rules.push({ code: item.code, format: item.format });
      }
    }
    throw new Auth0RequestError(typeof error.code === 'string' ? error.code : 'AUTH0_UNAVAILABLE', response.status, fields, rules);
  }
  return payload as T;
}
export function validateAuth0Session(value: unknown): Auth0Session {
  const data = readRecord(value);
  const statuses = ['authenticated', 'verification_required', 'profile_required', 'link_required', 'login_required'];
  if (typeof data.status !== 'string' || !statuses.includes(data.status) || typeof data.csrfToken !== 'string') throw new Auth0RequestError('INVALID_SESSION', 502);
  if (data.status === 'authenticated' && (!isAuthUser(data.user) || !Number.isSafeInteger(data.user.id) || data.user.id <= 0 || data.user.enabled !== true || data.user.emailVerified !== true || typeof data.accessToken !== 'string' || typeof data.expiresAt !== 'number' || !Number.isFinite(data.expiresAt))) throw new Auth0RequestError('INVALID_SESSION', 502);
  return data as unknown as Auth0Session;
}
export async function updateAuth0Session(path: string, method = 'GET', body?: unknown) {
  const requestRevision = revision;
  const data = validateAuth0Session(await auth0Request<unknown>(path, method, body));
  if (requestRevision !== revision) throw new Auth0RequestError('SESSION_EXPIRED', 401);
  acceptSession(data);
  return data;
}
export function bootstrapAuth0Session() {
  bootstrap ??= updateAuth0Session('/session').then(() => undefined).catch((error: unknown) => {
    if (error instanceof Auth0RequestError && error.status === 401) resetAuth0Session();
    else { initialized = true; notify(); throw error; }
  }).finally(() => { bootstrap = null; });
  return bootstrap;
}
export function refreshAuth0Session() {
  refresh ??= updateAuth0Session('/refresh', 'POST', {}).catch((error: unknown) => {
    if (error instanceof Auth0RequestError && [401, 403].includes(error.status)) resetAuth0Session(true);
    throw error;
  }).finally(() => { refresh = null; });
  return refresh;
}
export async function logoutAuth0() {
  try {
    const { logoutUrl } = await auth0Request<{ logoutUrl?: string }>('/logout', 'POST', {});
    resetAuth0Session(true);
    if (logoutUrl) {
      const { domain } = await auth0Request<{ domain: string }>('/config');
      const destination = new URL(logoutUrl);
      if (destination.protocol === 'https:' && destination.hostname === domain && ['/v2/logout', '/oidc/logout'].includes(destination.pathname)) window.location.assign(destination.href);
    }
  } finally { resetAuth0Session(true); }
}
