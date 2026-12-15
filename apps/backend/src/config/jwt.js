import AppError from '../errors/app-error.js';

function getPositiveInteger(value, name, fallback) {
  const parsedValue = Number(value ?? fallback);

  if (!Number.isInteger(parsedValue) || parsedValue < 1) {
    throw new AppError(
      `${name} must be a positive integer.`,
      500,
      'INVALID_AUTH_CONFIG',
    );
  }

  return parsedValue;
}

export function getJwtConfig() {
  const secret = process.env.JWT_SECRET;

  if (typeof secret !== 'string' || secret.length < 32) {
    throw new AppError(
      'JWT_SECRET must contain at least 32 characters.',
      500,
      'JWT_SECRET_REQUIRED',
    );
  }

  return {
    secret,
    algorithm: 'HS256',
    accessTokenTtl: process.env.JWT_ACCESS_TOKEN_TTL ?? '15m',
    refreshTokenTtlDays: getPositiveInteger(
      process.env.REFRESH_TOKEN_TTL_DAYS,
      'REFRESH_TOKEN_TTL_DAYS',
      30,
    ),
    bcryptSaltRounds: getPositiveInteger(
      process.env.BCRYPT_SALT_ROUNDS,
      'BCRYPT_SALT_ROUNDS',
      12,
    ),
  };
}
