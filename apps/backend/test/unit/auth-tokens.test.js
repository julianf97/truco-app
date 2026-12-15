import { createHash } from 'node:crypto';
import { describe, expect, test } from '@jest/globals';
import jwt from 'jsonwebtoken';
import {
  createAccessToken,
  createRefreshTokenValue,
  getAccessTokenExpirationSeconds,
  getRefreshTokenExpiry,
  hashRefreshToken,
} from '../../src/utils/auth-tokens.js';

describe('auth token utilities', () => {
  test('creates distinct opaque refresh tokens', () => {
    const firstToken = createRefreshTokenValue();
    const secondToken = createRefreshTokenValue();

    expect(firstToken).not.toBe(secondToken);
    expect(firstToken).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(firstToken.length).toBeGreaterThanOrEqual(80);
  });

  test('hashes refresh tokens with SHA-256', () => {
    const token = 'refresh-token-value';

    expect(hashRefreshToken(token)).toBe(
      createHash('sha256').update(token).digest('hex'),
    );
    expect(hashRefreshToken(token)).not.toBe(token);
  });

  test('creates a signed access token containing the user identity and role', () => {
    const token = createAccessToken({ id: 42, role: 'regular' });
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ['HS256'],
    });

    expect(payload.sub).toBe('42');
    expect(payload.role).toBe('regular');
  });

  test('calculates access-token seconds and refresh-token expiry from configuration', () => {
    const before = Date.now();
    const expiresAt = getRefreshTokenExpiry();
    const after = Date.now();

    expect(getAccessTokenExpirationSeconds()).toBe(900);
    expect(expiresAt.getTime()).toBeGreaterThan(before + 29 * 86400000);
    expect(expiresAt.getTime()).toBeLessThan(after + 31 * 86400000);
  });
});
