import AppError from '../errors/app-error.js';

function positiveNumber(name, fallback, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > max) {
    throw new Error(`${name} is invalid.`);
  }
  return value;
}

export function getAuthProvider() {
  const provider = process.env.AUTH_PROVIDER ?? 'legacy';
  if (!['legacy', 'auth0'].includes(provider))
    throw new Error('AUTH_PROVIDER is invalid.');
  return provider;
}

export function getAuth0Config() {
  const domain = process.env.AUTH0_DOMAIN ?? '';
  const issuer = process.env.AUTH0_ISSUER_BASE_URL ?? `https://${domain}/`;
  const audience = process.env.AUTH0_AUDIENCE ?? '';
  const clientId = process.env.AUTH0_CLIENT_ID ?? '';
  const clientSecret = process.env.AUTH0_CLIENT_SECRET ?? '';
  const encryptionKey = Buffer.from(
    process.env.AUTH0_SESSION_ENCRYPTION_KEY ?? '',
    'base64',
  );
  const frontendUrl = process.env.AUTH0_FRONTEND_URL ?? 'http://localhost:5173';
  const callbackUrl =
    process.env.AUTH0_CALLBACK_URL ?? 'http://localhost:3000/auth0/callback';
  if (
    !domain ||
    !audience ||
    !clientId ||
    !clientSecret ||
    encryptionKey.length !== 32 ||
    !/^[A-Za-z0-9.-]+$/.test(domain) ||
    issuer !== `https://${domain}/`
  ) {
    throw new AppError(
      'Authentication is not configured.',
      503,
      'AUTH0_CONFIGURATION_REQUIRED',
    );
  }
  const secure =
    process.env.NODE_ENV === 'production' ||
    process.env.AUTH0_COOKIE_SECURE === 'true';
  if (
    secure &&
    (!frontendUrl.startsWith('https://') || !callbackUrl.startsWith('https://'))
  ) {
    throw new Error('Secure Auth0 sessions require HTTPS URLs.');
  }
  return {
    domain,
    issuer,
    audience,
    clientId,
    clientSecret,
    encryptionKey,
    frontendUrl: new URL(frontendUrl).origin,
    callbackUrl: new URL(callbackUrl).href,
    secure,
    connection:
      process.env.AUTH0_DATABASE_CONNECTION ??
      'Username-Password-Authentication',
    googleConnection: process.env.AUTH0_GOOGLE_CONNECTION ?? 'google-oauth2',
    passwordMinLength: positiveNumber('AUTH0_PASSWORD_MIN_LENGTH', 15, 72),
    maxAccessTokenTtlSeconds: positiveNumber(
      'AUTH0_MAX_ACCESS_TOKEN_TTL_SECONDS',
      3600,
      3600,
    ),
    sessionDays: positiveNumber('AUTH0_SESSION_DAYS', 30, 30),
    idleDays: positiveNumber('AUTH0_SESSION_IDLE_DAYS', 30, 30),
  };
}
