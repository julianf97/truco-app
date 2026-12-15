import { describe, expect, jest, test } from '@jest/globals';
import jwt from 'jsonwebtoken';

const findEnabledUserById = jest.fn();

jest.unstable_mockModule('../../src/repositories/user-repository.js', () => ({
  findEnabledUserById,
}));

const { default: authenticate } =
  await import('../../src/middlewares/authenticate.js');

function authenticateRequest(authorization) {
  const request = {
    get: jest.fn(() => authorization),
  };
  const next = jest.fn();

  return authenticate(request, {}, next).then(() => ({ request, next }));
}

describe('authenticate middleware', () => {
  test('requires a bearer token', async () => {
    const { next } = await authenticateRequest();

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        code: 'TOKEN_REQUIRED',
      }),
    );
  });

  test('rejects a token with an invalid signature', async () => {
    const token = jwt.sign({ role: 'regular' }, 'another-secret', {
      subject: '4',
      algorithm: 'HS256',
    });
    const { next } = await authenticateRequest(`Bearer ${token}`);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        code: 'INVALID_OR_EXPIRED_TOKEN',
      }),
    );
  });

  test('rejects a valid token whose user is disabled or unavailable', async () => {
    const token = jwt.sign({ role: 'regular' }, process.env.JWT_SECRET, {
      subject: '4',
      algorithm: 'HS256',
    });
    findEnabledUserById.mockResolvedValue(null);

    const { next } = await authenticateRequest(`Bearer ${token}`);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 401,
        code: 'USER_UNAVAILABLE',
      }),
    );
  });

  test('adds authenticated user data and continues for a valid enabled user', async () => {
    const token = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, {
      subject: '4',
      algorithm: 'HS256',
    });
    findEnabledUserById.mockResolvedValue({ id: 4, role: 'admin' });

    const { request, next } = await authenticateRequest(`Bearer ${token}`);

    expect(findEnabledUserById).toHaveBeenCalledWith(4);
    expect(request.auth).toEqual({ userId: 4, role: 'admin' });
    expect(next).toHaveBeenCalledWith();
  });
});
