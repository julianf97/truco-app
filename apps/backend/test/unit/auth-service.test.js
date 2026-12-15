import { beforeEach, describe, expect, jest, test } from '@jest/globals';

const transaction = { LOCK: { UPDATE: 'UPDATE' } };
const sequelize = {
  transaction: jest.fn(async (callback) => callback(transaction)),
};
const bcrypt = {
  compare: jest.fn(),
  hash: jest.fn(),
};
const refreshTokenRepository = {
  createRefreshToken: jest.fn(),
  findRefreshTokenByHash: jest.fn(),
  revokeRefreshToken: jest.fn(),
};
const userRepository = {
  createUser: jest.fn(),
  findEnabledUserById: jest.fn(),
  findUserByEmailWithPassword: jest.fn(),
  updateLastLoginAt: jest.fn(),
};
const authTokens = {
  createAccessToken: jest.fn(() => 'access-token'),
  createRefreshTokenValue: jest.fn(() => 'refresh-token'),
  getRefreshTokenExpiry: jest.fn(() => new Date('2030-01-01T00:00:00.000Z')),
  hashRefreshToken: jest.fn((value) => `hash:${value}`),
};

jest.unstable_mockModule('bcrypt', () => ({ default: bcrypt }));
jest.unstable_mockModule('../../src/db/index.js', () => ({ sequelize }));
jest.unstable_mockModule(
  '../../src/repositories/refresh-token-repository.js',
  () => refreshTokenRepository,
);
jest.unstable_mockModule(
  '../../src/repositories/user-repository.js',
  () => userRepository,
);
jest.unstable_mockModule('../../src/utils/auth-tokens.js', () => authTokens);

const authService = await import('../../src/services/auth-service.js');

const user = {
  id: 7,
  username: 'julian_97',
  email: 'julian@example.com',
  role: 'regular',
  enabled: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  passwordHash: 'stored-password-hash',
};

beforeEach(() => {
  jest.clearAllMocks();
  bcrypt.hash.mockResolvedValue('new-password-hash');
  bcrypt.compare.mockResolvedValue(true);
  userRepository.createUser.mockResolvedValue(user);
  userRepository.findEnabledUserById.mockResolvedValue(user);
  refreshTokenRepository.createRefreshToken.mockResolvedValue({ id: 1 });
  refreshTokenRepository.revokeRefreshToken.mockResolvedValue([1]);
});

describe('auth service', () => {
  test('registers a user, hashes the password, and creates a hashed refresh token', async () => {
    const result = await authService.register({
      username: 'julian_97',
      email: 'julian@example.com',
      password: 'secure-password-123',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('secure-password-123', 12);
    expect(userRepository.createUser).toHaveBeenCalledWith(
      {
        username: 'julian_97',
        email: 'julian@example.com',
        passwordHash: 'new-password-hash',
      },
      { transaction },
    );
    expect(refreshTokenRepository.createRefreshToken).toHaveBeenCalledWith(
      {
        userId: 7,
        tokenHash: 'hash:refresh-token',
        expiresAt: new Date('2030-01-01T00:00:00.000Z'),
      },
      { transaction },
    );
    expect(result).toMatchObject({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      tokenType: 'Bearer',
      user: {
        id: 7,
        email: 'julian@example.com',
      },
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  test.each([
    ['unknown email', null, true],
    ['disabled user', { ...user, enabled: false }, true],
    ['wrong password', user, false],
  ])(
    'rejects login for %s without issuing tokens',
    async (_case, storedUser, passwordMatches) => {
      userRepository.findUserByEmailWithPassword.mockResolvedValue(storedUser);
      bcrypt.compare.mockResolvedValue(passwordMatches);

      await expect(
        authService.login({
          email: 'JULIAN@EXAMPLE.COM',
          password: 'secure-password-123',
        }),
      ).rejects.toMatchObject({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
      });

      expect(authTokens.createAccessToken).not.toHaveBeenCalled();
      expect(refreshTokenRepository.createRefreshToken).not.toHaveBeenCalled();
    },
  );

  test('logs in an enabled user with normalized email and records the login time', async () => {
    userRepository.findUserByEmailWithPassword.mockResolvedValue(user);

    const result = await authService.login({
      email: ' JULIAN@EXAMPLE.COM ',
      password: 'secure-password-123',
    });

    expect(userRepository.findUserByEmailWithPassword).toHaveBeenCalledWith(
      'julian@example.com',
    );
    expect(userRepository.updateLastLoginAt).toHaveBeenCalledWith(7, {
      transaction,
    });
    expect(result.accessToken).toBe('access-token');
  });

  test.each([
    ['does not exist', null],
    [
      'is revoked',
      {
        id: 3,
        revokedAt: new Date(),
        expiresAt: new Date('2030-01-01T00:00:00.000Z'),
      },
    ],
    [
      'is expired',
      {
        id: 3,
        revokedAt: null,
        expiresAt: new Date('2020-01-01T00:00:00.000Z'),
      },
    ],
  ])('rejects a refresh token that %s', async (_case, storedToken) => {
    refreshTokenRepository.findRefreshTokenByHash.mockResolvedValue(
      storedToken,
    );

    await expect(
      authService.refresh('old-refresh-token'),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'REFRESH_TOKEN_INVALID',
    });
    expect(refreshTokenRepository.revokeRefreshToken).not.toHaveBeenCalled();
  });

  test('rejects refresh when the token owner is unavailable', async () => {
    refreshTokenRepository.findRefreshTokenByHash.mockResolvedValue({
      id: 3,
      userId: 7,
      revokedAt: null,
      expiresAt: new Date('2030-01-01T00:00:00.000Z'),
    });
    userRepository.findEnabledUserById.mockResolvedValue(null);

    await expect(
      authService.refresh('old-refresh-token'),
    ).rejects.toMatchObject({
      statusCode: 401,
      code: 'USER_UNAVAILABLE',
    });
  });

  test('rotates a valid refresh token before issuing a replacement', async () => {
    refreshTokenRepository.findRefreshTokenByHash.mockResolvedValue({
      id: 3,
      userId: 7,
      revokedAt: null,
      expiresAt: new Date('2030-01-01T00:00:00.000Z'),
    });

    const result = await authService.refresh('old-refresh-token');

    expect(authTokens.hashRefreshToken).toHaveBeenCalledWith(
      'old-refresh-token',
    );
    expect(refreshTokenRepository.revokeRefreshToken).toHaveBeenCalledWith(3, {
      transaction,
    });
    expect(refreshTokenRepository.createRefreshToken).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 7, tokenHash: 'hash:refresh-token' }),
      { transaction },
    );
    expect(result.refreshToken).toBe('refresh-token');
  });

  test('revokes an existing refresh token on logout and accepts unknown tokens', async () => {
    refreshTokenRepository.findRefreshTokenByHash.mockResolvedValueOnce({
      id: 3,
      revokedAt: null,
    });

    await authService.logout('refresh-token');
    expect(refreshTokenRepository.revokeRefreshToken).toHaveBeenCalledWith(3);

    refreshTokenRepository.findRefreshTokenByHash.mockResolvedValueOnce(null);
    await expect(authService.logout('unknown-token')).resolves.toBeUndefined();
  });

  test('returns only a public user projection and rejects unavailable users', async () => {
    await expect(authService.getAuthenticatedUser(7)).resolves.toEqual({
      id: 7,
      username: 'julian_97',
      email: 'julian@example.com',
      role: 'regular',
      enabled: true,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });

    userRepository.findEnabledUserById.mockResolvedValue(null);
    await expect(authService.getAuthenticatedUser(7)).rejects.toMatchObject({
      statusCode: 401,
      code: 'USER_UNAVAILABLE',
    });
  });
});
