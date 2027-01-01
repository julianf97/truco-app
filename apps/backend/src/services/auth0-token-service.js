import { createRemoteJWKSet, jwtVerify } from 'jose';
import { getAuth0Config } from '../config/auth0.js';
import AppError from '../errors/app-error.js';
import Auth0Identity from '../models/auth0-identity.js';
import User from '../models/user.js';

let jwks;
let jwksIssuer;
function getKeys(config) {
  if (!jwks || jwksIssuer !== config.issuer) {
    jwks = createRemoteJWKSet(new URL('.well-known/jwks.json', config.issuer));
    jwksIssuer = config.issuer;
  }
  return jwks;
}
export async function verifyAuth0Jwt(token, audience, nonce) {
  const config = getAuth0Config();
  try {
    const { payload } = await jwtVerify(token, getKeys(config), {
      issuer: config.issuer,
      audience,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'exp', 'iat'],
    });
    if (
      typeof payload.sub !== 'string' ||
      payload.sub.length === 0 ||
      payload.sub.length > 255 ||
      (nonce !== undefined && payload.nonce !== nonce)
    )
      throw new Error('Invalid claims.');
    return payload;
  } catch {
    throw new AppError(
      'The access token is invalid or expired.',
      401,
      'INVALID_OR_EXPIRED_TOKEN',
    );
  }
}
export async function validateAuth0AccessToken(token) {
  const config = getAuth0Config();
  const payload = await verifyAuth0Jwt(token, config.audience);
  const lifetime = payload.exp - payload.iat;
  if (
    !Number.isFinite(lifetime) ||
    lifetime <= 0 ||
    lifetime > config.maxAccessTokenTtlSeconds
  ) {
    throw new AppError(
      'The authentication token lifetime must be reduced.',
      503,
      'AUTH0_TOKEN_LIFETIME_INVALID',
    );
  }
  return payload;
}
export async function authenticateAuth0Token(token) {
  const payload = await validateAuth0AccessToken(token);
  const identity = await Auth0Identity.findOne({
    where: { issuer: payload.iss, subject: payload.sub },
  });
  const user = identity && (await User.unscoped().findByPk(identity.userId));
  if (!user || !user.enabled)
    throw new AppError('The account is unavailable.', 403, 'USER_UNAVAILABLE');
  if (!user.emailVerifiedAt)
    throw new AppError(
      'Email verification is required.',
      403,
      'EMAIL_VERIFICATION_REQUIRED',
    );
  return {
    userId: user.id,
    role: user.role,
    subject: payload.sub,
    issuer: payload.iss,
    expiresAt: payload.exp * 1000,
  };
}
