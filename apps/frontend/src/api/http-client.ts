import { IS_AUTH0 } from '../constants/auth-provider.js';
import { refreshAuth0Session, resetAuth0Session } from '../services/auth0-session.js';
import type { AuthResponse } from '../types/auth.js';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  saveSession,
} from '../services/session-storage.js';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
  };
}

export class ApiError extends Error {
  statusCode: number;
  code?: string;

  constructor(message: string, statusCode: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

let refreshInFlight: Promise<void> | null = null;

function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  return typeof value === 'object' && value !== null;
}

function isAuthResponse(value: unknown): value is AuthResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const response = value as Partial<AuthResponse>;

  return (
    typeof response.accessToken === 'string' &&
    typeof response.refreshToken === 'string' &&
    typeof response.tokenType === 'string' &&
    typeof response.user === 'object' &&
    response.user !== null
  );
}

async function getPayload(response: Response): Promise<unknown> {
  return response.json().catch(() => null);
}

function createApiError(response: Response, payload: unknown) {
  const error = isApiErrorPayload(payload) ? payload.error : undefined;

  return new ApiError(
    error?.message ?? 'No se pudo completar la solicitud.',
    response.status,
    error?.code,
  );
}

function getAuthorizationHeader(options: RequestInit) {
  return new Headers(options.headers).get('Authorization');
}

function getBearerToken(options: RequestInit) {
  const authorization = getAuthorizationHeader(options);

  return authorization?.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : null;
}

function isRefreshEligible(path: string, options: RequestInit) {
  return path !== '/auth/refresh' && getBearerToken(options) !== null;
}

function withAccessToken(options: RequestInit, accessToken: string): RequestInit {
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${accessToken}`);

  return {
    ...options,
    headers,
  };
}

async function fetchApi(path: string, options: RequestInit) {
  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });
}

async function refreshSession() {
  if (IS_AUTH0) { await refreshAuth0Session(); return; }
  const refreshToken = getRefreshToken();

  if (!refreshToken) {
    throw new Error('No refresh token is available.');
  }

  const response = await fetchApi('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
  const payload = await getPayload(response);

  if (!response.ok) {
    throw createApiError(response, payload);
  }

  if (!isAuthResponse(payload)) {
    throw new Error('The refresh response is invalid.');
  }

  saveSession(payload);
}

function getOrStartRefresh() {
  if (!refreshInFlight) {
    refreshInFlight = refreshSession().finally(() => {
      refreshInFlight = null;
    });
  }

  return refreshInFlight;
}

async function toResult<T>(response: Response): Promise<T> {
  if (response.status === 204) {
    return undefined as T;
  }

  const payload = await getPayload(response);

  if (!response.ok) {
    throw createApiError(response, payload);
  }

  return payload as T;
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const accessTokenUsed = getBearerToken(options);
  const response = await fetchApi(path, options);

  if (
    response.status !== 401 ||
    !isRefreshEligible(path, options) ||
    !accessTokenUsed
  ) {
    return toResult<T>(response);
  }

  const originalPayload = await getPayload(response);
  const originalError = createApiError(response, originalPayload);
  const currentAccessToken = getAccessToken();
  let refreshedAccessToken: string;

  try {
    if (currentAccessToken === accessTokenUsed) {
      await getOrStartRefresh();
    }

    const storedAccessToken = getAccessToken();

    if (!storedAccessToken) {
      throw new Error('The access token was not refreshed.');
    }

    refreshedAccessToken = storedAccessToken;
  } catch {
    if (!IS_AUTH0) clearSession();
    throw originalError;
  }
  const retry = await fetchApi(path, withAccessToken(options, refreshedAccessToken));
  if (IS_AUTH0 && retry.status === 401) resetAuth0Session(true);
  return toResult<T>(retry);
}
