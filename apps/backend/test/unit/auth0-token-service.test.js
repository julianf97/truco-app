import {
  afterAll,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import {
  generateKeyPair,
  exportJWK,
  SignJWT,
  createLocalJWKSet,
  jwtVerify,
} from 'jose';

const pair = await generateKeyPair('RS256');
const publicKey = await exportJWK(pair.publicKey);
publicKey.kid = 'test-rsa-key';
const localJwks = createLocalJWKSet({ keys: [publicKey] });
const remote = jest.fn(() => localJwks);
const identityFind = jest.fn();
const userFind = jest.fn();
jest.unstable_mockModule('jose', () => ({
  jwtVerify,
  createRemoteJWKSet: remote,
}));
jest.unstable_mockModule('../../src/models/auth0-identity.js', () => ({
  default: { findOne: identityFind },
}));
jest.unstable_mockModule('../../src/models/user.js', () => ({
  default: { unscoped: () => ({ findByPk: userFind }) },
}));
const { validateAuth0AccessToken, verifyAuth0Jwt, authenticateAuth0Token } =
  await import('../../src/services/auth0-token-service.js');
const previous = { ...process.env };
beforeAll(() =>
  Object.assign(process.env, {
    AUTH0_DOMAIN: 'signature-test.auth0.com',
    AUTH0_ISSUER_BASE_URL: 'https://signature-test.auth0.com/',
    AUTH0_AUDIENCE: 'https://api.truco.app',
    AUTH0_CLIENT_ID: 'test-client',
    AUTH0_CLIENT_SECRET: 'test-only',
    AUTH0_SESSION_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
  }),
);
afterAll(() => {
  process.env = previous;
});
async function token(overrides = {}, key = pair.privateKey) {
  return new SignJWT({
    sub: 'auth0|player',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 900,
    iss: 'https://signature-test.auth0.com/',
    aud: 'https://api.truco.app',
    ...overrides,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-rsa-key' })
    .sign(key);
}

describe('Auth0 real RS256 signatures against a local JWKS', () => {
  test('validates RS256 issuer, audience and expiry and caches key resolver', async () => {
    expect((await validateAuth0AccessToken(await token())).sub).toBe(
      'auth0|player',
    );
    await validateAuth0AccessToken(await token());
    expect(remote).toHaveBeenCalledTimes(1);
  });
  test.each([
    { iss: 'https://wrong.auth0.com/' },
    { aud: 'another-api' },
    { exp: 1 },
    { sub: '' },
    { sub: 123 },
    { sub: 'x'.repeat(256) },
    { exp: undefined },
    { iat: undefined },
  ])('rejects invalid required claims %j', async (claims) => {
    await expect(
      validateAuth0AccessToken(await token(claims)),
    ).rejects.toMatchObject({ code: 'INVALID_OR_EXPIRED_TOKEN' });
  });
  test.each([3601, 30 * 86400])(
    'rejects access token lifetime %s seconds',
    async (lifetime) => {
      await expect(
        validateAuth0AccessToken(
          await token({ exp: Math.floor(Date.now() / 1000) + lifetime }),
        ),
      ).rejects.toMatchObject({
        statusCode: 503,
        code: 'AUTH0_TOKEN_LIFETIME_INVALID',
      });
    },
  );
  test('rejects non-positive access token lifetimes', async () => {
    const future = Math.floor(Date.now() / 1000) + 600;
    await expect(
      validateAuth0AccessToken(await token({ iat: future, exp: future })),
    ).rejects.toMatchObject({ code: 'AUTH0_TOKEN_LIFETIME_INVALID' });
    await expect(
      validateAuth0AccessToken(await token({ iat: future, exp: future - 1 })),
    ).rejects.toMatchObject({ code: 'AUTH0_TOKEN_LIFETIME_INVALID' });
  });
  test('does not apply access lifetime policy to ID tokens', async () => {
    const id = await token({
      aud: 'test-client',
      nonce: 'nonce',
      exp: Math.floor(Date.now() / 1000) + 86400,
    });
    await expect(
      verifyAuth0Jwt(id, 'test-client', 'nonce'),
    ).resolves.toMatchObject({ sub: 'auth0|player' });
  });
  test('rejects ID token as API credential', async () => {
    await expect(
      validateAuth0AccessToken(await token({ aud: 'test-client' })),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
  test('validates ID token audience and transaction nonce', async () => {
    const id = await token({ aud: 'test-client', nonce: 'transaction-nonce' });
    await expect(
      verifyAuth0Jwt(id, 'test-client', 'wrong'),
    ).rejects.toMatchObject({ statusCode: 401 });
    expect(
      (await verifyAuth0Jwt(id, 'test-client', 'transaction-nonce')).nonce,
    ).toBe('transaction-nonce');
  });
  test('rejects a different RSA signing key', async () => {
    const other = await generateKeyPair('RS256');
    await expect(
      validateAuth0AccessToken(await token({}, other.privateKey)),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
  test('rejects manipulated payload', async () => {
    const signed = await token();
    const [header, payload, signature] = signed.split('.');
    const changed = Buffer.from(
      JSON.stringify({
        ...JSON.parse(Buffer.from(payload, 'base64url').toString()),
        sub: 'auth0|attacker',
      }),
    ).toString('base64url');
    await expect(
      validateAuth0AccessToken(`${header}.${changed}.${signature}`),
    ).rejects.toMatchObject({ statusCode: 401 });
  });
  test('maps only validated external identity to existing internal numeric ID', async () => {
    identityFind.mockResolvedValue({ userId: 7 });
    userFind.mockResolvedValue({
      id: 7,
      role: 'regular',
      enabled: true,
      emailVerifiedAt: new Date(),
    });
    const result = await authenticateAuth0Token(await token());
    expect(result.userId).toBe(7);
    expect(result.expiresAt).toBeGreaterThan(Date.now());
    expect(identityFind).toHaveBeenCalledWith({
      where: {
        issuer: 'https://signature-test.auth0.com/',
        subject: 'auth0|player',
      },
    });
  });
  test('rejects disabled local users even when JWT is valid', async () => {
    identityFind.mockResolvedValue({ userId: 7 });
    userFind.mockResolvedValue({ id: 7, enabled: false });
    await expect(authenticateAuth0Token(await token())).rejects.toMatchObject({
      statusCode: 403,
    });
  });
  test('rejects missing internal identity and unverified account', async () => {
    identityFind.mockResolvedValue(null);
    await expect(authenticateAuth0Token(await token())).rejects.toMatchObject({
      statusCode: 403,
    });
    identityFind.mockResolvedValue({ userId: 7 });
    userFind.mockResolvedValue({ id: 7, enabled: true });
    await expect(authenticateAuth0Token(await token())).rejects.toMatchObject({
      code: 'EMAIL_VERIFICATION_REQUIRED',
    });
  });
});
