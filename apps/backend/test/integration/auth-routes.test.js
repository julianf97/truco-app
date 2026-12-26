import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import AppError from '../../src/errors/app-error.js';

const authService = {
  getAuthenticatedUser: jest.fn(),
  setPassword: jest.fn(),
  login: jest.fn(),
  loginWithGoogle: jest.fn(),
  logout: jest.fn(),
  refresh: jest.fn(),
  register: jest.fn(),
  registerWithGoogle: jest.fn(),
  resendEmailVerificationCode: jest.fn(),
  verifyEmail: jest.fn(),
};

jest.unstable_mockModule(
  '../../src/services/auth-service.js',
  () => authService,
);

const { app } = await import('../../src/app.js');

const session = {
  user: {
    id: 1,
    username: 'julian_97',
    email: 'julian@example.com',
    role: 'regular',
    enabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  tokenType: 'Bearer',
};

beforeEach(() => {
  jest.clearAllMocks();
  authService.register.mockResolvedValue(session);
  authService.login.mockResolvedValue(session);
  authService.loginWithGoogle.mockResolvedValue(session);
  authService.registerWithGoogle.mockResolvedValue(session);
  authService.verifyEmail.mockResolvedValue(session);
  authService.resendEmailVerificationCode.mockResolvedValue(undefined);
  authService.setPassword.mockResolvedValue(session.user);
  authService.refresh.mockResolvedValue(session);
  authService.logout.mockResolvedValue(undefined);
});

describe('authentication HTTP API', () => {
  test('registers a valid user', async () => {
    const response = await request(app)
      .post('/auth/register')
      .send({
        username: 'julian_97',
        email: 'julian@example.com',
        password: 'secure-password-123',
      })
      .expect(201);

    expect(authService.register).toHaveBeenCalledWith({
      username: 'julian_97',
      email: 'julian@example.com',
      password: 'secure-password-123',
    });
    expect(response.body).toEqual(session);
  });

  test.each([
    [
      'missing username',
      { email: 'julian@example.com', password: 'secure-password-123' },
    ],
    [
      'short password',
      { username: 'julian_97', email: 'julian@example.com', password: 'short' },
    ],
    [
      'unknown field',
      {
        username: 'julian_97',
        email: 'julian@example.com',
        password: 'secure-password-123',
        role: 'admin',
      },
    ],
  ])('rejects registration with %s', async (_case, body) => {
    const response = await request(app)
      .post('/auth/register')
      .send(body)
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(authService.register).not.toHaveBeenCalled();
  });

  test('returns credential errors from login without exposing implementation details', async () => {
    authService.login.mockRejectedValue(
      new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'),
    );

    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'julian@example.com', password: 'secure-password-123' })
      .expect(401);

    expect(response.body).toEqual({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password.',
      },
    });
  });

  test('rejects login requests with missing credentials', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'julian@example.com' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(authService.login).not.toHaveBeenCalled();
  });

  test('signs in with an existing Google-linked account', async () => {
    const response = await request(app)
      .post('/auth/google/login')
      .send({ credential: 'google-id-token' })
      .expect(200);

    expect(authService.loginWithGoogle).toHaveBeenCalledWith('google-id-token');
    expect(response.body).toEqual(session);
  });

  test('registers a new account with Google and the chosen username', async () => {
    const response = await request(app)
      .post('/auth/google/register')
      .send({ credential: 'google-id-token', username: 'julian_97' })
      .expect(201);

    expect(authService.registerWithGoogle).toHaveBeenCalledWith({
      credential: 'google-id-token',
      username: 'julian_97',
    });
    expect(response.body).toEqual(session);
  });

  test('rejects Google registration without a username', async () => {
    const response = await request(app)
      .post('/auth/google/register')
      .send({ credential: 'google-id-token' })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(authService.registerWithGoogle).not.toHaveBeenCalled();
  });

  test('returns username collisions from Google registration', async () => {
    authService.registerWithGoogle.mockRejectedValue(
      new AppError(
        'A resource with those values already exists.',
        409,
        'RESOURCE_CONFLICT',
      ),
    );

    const response = await request(app)
      .post('/auth/google/register')
      .send({ credential: 'google-id-token', username: 'julian_97' })
      .expect(409);

    expect(response.body.error.code).toBe('RESOURCE_CONFLICT');
  });

  test('rejects a Google login request without a credential', async () => {
    const response = await request(app)
      .post('/auth/google/login')
      .send({})
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(authService.loginWithGoogle).not.toHaveBeenCalled();
  });

  test('refreshes a session with a valid refresh token body', async () => {
    const response = await request(app)
      .post('/auth/refresh')
      .send({ refreshToken: 'refresh-token' })
      .expect(200);

    expect(authService.refresh).toHaveBeenCalledWith('refresh-token');
    expect(response.body).toEqual(session);
  });

  test.each([
    ['/auth/refresh', 'refresh'],
    ['/auth/logout', 'logout'],
  ])('rejects %s when refreshToken is missing', async (path, method) => {
    const response = await request(app).post(path).send({}).expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(authService[method]).not.toHaveBeenCalled();
  });

  test('returns a no-content response when logout succeeds', async () => {
    await request(app)
      .post('/auth/logout')
      .send({ refreshToken: 'refresh-token' })
      .expect(204);

    expect(authService.logout).toHaveBeenCalledWith('refresh-token');
  });

  test.each([
    [undefined, 'TOKEN_REQUIRED'],
    ['Basic abc', 'TOKEN_REQUIRED'],
    ['Bearer malformed-token', 'INVALID_OR_EXPIRED_TOKEN'],
  ])(
    'rejects /auth/me when authorization is invalid',
    async (authorization, errorCode) => {
      const requestBuilder = request(app).get('/auth/me');

      if (authorization) {
        requestBuilder.set('Authorization', authorization);
      }

      const response = await requestBuilder.expect(401);

      expect(response.body.error.code).toBe(errorCode);
      expect(authService.getAuthenticatedUser).not.toHaveBeenCalled();
    },
  );
});

test('returns refresh-token errors from the service', async () => {
  authService.refresh.mockRejectedValue(
    new AppError(
      'The refresh token is invalid or expired.',
      401,
      'REFRESH_TOKEN_INVALID',
    ),
  );

  const response = await request(app)
    .post('/auth/refresh')
    .send({ refreshToken: 'old-token' })
    .expect(401);

  expect(response.body.error.code).toBe('REFRESH_TOKEN_INVALID');
});

test('rejects malformed JSON before reaching the controller', async () => {
  const response = await request(app)
    .post('/auth/login')
    .set('Content-Type', 'application/json')
    .send('{')
    .expect(400);

  expect(response.body.error.code).toBe('MALFORMED_JSON');
  expect(authService.login).not.toHaveBeenCalled();
});
