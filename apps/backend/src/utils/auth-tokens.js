import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { getJwtConfig } from '../config/jwt.js';

export function createRefreshTokenValue() {
  return randomBytes(64).toString('base64url');
}

export function hashRefreshToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export function createAccessToken(user) {
  const config = getJwtConfig();

  return jwt.sign({ role: user.role }, config.secret, {
    subject: String(user.id),
    expiresIn: config.accessTokenTtl,
    algorithm: config.algorithm,
  });
}

export function getRefreshTokenExpiry() {
  const { refreshTokenTtlDays } = getJwtConfig();
  const expiresAt = new Date();
  expiresAt.setUTCDate(expiresAt.getUTCDate() + refreshTokenTtlDays);
  return expiresAt;
}

export function getAccessTokenExpirationSeconds() {
  const { accessTokenTtl } = getJwtConfig();
  const match = /^(\d+)([smhd])$/.exec(accessTokenTtl);

  if (!match) {
    return undefined;
  }

  const unitInSeconds = {
    s: 1,
    m: 60,
    h: 3600,
    d: 86400,
  };

  return Number(match[1]) * unitInSeconds[match[2]];
}
