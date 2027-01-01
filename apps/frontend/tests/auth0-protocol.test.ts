import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ login: vi.fn(), authorize: vi.fn(), constructor: vi.fn() }));
vi.mock('auth0-js', () => ({ default: { WebAuth: class {
  constructor(options: unknown) { sdk.constructor(options); }
  login = sdk.login;
  authorize = sdk.authorize;
} } }));
vi.mock('../src/constants/auth-provider.js', () => ({ IS_AUTH0: true, AUTH_API_URL: 'http://localhost:3000' }));

const config = { domain: 'example.auth0.com', clientId: 'public-client', audience: 'https://api.example.test', connection: 'db', googleConnection: 'google-oauth2', passwordMinLength: 15, callbackUrl: 'http://localhost:3000/auth0/callback' };
const transaction = { ...config, state: 'server-state', nonce: 'server-nonce', codeChallenge: 'server-challenge', codeChallengeMethod: 'S256', redirectUri: config.callbackUrl };
const user = { id: 17, username: 'player', email: 'player@example.test', enabled: true, hasGoogleLogin: false, hasPassword: true, emailVerified: true };
const session = { status: 'authenticated', accessToken: 'old-access', csrfToken: 'csrf', expiresAt: Date.now() + 3600000, user };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => { vi.resetModules(); vi.clearAllMocks(); });
afterEach(async () => { const store = await import('../src/services/auth0-session.js'); store.resetAuth0Session(); vi.unstubAllGlobals(); });

describe('Embedded Authorization Code + PKCE boundary', () => {
  it('uses a server-owned PKCE transaction and never requests password/implicit grants', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => { calls.push({ url, init }); return reply(url.endsWith('/config') ? config : transaction); }));
    const { startEmbeddedLogin } = await import('../src/services/auth0-client.js');
    const rejected = { code: 'invalid_user_password' };
    sdk.login.mockImplementation((_options: unknown, callback: (error: unknown) => void) => callback(rejected));
    await expect(startEmbeddedLogin({ email: 'player@example.test', password: 'not-a-real-password' })).rejects.toEqual(rejected);
    expect(sdk.login.mock.calls[0]?.[0]).toMatchObject({ state: 'server-state', nonce: 'server-nonce', responseType: 'code', codeChallenge: 'server-challenge', codeChallengeMethod: 'S256', prompt: 'none' });
    expect(sdk.constructor).toHaveBeenCalledWith(expect.not.objectContaining({ clientSecret: expect.anything() }));
    expect(calls[1]?.init?.body).not.toContain('not-a-real-password');
    expect(calls.every(({ url }) => !url.includes('/oauth/token'))).toBe(true);
  });
  it('uses the existing Google connection with no popup or hosted login connection', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => reply(url.endsWith('/config') ? config : transaction)));
    const { startEmbeddedLogin } = await import('../src/services/auth0-client.js');
    await startEmbeddedLogin();
    expect(sdk.authorize.mock.calls[0]?.[0]).toMatchObject({ connection: 'google-oauth2', responseType: 'code', codeChallengeMethod: 'S256' });
    expect(sdk.login).not.toHaveBeenCalled();
  });
});

describe('game API mediation regression', () => {
  it('does not destroy an authenticated game session after a recoverable refresh outage', async () => {
    const store = await import('../src/services/auth0-session.js'); store.acceptSession(store.validateAuth0Session(session));
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/refresh') ? reply({ error: { code: 'AUTH0_UNAVAILABLE' } }, 503) : reply({ error: { code: 'EXPIRED' } }, 401)));
    const { request } = await import('../src/api/http-client.js');
    await expect(request('/game/matches/1', { headers: { Authorization: 'Bearer old-access' } })).rejects.toMatchObject({ statusCode: 401 });
    expect(store.getAuth0Session().status).toBe('authenticated');
    expect((await import('../src/services/session-storage.js')).getAccessToken()).toBe('old-access');
  });
  it('retries once using the new access token and does not replay twice on failed authorization', async () => {
    const store = await import('../src/services/auth0-session.js'); store.acceptSession(store.validateAuth0Session(session));
    const calls: RequestInit[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
      calls.push(init);
      if (url.endsWith('/refresh')) return reply({ ...session, accessToken: 'new-access' });
      return reply({ error: { code: 'EXPIRED' } }, 401);
    }));
    const { request } = await import('../src/api/http-client.js');
    await expect(request('/game/matches/1', { headers: { Authorization: 'Bearer old-access' } })).rejects.toMatchObject({ statusCode: 401 });
    expect(calls).toHaveLength(3);
    expect(new Headers(calls[2]?.headers).get('Authorization')).toBe('Bearer new-access');
    expect(store.getAuth0Session().status).toBe('anonymous');
  });
});
