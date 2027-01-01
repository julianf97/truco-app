import {
  afterEach,
  beforeEach,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';

const rows = new Map();
const identities = [];
const users = [];
const transaction = { LOCK: { UPDATE: 'UPDATE' } };
const userCreate = jest.fn(async (data) =>
  makeUser({ id: 100 + users.length, ...data }),
);
const userFind = jest.fn(
  async ({ where }) =>
    users.find((user) =>
      Object.entries(where).every(([key, value]) => user[key] === value),
    ) ?? null,
);
const model = {
  findOne: jest.fn(async ({ where }) => rows.get(where.tokenHash) ?? null),
  create: jest.fn(async (data) => {
    const row = {
      ...data,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
        return this;
      }),
      reload: jest.fn(async function () {
        return this;
      }),
    };
    rows.set(data.tokenHash, row);
    return row;
  }),
  update: jest.fn(async (data, { where }) => {
    Object.assign(rows.get(where.tokenHash), data);
  }),
};
model.findOrCreate = jest.fn(async ({ where, defaults }) =>
  rows.has(where.tokenHash)
    ? [rows.get(where.tokenHash), false]
    : [await model.create({ ...defaults, ...where }), true],
);
const identityModel = {
  findOne: jest.fn(
    async ({ where }) =>
      identities.find(
        (identity) =>
          identity.issuer === where.issuer &&
          identity.subject === where.subject,
      ) ?? null,
  ),
  create: jest.fn(async (data) => {
    identities.push(data);
    return data;
  }),
  findOrCreate: jest.fn(async ({ where, defaults }) => {
    const existing = identities.find(
      (item) => item.issuer === where.issuer && item.subject === where.subject,
    );
    return existing
      ? [existing, false]
      : [await identityModel.create({ ...where, ...defaults }), true];
  }),
};
const verify = jest.fn(async (_token, _audience, nonce) => ({
  sub: 'auth0|test',
  nonce,
}));
const validate = jest.fn(async () => ({
  sub: 'auth0|test',
  exp: Math.floor(Date.now() / 1000) + 300,
}));
jest.unstable_mockModule('../../src/db/index.js', () => ({
  sequelize: {
    query: jest.fn(async () => []),
    transaction: async (operation) => operation(transaction),
  },
}));
jest.unstable_mockModule('../../src/models/auth0-session.js', () => ({
  default: model,
}));
jest.unstable_mockModule('../../src/models/auth0-identity.js', () => ({
  default: identityModel,
}));
jest.unstable_mockModule('../../src/models/user.js', () => ({
  default: {
    unscoped: () => ({
      findOne: userFind,
      findByPk: async (id) => users.find((user) => user.id === id),
    }),
    findOne: userFind,
    create: userCreate,
  },
}));
jest.unstable_mockModule('../../src/services/auth0-token-service.js', () => ({
  validateAuth0AccessToken: validate,
  verifyAuth0Jwt: verify,
}));
const { getAuth0Config, getAuthProvider } =
  await import('../../src/config/auth0.js');
const {
  encryptSession,
  decryptSession,
  hashToken,
  codeChallenge,
  secretMatches,
} = await import('../../src/utils/auth0-session.js');
const service = await import('../../src/services/auth0-service.js');
const { trustedMutation, trustedRead } =
  await import('../../src/controllers/auth0-controller.js');
const fetchMock = jest.fn();
const oldFetch = global.fetch;
function makeUser(data) {
  const user = {
    enabled: true,
    role: 'regular',
    ...data,
    update: jest.fn(async function (values) {
      Object.assign(this, values);
      return this;
    }),
  };
  users.push(user);
  return user;
}
async function stored(data, overrides = {}) {
  const token = randomBytes(32).toString('base64url');
  const row = await model.create({
    tokenHash: hashToken(token),
    kind: 'session',
    encryptedData: encryptSession({
      csrfToken: 'csrf',
      expiresAt: Date.now() + 300000,
      accessToken: 'access',
      refreshToken: 'refresh',
      profile: {
        sub: 'auth0|test',
        email: 'player@example.com',
        email_verified: true,
      },
      ...data,
    }),
    expiresAt: new Date(Date.now() + 86400000),
    lastUsedAt: new Date(),
    ...overrides,
  });
  return { token, row };
}
function reply(data, status = 200) {
  return { ok: status < 400, status, json: async () => data };
}
beforeEach(() => {
  rows.clear();
  identities.length = 0;
  users.length = 0;
  jest.clearAllMocks();
  Object.assign(process.env, {
    AUTH_PROVIDER: 'auth0',
    AUTH0_DOMAIN: 'test.auth0.com',
    AUTH0_ISSUER_BASE_URL: 'https://test.auth0.com/',
    AUTH0_AUDIENCE: 'https://api.truco.app',
    AUTH0_CLIENT_ID: 'test-client',
    AUTH0_CLIENT_SECRET: 'not-a-real-secret',
    AUTH0_SESSION_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    NODE_ENV: 'test',
  });
  delete process.env.AUTH0_MANAGEMENT_CLIENT_ID;
  delete process.env.AUTH0_MANAGEMENT_CLIENT_SECRET;
  delete process.env.AUTH0_COOKIE_SECURE;
  global.fetch = fetchMock;
  fetchMock.mockImplementation(async () =>
    reply({
      sub: 'auth0|test',
      email: 'player@example.com',
      email_verified: true,
    }),
  );
});
afterEach(() => {
  global.fetch = oldFetch;
});

describe('Auth0 configuration and credential protection', () => {
  test('uses explicit provider selection, never guessed from token', () => {
    expect(getAuthProvider()).toBe('auth0');
    process.env.AUTH_PROVIDER = 'unknown';
    expect(() => getAuthProvider()).toThrow();
  });
  test('rejects incomplete encryption configuration', () => {
    delete process.env.AUTH0_SESSION_ENCRYPTION_KEY;
    expect(() => getAuth0Config()).toThrow('not configured');
  });
  test('requires HTTPS for production', () => {
    process.env.NODE_ENV = 'production';
    expect(() => getAuth0Config()).toThrow('HTTPS');
  });
  test('encrypts tokens with authenticated encryption and rejects tampering', () => {
    const text = encryptSession({ refreshToken: 'sensitive-refresh' });
    expect(text).not.toContain('sensitive-refresh');
    expect(decryptSession(text)).toEqual({ refreshToken: 'sensitive-refresh' });
    const bytes = Buffer.from(text, 'base64');
    bytes[15] ^= 1;
    expect(() => decryptSession(bytes.toString('base64'))).toThrow();
  });
  test('uses PKCE S256 and constant-time matching', () => {
    expect(codeChallenge('abc')).toHaveLength(43);
    expect(secretMatches('a', 'a')).toBe(true);
    expect(secretMatches('a', 'aa')).toBe(false);
  });
  test('never returns client secret or encryption key in public configuration', () => {
    const result = service.publicConfig();
    expect(JSON.stringify(result)).not.toContain('not-a-real-secret');
    expect(result.clientSecret).toBeUndefined();
  });
  test('rejects untrusted Origin for mutations and session reads', () => {
    const request = { get: () => 'https://evil.example', is: () => true };
    const next = jest.fn();
    trustedMutation(request, {}, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'CSRF_INVALID' }),
    );
    next.mockClear();
    trustedRead(request, {}, next);
    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'CSRF_INVALID' }),
    );
  });
});

describe('Auth0 transaction and session lifecycle', () => {
  test('keeps PKCE verifier server-side and stores only cookie hash', async () => {
    const result = await service.createTransaction({ intent: 'login' });
    expect(result.data.codeChallengeMethod).toBe('S256');
    expect(result.data.verifier).toBeUndefined();
    expect(rows.has(result.token)).toBe(false);
    const pending = decryptSession(
      rows.get(hashToken(result.token)).encryptedData,
    );
    expect(codeChallenge(pending.verifier)).toBe(result.data.codeChallenge);
  });
  test.each([
    'https://evil.example/path',
    '//evil.example',
    '/\\evil.example',
    '/auth0/callback',
    '/mesas?next=https://evil.example',
    '/%2f%2fevil.example',
    '/unknown',
    '/partida/1#token',
  ])('rejects unsafe or unknown returnTo %s', async (returnTo) => {
    await expect(
      service.createTransaction({ intent: 'login', returnTo }),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(rows.size).toBe(0);
  });
  test('restores the original match path after completing authorization', async () => {
    const result = await service.createTransaction({
      intent: 'login',
      returnTo: '/partida/1',
    });
    expect(
      decryptSession(rows.get(hashToken(result.token)).encryptedData).returnTo,
    ).toBe('/partida/1');
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('oauth/token')
        ? reply({
            access_token: 'access',
            id_token: 'id',
            refresh_token: 'refresh',
          })
        : reply({
            sub: 'auth0|test',
            email: 'player@example.com',
            email_verified: true,
          }),
    );
    const done = await service.completeTransaction(result.token, {
      state: result.data.state,
      code: 'code',
    });
    expect(done.returnTo).toBe('/partida/1');
    expect(new URL(done.returnTo, 'http://localhost:5173').href).toBe(
      'http://localhost:5173/partida/1',
    );
  });
  test('rejects callback state mismatch without token exchange', async () => {
    const result = await service.createTransaction({ intent: 'login' });
    await expect(
      service.completeTransaction(result.token, {
        state: 'wrong',
        code: 'code',
      }),
    ).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  test('consumes cancelled callback exactly once', async () => {
    const result = await service.createTransaction({ intent: 'google' });
    await expect(
      service.completeTransaction(result.token, {
        state: result.data.state,
        error: 'access_denied',
      }),
    ).resolves.toEqual({ outcome: 'cancelled', returnTo: '/' });
    await expect(
      service.completeTransaction(result.token, {
        state: result.data.state,
        code: 'code',
      }),
    ).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
  });
  test('provider exchange failure consumes callback', async () => {
    const result = await service.createTransaction({ intent: 'login' });
    fetchMock.mockResolvedValue(reply({ error: 'invalid_grant' }, 400));
    await expect(
      service.completeTransaction(result.token, {
        state: result.data.state,
        code: 'bad',
      }),
    ).rejects.toMatchObject({ code: 'AUTH0_REQUEST_REJECTED' });
    expect(rows.get(hashToken(result.token)).revokedAt).toBeInstanceOf(Date);
  });
  test('requires offline access before claiming persistent login', async () => {
    const result = await service.createTransaction({ intent: 'login' });
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('oauth/token')
        ? reply({ access_token: 'access', id_token: 'id' })
        : reply({
            sub: 'auth0|test',
            email: 'player@example.com',
            email_verified: true,
          }),
    );
    await expect(
      service.completeTransaction(result.token, {
        state: result.data.state,
        code: 'code',
      }),
    ).rejects.toMatchObject({ code: 'AUTH0_OFFLINE_ACCESS_REQUIRED' });
  });
  test('stores access and refresh tokens encrypted after callback', async () => {
    const result = await service.createTransaction({ intent: 'login' });
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('oauth/token')
        ? reply({
            access_token: 'access',
            id_token: 'id',
            refresh_token: 'refresh',
          })
        : reply({
            sub: 'auth0|test',
            email: 'player@example.com',
            email_verified: true,
          }),
    );
    const done = await service.completeTransaction(result.token, {
      state: result.data.state,
      code: 'code',
    });
    expect(done.outcome).toBe('success');
    expect(done.accessToken).toBeUndefined();
    expect(rows.get(hashToken(done.token)).encryptedData).not.toContain(
      'refresh',
    );
    expect(verify).toHaveBeenCalledWith('id', 'test-client', result.data.nonce);
  });
  test('returns the existing internal ID without changing role or profile', async () => {
    makeUser({
      id: 7,
      username: 'existing',
      email: 'player@example.com',
      emailVerifiedAt: new Date(),
      role: 'admin',
    });
    identities.push({
      issuer: 'https://test.auth0.com/',
      subject: 'auth0|test',
      userId: 7,
    });
    const { token } = await stored({});
    const result = await service.sessionState(token);
    expect(result.user.id).toBe(7);
    expect(result.user.role).toBe('admin');
    expect(result.accessToken).toBe('access');
    expect(result.refreshToken).toBeUndefined();
    expect(userCreate).not.toHaveBeenCalled();
  });
  test('does not auto-link matching email', async () => {
    makeUser({ id: 9, email: 'player@example.com' });
    const { token } = await stored({});
    const result = await service.sessionState(token);
    expect(result.status).toBe('link_required');
    expect(result.accessToken).toBeUndefined();
    expect(identityModel.create).not.toHaveBeenCalled();
  });
  test('does not provision unverified accounts or expose API token', async () => {
    fetchMock.mockResolvedValue(
      reply({
        sub: 'auth0|test',
        email: 'player@example.com',
        email_verified: false,
      }),
    );
    const { token } = await stored({ username: 'player' });
    const result = await service.sessionState(token);
    expect(result.status).toBe('verification_required');
    expect(result.accessToken).toBeUndefined();
    expect(userCreate).not.toHaveBeenCalled();
  });
  test('requires explicit profile username and ignores external roles', async () => {
    const { token } = await stored({});
    const result = await service.sessionState(token);
    expect(result.status).toBe('profile_required');
    expect(result.accessToken).toBeUndefined();
  });
  test('rejects expired and revoked sessions', async () => {
    const a = await stored({}, { expiresAt: new Date(0) });
    await expect(service.sessionState(a.token)).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    const b = await stored({}, { revokedAt: new Date() });
    await expect(service.sessionState(b.token)).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
  });
  test('requires CSRF even when refresh header is missing', async () => {
    const { token } = await stored({});
    await expect(service.refreshSession(token)).rejects.toMatchObject({
      code: 'CSRF_INVALID',
    });
    await expect(service.refreshSession(token, 'wrong')).rejects.toMatchObject({
      code: 'CSRF_INVALID',
    });
  });
  test('revokes on ambiguous refresh timeout, never reuses old rotating token', async () => {
    const { token, row } = await stored({ expiresAt: 0 });
    fetchMock.mockRejectedValue(new Error('timeout'));
    await expect(service.sessionState(token)).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    expect(row.revokedAt).toBeInstanceOf(Date);
    await expect(service.sessionState(token)).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  test.each([undefined, '', 'refresh'])(
    'revokes when refresh token rotation is missing or unchanged (%j)',
    async (refreshToken) => {
      const { token, row } = await stored({ expiresAt: 0 });
      fetchMock.mockResolvedValue(
        reply({ access_token: 'new-access', refresh_token: refreshToken }),
      );
      await expect(service.sessionState(token)).rejects.toMatchObject({
        code: 'AUTH0_REFRESH_ROTATION_REQUIRED',
      });
      expect(row.revokedAt).toBeInstanceOf(Date);
      await expect(service.sessionState(token)).rejects.toMatchObject({
        code: 'SESSION_EXPIRED',
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    },
  );
  test('revokes when profile retrieval fails after successful rotation', async () => {
    const { token, row } = await stored({ expiresAt: 0 });
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('oauth/token')
        ? reply({ access_token: 'new', refresh_token: 'rotated' })
        : Promise.reject(new Error('offline')),
    );
    await expect(service.sessionState(token)).rejects.toMatchObject({
      code: 'AUTH0_UNAVAILABLE',
    });
    expect(row.revokedAt).toBeInstanceOf(Date);
  });
  test('requires a local password proof for email collision', async () => {
    makeUser({
      id: 7,
      email: 'player@example.com',
      passwordHash: await bcrypt.hash('correct-password', 4),
    });
    const { token } = await stored({});
    await expect(
      service.linkIdentity(token, 'csrf', 'wrong'),
    ).rejects.toMatchObject({ code: 'IDENTITY_PROOF_REQUIRED' });
    expect(identities).toHaveLength(0);
    await service.linkIdentity(token, 'csrf', 'correct-password');
    expect(identities[0].userId).toBe(7);
  });
  test('links legacy Google account only by stable verified provider subject', async () => {
    makeUser({
      id: 42,
      username: 'googleplayer',
      email: 'old@example.com',
      googleSubject: 'google-id',
      emailVerifiedAt: new Date(),
    });
    validate.mockResolvedValueOnce({
      sub: 'google-oauth2|google-id',
      exp: Math.floor(Date.now() / 1000) + 300,
    });
    fetchMock.mockResolvedValue(
      reply({
        sub: 'google-oauth2|google-id',
        email: 'new@example.com',
        email_verified: true,
      }),
    );
    const { token } = await stored({});
    const result = await service.sessionState(token);
    expect(result.user.id).toBe(42);
    expect(identities[0].userId).toBe(42);
  });
  test('refuses to claim verification sent without Management API configuration', async () => {
    fetchMock.mockResolvedValue(
      reply({
        sub: 'auth0|test',
        email: 'player@example.com',
        email_verified: false,
      }),
    );
    const { token } = await stored({});
    await expect(
      service.resendVerification(token, 'csrf'),
    ).rejects.toMatchObject({
      code: 'AUTH0_MANAGEMENT_CONFIGURATION_REQUIRED',
    });
  });
  test('verification status reads current Auth0 record instead of stale access-token profile', async () => {
    process.env.AUTH0_MANAGEMENT_CLIENT_ID = 'verification-test';
    process.env.AUTH0_MANAGEMENT_CLIENT_SECRET = 'test-only-management';
    fetchMock.mockImplementation(async (url) => {
      if (String(url).endsWith('oauth/token'))
        return reply({ access_token: 'management-only', expires_in: 60 });
      if (String(url).includes('/api/v2/users/'))
        return reply({
          user_id: 'auth0|test',
          email: 'player@example.com',
          email_verified: true,
        });
      return reply({
        sub: 'auth0|test',
        email: 'player@example.com',
        email_verified: false,
      });
    });
    makeUser({
      id: 7,
      email: 'player@example.com',
      username: 'player',
      emailVerifiedAt: null,
    });
    identities.push({
      issuer: 'https://test.auth0.com/',
      subject: 'auth0|test',
      userId: 7,
    });
    const { token } = await stored({
      profile: {
        sub: 'auth0|test',
        email: 'player@example.com',
        email_verified: false,
      },
    });
    const state = await service.verificationState(token);
    expect(state.status).toBe('authenticated');
    expect(state.user.emailVerified).toBe(true);
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes('/api/v2/users/auth0%7Ctest'),
      ),
    ).toBe(true);
  });
  test('pending registration cannot authenticate even after verification', async () => {
    process.env.AUTH0_MANAGEMENT_CLIENT_ID = 'pending-test';
    process.env.AUTH0_MANAGEMENT_CLIENT_SECRET = 'test-only-management';
    fetchMock.mockImplementation(async (url) =>
      String(url).endsWith('oauth/token')
        ? reply({ access_token: 'management-only', expires_in: 60 })
        : reply({
            user_id: 'auth0|pending',
            email: 'pending@example.com',
            email_verified: true,
          }),
    );
    const { token } = await stored(
      {
        subject: 'auth0|pending',
        email: 'pending@example.com',
        csrfToken: 'csrf',
      },
      { kind: 'registration' },
    );
    const state = await service.registrationState(token);
    expect(state.status).toBe('login_required');
    expect(state.accessToken).toBeUndefined();
    expect(state.user).toBeUndefined();
  });
  test('logout revokes local session even if provider is unavailable', async () => {
    const { token, row } = await stored({});
    fetchMock.mockRejectedValue(new Error('offline'));
    const result = await service.logoutSession(token, 'csrf');
    expect(row.revokedAt).toBeInstanceOf(Date);
    expect(result.logoutUrl).toContain('/v2/logout');
    expect(result.logoutUrl).not.toContain('refresh');
  });
});

describe('Auth0 registration and safe errors', () => {
  test('rejects malformed registration before provider call', async () => {
    await expect(
      service.registerAccount({
        username: 'ab',
        email: 'bad',
        password: 'short',
      }),
    ).rejects.toMatchObject({ code: 'USERNAME_INVALID' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  test('returns only failed password rules without leaking provider descriptions', async () => {
    fetchMock.mockResolvedValue(
      reply(
        {
          code: 'invalid_password',
          description: {
            rules: [
              {
                code: 'lengthAtLeast',
                format: [15],
                verified: false,
                message: 'raw provider',
              },
              { code: 'maxLength', verified: true },
            ],
          },
        },
        400,
      ),
    );
    await expect(
      service.registerAccount({
        username: 'player',
        email: 'player@example.com',
        password: 'long-enough-password',
      }),
    ).rejects.toMatchObject({
      code: 'PASSWORD_REQUIREMENTS',
      details: { rules: [{ code: 'lengthAtLeast', format: [15] }] },
    });
  });
  test('binds pending registration to exact successful signup ID, never email lookup', async () => {
    fetchMock.mockResolvedValue(reply({ _id: 'new-user-id' }));
    const result = await service.registerAccount({
      username: 'player',
      email: 'player@example.com',
      password: 'long-enough-password',
    });
    expect(result.data.status).toBe('verification_required');
    const data = decryptSession(
      rows.get(hashToken(result.token)).encryptedData,
    );
    expect(data.subject).toBe('auth0|new-user-id');
    expect(data.csrfToken).toBe(result.data.csrfToken);
    expect(result.data.accessToken).toBeUndefined();
  });
  test('duplicate signup returns generic error and creates no pending session', async () => {
    fetchMock.mockResolvedValue(
      reply(
        { code: 'invalid_signup', description: 'email already registered' },
        400,
      ),
    );
    await expect(
      service.registerAccount({
        username: 'player',
        email: 'player@example.com',
        password: 'long-enough-password',
      }),
    ).rejects.toMatchObject({ code: 'AUTH0_REQUEST_REJECTED' });
    expect(rows.size).toBe(0);
  });
  test('rate limits persist across repeated calls', async () => {
    await service.rateLimit('register', '127.0.0.1', 1);
    await expect(
      service.rateLimit('register', '127.0.0.1', 1),
    ).rejects.toMatchObject({ code: 'TOO_MANY_REQUESTS' });
  });
});
