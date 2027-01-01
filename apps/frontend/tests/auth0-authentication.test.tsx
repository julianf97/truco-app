import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import RegisterForm from '../src/components/auth/register-form.js';
import { validateAuthForm } from '../src/hooks/use-auth-form.js';
import { getAuth0ErrorMessage, getAuth0FieldErrors, getAuth0RegistrationErrorMessage } from '../src/services/auth0-errors.js';
import { Auth0RequestError, acceptSession, auth0Request, getAuth0Session, refreshAuth0Session, resetAuth0Session, updateAuth0Session, validateAuth0Session } from '../src/services/auth0-session.js';

vi.mock('../src/constants/auth-provider.js', () => ({ IS_AUTH0: true, AUTH_API_URL: 'http://localhost:3000' }));
const valid = { username: 'player_one', email: 'player@example.test', password: 'a-password-long-enough', confirmPassword: 'a-password-long-enough' };
const user = { id: 42, username: 'player_one', email: valid.email, role: 'regular', enabled: true, hasGoogleLogin: false, hasPassword: true, emailVerified: true, createdAt: '', updatedAt: '' };
const session = { status: 'authenticated' as const, user, csrfToken: 'csrf', accessToken: 'access', expiresAt: Date.now() + 3600000 };
const response = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => { resetAuth0Session(); sessionStorage.clear(); localStorage.clear(); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); resetAuth0Session(); });

describe('safe auth validation', () => {
  it('does not apply registration password policy to existing login credentials', () => {
    expect(validateAuthForm({ ...valid, password: 'short' }, 'login', 15)).toEqual({});
    expect(validateAuthForm({ ...valid, password: 'short' }, 'register', 15).password).toContain('15');
  });
  it('validates required fields, confirmation and UTF-8 password limits', () => {
    expect(validateAuthForm({ username: '', email: '', password: '', confirmPassword: '' }, 'register', 15)).toMatchObject({ username: expect.any(String), email: expect.any(String), password: expect.any(String) });
    expect(validateAuthForm({ ...valid, confirmPassword: 'other' }, 'register', 15).confirmPassword).toBeTruthy();
    expect(validateAuthForm({ ...valid, password: '🔒'.repeat(30) }, 'register', 15).password).toContain('72');
  });
  it('never exposes raw provider errors or account enumeration details', () => {
    expect(getAuth0ErrorMessage({ code: 'invalid_signup', message: 'email already exists secret internal info' })).not.toContain('exists');
    expect(getAuth0ErrorMessage(new Auth0RequestError('anything', 429))).toContain('demasiados intentos');
    expect(getAuth0ErrorMessage(new Auth0RequestError('NETWORK_ERROR', 0))).toContain('conexión');
  });
  it('turns rejected signup into actionable, non-enumerating modal copy', () => {
    for (const code of ['AUTH0_REQUEST_REJECTED', 'invalid_signup', 'user_exists']) {
      const message = getAuth0RegistrationErrorMessage(new Auth0RequestError(code, 400));
      expect(message).toContain('iniciá sesión o recuperá tu contraseña');
      expect(message).not.toContain('ya existe');
    }
    expect(getAuth0RegistrationErrorMessage(new Auth0RequestError('PASSWORD_REQUIREMENTS', 400))).toContain('contrase');
  });
  it('maps only allowlisted failed password rules', () => {
    const error = new Auth0RequestError('INVALID_PASSWORD', 400, {}, [{ code: 'lengthAtLeast', format: [15] }, { code: 'untrusted <script>', format: [] }]);
    expect(getAuth0FieldErrors(error).password).toBe('Usá al menos 15 caracteres.');
    expect(getAuth0FieldErrors({ code: 'invalid_signup' })).toEqual({});
  });
  it('shows field errors after submission, retains input and suppresses duplicate submissions', async () => {
    let finish: (value: boolean) => void = () => undefined;
    const submit = vi.fn(() => new Promise<boolean>((resolve) => { finish = resolve; }));
    render(<RegisterForm isSubmitting={false} passwordMinLength={15} onSubmit={submit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Registrarse' }));
    expect(await screen.findByText('Ingresá un email válido.')).toBeTruthy();
    for (const [name, value] of Object.entries(valid)) fireEvent.change(document.querySelector(`input[name="${name}"]`)!, { target: { value } });
    const form = screen.getByRole('button', { name: 'Registrarse' }).closest('form')!;
    fireEvent.submit(form); fireEvent.submit(form);
    expect(submit).toHaveBeenCalledTimes(1);
    finish(false);
    await waitFor(() => expect((document.querySelector('input[name="email"]') as HTMLInputElement).value).toBe(valid.email));
  });
});

describe('mediated session lifecycle', () => {
  it('keeps access token and profile in memory only', async () => {
    const { getAccessToken, getStoredUser, getRefreshToken } = await import('../src/services/session-storage.js');
    acceptSession(session);
    expect(getAccessToken()).toBe('access'); expect(getStoredUser()?.id).toBe(42); expect(getRefreshToken()).toBeNull();
    expect(sessionStorage.length).toBe(0); expect(localStorage.length).toBe(0);
  });
  it('rejects invalid authenticated profiles and accepts verification/login-required states', () => {
    expect(() => validateAuth0Session({ ...session, user: { ...user, id: 'auth0|external' } })).toThrow();
    expect(() => validateAuth0Session({ ...session, csrfToken: undefined })).toThrow();
    expect(validateAuth0Session({ status: 'login_required', csrfToken: 'pending', email: valid.email }).status).toBe('login_required');
  });
  it('uses credentials and CSRF while single-flighting simultaneous refresh requests', async () => {
    acceptSession(session);
    const fetch = vi.fn(async () => response({ ...session, accessToken: 'new-access' })); vi.stubGlobal('fetch', fetch);
    await Promise.all([refreshAuth0Session(), refreshAuth0Session(), refreshAuth0Session()]);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]?.[0]).toBe('http://localhost:3000/auth0/refresh');
    expect(getAuth0Session().accessToken).toBe('new-access');
  });
  it('does not resurrect an authenticated session after logout races an in-flight response', async () => {
    let finish: (value: Response) => void = () => undefined;
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>((resolve) => { finish = resolve; })));
    const loading = updateAuth0Session('/session'); resetAuth0Session(); finish(response(session));
    await expect(loading).rejects.toMatchObject({ status: 401 }); expect(getAuth0Session().status).toBe('anonymous');
  });
  it('clears identity on rejected renewal but preserves it for recoverable network failures', async () => {
    acceptSession(session); vi.stubGlobal('fetch', vi.fn(async () => response({ error: { code: 'SESSION_EXPIRED' } }, 401)));
    await expect(refreshAuth0Session()).rejects.toMatchObject({ status: 401 }); expect(getAuth0Session().status).toBe('anonymous');
    acceptSession(session); vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline'); }));
    await expect(refreshAuth0Session()).rejects.toMatchObject({ code: 'NETWORK_ERROR' }); expect(getAuth0Session().user?.id).toBe(42);
  });
  it('parses provider policy details without reflecting raw provider text', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ error: { code: 'INVALID_PASSWORD', message: 'secret', details: { rules: [{ code: 'lengthAtLeast', format: [15] }] } } }, 400)));
    await expect(auth0Request('/register', 'POST', {})).rejects.toMatchObject({ code: 'INVALID_PASSWORD', rules: [{ code: 'lengthAtLeast', format: [15] }] });
  });
});
