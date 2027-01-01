import { afterAll, expect, jest, test } from '@jest/globals';
const authenticateAuth0Token = jest.fn();
jest.unstable_mockModule('../../src/services/auth0-token-service.js', () => ({ authenticateAuth0Token }));
const { default: authenticate } = await import('../../src/middlewares/authenticate.js');
const previous = process.env.AUTH_PROVIDER;
afterAll(() => { if (previous === undefined) delete process.env.AUTH_PROVIDER; else process.env.AUTH_PROVIDER = previous; });
test('preserves numeric internal authentication contract under Auth0', async () => {
  process.env.AUTH_PROVIDER = 'auth0';
  authenticateAuth0Token.mockResolvedValue({ userId: 9, role: 'regular', subject: 'auth0|external' });
  const request = { get: () => 'Bearer external-token' };
  const next = jest.fn();
  await authenticate(request, {}, next);
  expect(request.auth.userId).toBe(9);
  expect(next).toHaveBeenCalledWith();
});
test('does not attempt another provider after Auth0 rejects a token', async () => {
  process.env.AUTH_PROVIDER = 'auth0';
  const error = new Error('Rejected');
  authenticateAuth0Token.mockRejectedValue(error);
  const next = jest.fn();
  await authenticate({ get: () => 'Bearer invalid' }, {}, next);
  expect(next).toHaveBeenCalledWith(error);
});
