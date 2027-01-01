import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { sequelize } from '../../src/db/index.js';
import { getSelectedSchema, quoteIdentifier } from '../../src/db/config.js';
import User from '../../src/models/user.js';
import Auth0Identity from '../../src/models/auth0-identity.js';
import Auth0Session from '../../src/models/auth0-session.js';

jest.unstable_mockModule('../../src/services/auth0-token-service.js', () => ({
  verifyAuth0Jwt: async () => ({}),
  validateAuth0AccessToken: async () => ({
    sub: 'auth0|database-player',
    exp: Math.floor(Date.now() / 1000) + 900,
  }),
}));
const first =
  await import('../../src/services/auth0-service.js?instance=auth0-one');
const second =
  await import('../../src/services/auth0-service.js?instance=auth0-two');
const { encryptSession, decryptSession, hashToken } =
  await import('../../src/utils/auth0-session.js');
const enabled = process.env.RUN_DB_INTEGRATION_TESTS === 'true';
const suite = enabled ? describe : describe.skip;
const schema = getSelectedSchema();
const oldFetch = global.fetch;
let ownsSchema = false;
suite('Auth0 PostgreSQL concurrency and integrity', () => {
  beforeAll(async () => {
    if (
      process.env.DB_USE_TEST_SCHEMA !== 'true' ||
      schema === (process.env.DB_SCHEMA ?? 'public') ||
      ['public', 'information_schema'].includes(schema) ||
      schema.startsWith('pg_') ||
      (!schema.startsWith('auth0_test_') &&
        !/^[A-Za-z_][A-Za-z0-9_]{0,23}_run_\d+_\d+$/.test(schema))
    )
      throw new Error('An isolated non-system test schema is required.');
    Object.assign(process.env, {
      AUTH0_DOMAIN: 'database-test.auth0.com',
      AUTH0_ISSUER_BASE_URL: 'https://database-test.auth0.com/',
      AUTH0_AUDIENCE: 'https://api.truco.app',
      AUTH0_CLIENT_ID: 'test-client',
      AUTH0_CLIENT_SECRET: 'test-only',
      AUTH0_SESSION_ENCRYPTION_KEY: Buffer.alloc(32, 3).toString('base64'),
    });
    await sequelize.authenticate();
    // Refuse existing schemas. Cleanup may remove only a schema this suite created.
    await sequelize.query(`CREATE SCHEMA ${quoteIdentifier(schema)}`);
    ownsSchema = true;
    await User.sync({ force: true });
    await Auth0Identity.sync({ force: true });
    await Auth0Session.sync({ force: true });
  });
  afterEach(async () => {
    global.fetch = oldFetch;
    if (!ownsSchema) return;
    await Auth0Identity.destroy({ where: {} });
    await Auth0Session.destroy({ where: {} });
    await User.destroy({ where: {} });
  });
  afterAll(async () => {
    if (ownsSchema)
      await sequelize.query(
        `DROP SCHEMA IF EXISTS ${quoteIdentifier(schema)} CASCADE`,
      );
    await sequelize.close();
  });
  async function fixture(expiresAt = 0) {
    const user = await User.create({
      username: `player_${randomUUID().slice(0, 8)}`,
      email: 'player@example.test',
      emailVerifiedAt: new Date(),
    });
    await Auth0Identity.create({
      issuer: 'https://database-test.auth0.com/',
      subject: 'auth0|database-player',
      userId: user.id,
    });
    const cookie = randomUUID();
    const session = await Auth0Session.create({
      tokenHash: hashToken(cookie),
      kind: 'session',
      encryptedData: encryptSession({
        csrfToken: 'csrf',
        accessToken: 'expired',
        refreshToken: 'refresh-original',
        expiresAt,
        profile: {
          sub: 'auth0|database-player',
          email: user.email,
          email_verified: true,
        },
      }),
      expiresAt: new Date(Date.now() + 86400000),
      lastUsedAt: new Date(),
    });
    return { cookie, session, user };
  }
  test('two backend instances rotate exactly once under SQL row lock', async () => {
    const { cookie, session, user } = await fixture();
    let refreshCalls = 0;
    global.fetch = jest.fn(async (url) => {
      if (String(url).endsWith('oauth/token')) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 50));
        return {
          ok: true,
          status: 200,
          json: async () => ({
            access_token: 'new-access',
            refresh_token: 'refresh-rotated',
          }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          sub: 'auth0|database-player',
          email: user.email,
          email_verified: true,
        }),
      };
    });
    const results = await Promise.all([
      first.refreshSession(cookie, 'csrf'),
      second.refreshSession(cookie, 'csrf'),
    ]);
    expect(refreshCalls).toBe(1);
    expect(results.map((result) => result.user.id)).toEqual([user.id, user.id]);
    await session.reload();
    expect(decryptSession(session.encryptedData).refreshToken).toBe(
      'refresh-rotated',
    );
    expect(await User.count()).toBe(1);
    expect(await Auth0Identity.count()).toBe(1);
  });
  test('external identity unique constraint preserves existing user and refuses duplicate', async () => {
    const { user } = await fixture();
    await expect(
      Auth0Identity.create({
        issuer: 'https://database-test.auth0.com/',
        subject: 'auth0|database-player',
        userId: user.id,
      }),
    ).rejects.toMatchObject({ name: 'SequelizeUniqueConstraintError' });
    expect(await Auth0Identity.count()).toBe(1);
    expect(await User.count()).toBe(1);
  });
  test('ambiguous refresh failure remains revoked after transaction and cannot retry', async () => {
    const { cookie, session } = await fixture();
    global.fetch = jest.fn(async () => {
      throw new Error('timeout after possible rotation');
    });
    await expect(first.sessionState(cookie)).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    await session.reload();
    expect(session.revokedAt).toBeInstanceOf(Date);
    await expect(second.sessionState(cookie)).rejects.toMatchObject({
      code: 'SESSION_EXPIRED',
    });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });
  test('different sessions concurrently provision one identity and preserve unrelated profiles', async () => {
    const unrelated = await User.create({
      username: 'unrelated',
      email: 'unrelated@example.test',
    });
    const cookies = [randomUUID(), randomUUID()];
    for (const cookie of cookies)
      await Auth0Session.create({
        tokenHash: hashToken(cookie),
        kind: 'session',
        encryptedData: encryptSession({
          csrfToken: 'csrf',
          username: 'new_player',
          accessToken: 'valid',
          refreshToken: 'unused',
          expiresAt: Date.now() + 900000,
          profile: {
            sub: 'auth0|database-player',
            email: 'new@example.test',
            email_verified: true,
          },
        }),
        expiresAt: new Date(Date.now() + 86400000),
        lastUsedAt: new Date(),
      });
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        sub: 'auth0|database-player',
        email: 'new@example.test',
        email_verified: true,
      }),
    }));
    const [a, b] = await Promise.all([
      first.sessionState(cookies[0]),
      second.sessionState(cookies[1]),
    ]);
    expect(a.status).toBe('authenticated');
    expect(b.status).toBe('authenticated');
    expect(a.user.id).toBe(b.user.id);
    expect(await User.count()).toBe(2);
    expect(await Auth0Identity.count()).toBe(1);
    await unrelated.reload();
    expect(unrelated.username).toBe('unrelated');
    expect(unrelated.email).toBe('unrelated@example.test');
  });
});
