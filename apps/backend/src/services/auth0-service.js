import bcrypt from 'bcrypt';
import { UniqueConstraintError } from 'sequelize';
import { sequelize } from '../db/index.js';
import { getAuth0Config } from '../config/auth0.js';
import AppError from '../errors/app-error.js';
import Auth0Session from '../models/auth0-session.js';
import Auth0Identity from '../models/auth0-identity.js';
import User from '../models/user.js';
import {
  randomToken,
  hashToken,
  codeChallenge,
  encryptSession,
  decryptSession,
  secretMatches,
} from '../utils/auth0-session.js';
import {
  validateAuth0AccessToken,
  verifyAuth0Jwt,
} from './auth0-token-service.js';

const DAY = 86400000;
const invalidSession = () =>
  new AppError('The session is invalid or expired.', 401, 'SESSION_EXPIRED');
const configurationRequired = () =>
  new AppError(
    'Email service is not configured.',
    503,
    'AUTH0_MANAGEMENT_CONFIGURATION_REQUIRED',
  );
export const cookieNames = {
  session: 'truco_auth0_session',
  transaction: 'truco_auth0_transaction',
  registration: 'truco_auth0_registration',
};

export function publicUser(user, profile) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    enabled: user.enabled,
    hasGoogleLogin: profile.sub.startsWith('google-oauth2|'),
    hasPassword: profile.sub.startsWith('auth0|'),
    emailVerified: Boolean(user.emailVerifiedAt),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
export function publicConfig() {
  const c = getAuth0Config();
  return {
    domain: c.domain,
    clientId: c.clientId,
    audience: c.audience,
    connection: c.connection,
    googleConnection: c.googleConnection,
    passwordMinLength: c.passwordMinLength,
    callbackUrl: c.callbackUrl,
  };
}
async function providerRequest(path, body, bearer) {
  const c = getAuth0Config();
  let response;
  try {
    response = await fetch(new URL(path, c.issuer), {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new AppError(
      'Authentication service is unavailable.',
      503,
      'AUTH0_UNAVAILABLE',
    );
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const providerCode = result.code ?? result.error;
    const code =
      response.status === 429
        ? 'TOO_MANY_REQUESTS'
        : providerCode === 'invalid_password'
          ? 'PASSWORD_REQUIREMENTS'
          : response.status >= 500
            ? 'AUTH0_UNAVAILABLE'
            : 'AUTH0_REQUEST_REJECTED';
    const rules = Array.isArray(result.description?.rules)
      ? result.description.rules
          .filter((rule) => rule.verified === false)
          .map((rule) => ({
            code: rule.code,
            format: Array.isArray(rule.format)
              ? rule.format.filter(Number.isFinite)
              : [],
          }))
      : [];
    throw new AppError(
      code === 'PASSWORD_REQUIREMENTS'
        ? 'The password does not meet security requirements.'
        : 'The authentication request could not be completed.',
      response.status === 429 ? 429 : response.status >= 500 ? 503 : 400,
      code,
      rules.length ? { rules } : undefined,
    );
  }
  return result;
}
async function createStoredSession(kind, data, lifetime) {
  const token = randomToken();
  await Auth0Session.create({
    tokenHash: hashToken(token),
    kind,
    encryptedData: encryptSession(data),
    expiresAt: new Date(Date.now() + lifetime),
    lastUsedAt: new Date(),
  });
  return token;
}
function checkStored(row, kind) {
  const c = getAuth0Config();
  if (
    !row ||
    row.kind !== kind ||
    row.revokedAt ||
    row.expiresAt <= new Date() ||
    row.lastUsedAt < new Date(Date.now() - c.idleDays * DAY)
  )
    throw invalidSession();
}
export function safeFrontendPath(value) {
  if (value === undefined) return '/';
  const allowed = new Set([
    '/',
    '/mesas',
    '/chat',
    '/torneos',
    '/ranking',
    '/amigos',
  ]);
  if (
    typeof value !== 'string' ||
    value.length > 256 ||
    value.includes('\\') ||
    value.startsWith('//') ||
    (!allowed.has(value) && !/^\/partida\/[1-9]\d{0,15}$/.test(value))
  ) {
    throw new AppError(
      'The return destination is invalid.',
      400,
      'VALIDATION_ERROR',
    );
  }
  const config = getAuth0Config();
  const destination = new URL(value, config.frontendUrl);
  if (
    destination.origin !== config.frontendUrl ||
    destination.pathname !== value ||
    destination.search ||
    destination.hash
  ) {
    throw new AppError(
      'The return destination is invalid.',
      400,
      'VALIDATION_ERROR',
    );
  }
  return destination.pathname;
}
export async function createTransaction(input, registrationToken) {
  if (!['login', 'google'].includes(input.intent))
    throw new AppError(
      'Invalid authentication intent.',
      400,
      'VALIDATION_ERROR',
    );
  const c = getAuth0Config();
  const returnTo = safeFrontendPath(input.returnTo);
  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken();
  let username = normalizeUsername(input.username, true);
  let registrationSubject;
  if (typeof registrationToken === 'string') {
    const registration = await Auth0Session.findOne({
      where: { tokenHash: hashToken(registrationToken) },
    });
    if (
      registration &&
      registration.kind === 'registration' &&
      !registration.revokedAt &&
      registration.expiresAt > new Date()
    ) {
      const pending = decryptSession(registration.encryptedData);
      username = pending.username;
      registrationSubject = pending.subject;
    }
  }
  const token = await createStoredSession(
    'transaction',
    {
      state,
      nonce,
      verifier,
      username,
      registrationSubject,
      intent: input.intent,
      returnTo,
    },
    600000,
  );
  return {
    token,
    data: {
      ...publicConfig(),
      state,
      nonce,
      codeChallenge: codeChallenge(verifier),
      codeChallengeMethod: 'S256',
      redirectUri: c.callbackUrl,
    },
  };
}
async function getProfile(accessToken, verifyCurrentEmail = false) {
  const claims = await validateAuth0AccessToken(accessToken);
  const profile = await providerRequest('userinfo', undefined, accessToken);
  if (profile.sub !== claims.sub || typeof profile.email !== 'string')
    throw invalidSession();
  if (verifyCurrentEmail) {
    const current = await providerRequest(
      `api/v2/users/${encodeURIComponent(profile.sub)}`,
      undefined,
      await managementToken(),
    );
    if (current.user_id !== profile.sub || typeof current.email !== 'string')
      throw invalidSession();
    return {
      sub: profile.sub,
      email: current.email.trim().toLowerCase(),
      email_verified: current.email_verified === true,
    };
  }
  return {
    sub: profile.sub,
    email: profile.email.trim().toLowerCase(),
    email_verified: profile.email_verified === true,
  };
}
function normalizeUsername(value, optional = false) {
  if ((value === undefined || value === '') && optional) return undefined;
  if (typeof value !== 'string' || !/^[a-zA-Z0-9_]{3,30}$/.test(value.trim())) {
    throw new AppError(
      'Enter a username with 3 to 30 letters, numbers or underscores.',
      400,
      'USERNAME_INVALID',
    );
  }
  return value.trim().toLowerCase();
}
async function resolveIdentity(profile, username, transaction) {
  const config = getAuth0Config();
  // Different browser sessions for one identity must converge on one local profile.
  await sequelize.query(
    'SELECT pg_advisory_xact_lock(hashtextextended(:identity, 0))',
    {
      replacements: { identity: JSON.stringify([config.issuer, profile.sub]) },
      transaction,
    },
  );
  const identity = await Auth0Identity.findOne({
    where: { issuer: config.issuer, subject: profile.sub },
    transaction,
  });
  if (identity) {
    const user = await User.unscoped().findByPk(identity.userId, {
      transaction,
    });
    if (!user?.enabled)
      throw new AppError(
        'The account is unavailable.',
        403,
        'USER_UNAVAILABLE',
      );
    if (profile.email_verified && !user.emailVerifiedAt)
      await user.update({ emailVerifiedAt: new Date() }, { transaction });
    return {
      status: profile.email_verified
        ? 'authenticated'
        : 'verification_required',
      user,
    };
  }
  if (!profile.email_verified) return { status: 'verification_required' };
  if (profile.sub.startsWith('google-oauth2|')) {
    const googleSubject = profile.sub.slice('google-oauth2|'.length);
    const googleUser = await User.unscoped().findOne({
      where: { googleSubject },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (googleUser) {
      if (!googleUser.enabled)
        throw new AppError(
          'The account is unavailable.',
          403,
          'USER_UNAVAILABLE',
        );
      await Auth0Identity.create(
        { issuer: config.issuer, subject: profile.sub, userId: googleUser.id },
        { transaction },
      );
      if (!googleUser.emailVerifiedAt)
        await googleUser.update(
          { emailVerifiedAt: new Date() },
          { transaction },
        );
      return { status: 'authenticated', user: googleUser };
    }
  }
  const existing = await User.unscoped().findOne({
    where: { email: profile.email },
    transaction,
  });
  if (existing) return { status: 'link_required' };
  if (!username) return { status: 'profile_required' };
  const taken = await User.findOne({ where: { username }, transaction });
  if (taken)
    throw new AppError(
      'That username is unavailable.',
      409,
      'USERNAME_UNAVAILABLE',
    );
  const user = await User.create(
    { username, email: profile.email, emailVerifiedAt: new Date() },
    { transaction },
  );
  await Auth0Identity.create(
    { issuer: config.issuer, subject: profile.sub, userId: user.id },
    { transaction },
  );
  return { status: 'authenticated', user };
}
export async function completeTransaction(token, query) {
  if (!token || typeof query.state !== 'string') throw invalidSession();
  const c = getAuth0Config();
  // Commit consumption before any external exchange. A provider or SQL failure
  // must never make this authorization transaction reusable.
  const pending = await sequelize.transaction(async (transaction) => {
    const row = await Auth0Session.findOne({
      where: { tokenHash: hashToken(token) },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    checkStored(row, 'transaction');
    const data = decryptSession(row.encryptedData);
    if (!secretMatches(data.state, query.state)) throw invalidSession();
    await row.update({ revokedAt: new Date() }, { transaction });
    return data;
  });
  if (query.error || typeof query.code !== 'string')
    return {
      outcome: 'cancelled',
      returnTo: safeFrontendPath(pending.returnTo),
    };
  const credentials = await providerRequest('oauth/token', {
    grant_type: 'authorization_code',
    client_id: c.clientId,
    client_secret: c.clientSecret,
    code: query.code,
    redirect_uri: c.callbackUrl,
    code_verifier: pending.verifier,
  });
  if (
    typeof credentials.id_token !== 'string' ||
    typeof credentials.access_token !== 'string'
  )
    throw invalidSession();
  const identity = await verifyAuth0Jwt(
    credentials.id_token,
    c.clientId,
    pending.nonce,
  );
  const profile = await getProfile(credentials.access_token);
  if (profile.sub !== identity.sub) throw invalidSession();
  const claims = await validateAuth0AccessToken(credentials.access_token);
  if (typeof credentials.refresh_token !== 'string')
    throw new AppError(
      'Offline session access must be enabled.',
      503,
      'AUTH0_OFFLINE_ACCESS_REQUIRED',
    );
  const sessionToken = await createStoredSession(
    'session',
    {
      accessToken: credentials.access_token,
      refreshToken: credentials.refresh_token,
      expiresAt: claims.exp * 1000,
      profile,
      username:
        pending.registrationSubject &&
        pending.registrationSubject !== profile.sub
          ? undefined
          : pending.username,
      csrfToken: randomToken(),
    },
    c.sessionDays * DAY,
  );
  return {
    outcome: 'success',
    token: sessionToken,
    returnTo: safeFrontendPath(pending.returnTo),
  };
}

async function lockedSession(token, operation) {
  if (typeof token !== 'string' || !token) throw invalidSession();
  let refreshAttempted = false;
  let result;
  try {
    result = await sequelize.transaction(async (transaction) => {
      const row = await Auth0Session.findOne({
        where: { tokenHash: hashToken(token) },
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      checkStored(row, 'session');
      const data = decryptSession(row.encryptedData);
      // Never persist this process-local flag in the encrypted payload.
      Object.defineProperty(data, 'markRefreshAttempted', {
        value: () => {
          refreshAttempted = true;
        },
      });
      try {
        const result = await operation(data, row, transaction);
        await row.update(
          { encryptedData: encryptSession(data), lastUsedAt: new Date() },
          { transaction },
        );
        return { result };
      } catch (error) {
        if (
          refreshAttempted ||
          [
            'AUTH0_REQUEST_REJECTED',
            'INVALID_OR_EXPIRED_TOKEN',
            'SESSION_EXPIRED',
          ].includes(error.code)
        ) {
          await row.update({ revokedAt: new Date() }, { transaction });
          return { error };
        }
        throw error;
      }
    });
  } catch (error) {
    // A SQL failure may abort the transaction after Auth0 consumed the rotating token.
    // Revoke in a fresh transaction; do not restore the previous credentials.
    if (refreshAttempted)
      await Auth0Session.update(
        { revokedAt: new Date() },
        { where: { tokenHash: hashToken(token) } },
      );
    throw error;
  }
  if (result.error) throw result.error;
  return result.result;
}

async function ensureAccess(data) {
  if (data.expiresAt > Date.now() + 60000) return;
  if (!data.refreshToken) throw invalidSession();
  const c = getAuth0Config();
  data.markRefreshAttempted?.();
  let credentials;
  try {
    credentials = await providerRequest('oauth/token', {
      grant_type: 'refresh_token',
      client_id: c.clientId,
      client_secret: c.clientSecret,
      refresh_token: data.refreshToken,
    });
  } catch {
    // An ambiguous timeout may have consumed a rotating token. Never reuse it.
    throw invalidSession();
  }
  if (typeof credentials.access_token !== 'string') throw invalidSession();
  if (
    typeof credentials.refresh_token !== 'string' ||
    !credentials.refresh_token ||
    credentials.refresh_token === data.refreshToken
  ) {
    throw new AppError(
      'Refresh Token Rotation must be enabled.',
      503,
      'AUTH0_REFRESH_ROTATION_REQUIRED',
    );
  }
  const claims = await validateAuth0AccessToken(credentials.access_token);
  if (claims.sub !== data.profile.sub) throw invalidSession();
  data.accessToken = credentials.access_token;
  data.refreshToken = credentials.refresh_token;
  data.expiresAt = claims.exp * 1000;
}
function assertCsrf(data, csrf) {
  if (!secretMatches(data.csrfToken, csrf))
    throw new AppError(
      'The request could not be verified.',
      403,
      'CSRF_INVALID',
    );
}
export async function refreshSession(token, csrf) {
  if (typeof csrf !== 'string')
    throw new AppError(
      'The request could not be verified.',
      403,
      'CSRF_INVALID',
    );
  return sessionState(token, csrf);
}
export async function verificationState(token) {
  return sessionState(token, undefined, true);
}
export async function sessionState(token, csrf, verifyCurrentEmail = false) {
  return lockedSession(token, async (data, _row, transaction) => {
    if (csrf !== undefined) assertCsrf(data, csrf);
    await ensureAccess(data);
    data.profile = await getProfile(
      data.accessToken,
      verifyCurrentEmail || !data.profile.email_verified,
    );
    let identity;
    try {
      identity = await resolveIdentity(
        data.profile,
        data.username,
        transaction,
      );
    } catch (error) {
      if (error instanceof UniqueConstraintError)
        throw new AppError(
          'The profile could not be created. Please retry.',
          409,
          'PROFILE_CONFLICT',
        );
      throw error;
    }
    return {
      status: identity.status,
      email: data.profile.email,
      csrfToken: data.csrfToken,
      ...(identity.status === 'authenticated'
        ? {
            user: publicUser(identity.user, data.profile),
            accessToken: data.accessToken,
            expiresAt: data.expiresAt,
          }
        : {}),
    };
  });
}
export async function saveProfile(token, csrf, username) {
  const normalized = normalizeUsername(username);
  await lockedSession(token, async (data) => {
    assertCsrf(data, csrf);
    data.username = normalized;
  });
  return sessionState(token);
}
export async function linkIdentity(token, csrf, password) {
  if (typeof password !== 'string' || password.length > 1024)
    throw new AppError(
      'Identity proof is required.',
      400,
      'IDENTITY_PROOF_REQUIRED',
    );
  await lockedSession(token, async (data, _row, transaction) => {
    assertCsrf(data, csrf);
    await ensureAccess(data);
    data.profile = await getProfile(data.accessToken);
    if (!data.profile.email_verified)
      throw new AppError(
        'Email verification is required.',
        403,
        'EMAIL_VERIFICATION_REQUIRED',
      );
    const existing = await User.unscoped().findOne({
      where: { email: data.profile.email },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (
      !existing?.enabled ||
      !existing.passwordHash ||
      !(await bcrypt.compare(password, existing.passwordHash))
    ) {
      throw new AppError(
        'The identity could not be linked.',
        403,
        'IDENTITY_PROOF_REQUIRED',
      );
    }
    const [linked] = await Auth0Identity.findOrCreate({
      where: { issuer: getAuth0Config().issuer, subject: data.profile.sub },
      defaults: { userId: existing.id },
      transaction,
    });
    if (linked.userId !== existing.id)
      throw new AppError(
        'The identity could not be linked.',
        409,
        'IDENTITY_CONFLICT',
      );
  });
  return sessionState(token);
}
let managementCache;
async function managementToken() {
  const c = getAuth0Config();
  const clientId = process.env.AUTH0_MANAGEMENT_CLIENT_ID;
  const clientSecret = process.env.AUTH0_MANAGEMENT_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw configurationRequired();
  if (
    managementCache?.expiresAt > Date.now() + 60000 &&
    managementCache.clientId === clientId
  )
    return managementCache.token;
  const result = await providerRequest('oauth/token', {
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
    audience: `${c.issuer}api/v2/`,
  });
  if (typeof result.access_token !== 'string') throw configurationRequired();
  managementCache = {
    clientId,
    token: result.access_token,
    expiresAt: Date.now() + Number(result.expires_in) * 1000,
  };
  return result.access_token;
}
export async function resendVerification(token, csrf) {
  return lockedSession(token, async (data) => {
    assertCsrf(data, csrf);
    if (data.lastVerificationSentAt > Date.now() - 60000)
      throw new AppError(
        'Please wait before trying again.',
        429,
        'TOO_MANY_REQUESTS',
      );
    await ensureAccess(data);
    data.profile = await getProfile(data.accessToken);
    if (data.profile.email_verified)
      return { sent: false, alreadyVerified: true };
    await providerRequest(
      'api/v2/jobs/verification-email',
      { user_id: data.profile.sub, client_id: getAuth0Config().clientId },
      await managementToken(),
    );
    data.lastVerificationSentAt = Date.now();
    return { sent: true };
  });
}
export async function registerAccount(input) {
  const c = getAuth0Config();
  const username = normalizeUsername(input.username);
  if (
    typeof input.email !== 'string' ||
    input.email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email) ||
    typeof input.password !== 'string' ||
    input.password.length < c.passwordMinLength ||
    Buffer.byteLength(input.password) > 72
  ) {
    throw new AppError(
      'Check your registration details.',
      400,
      'VALIDATION_ERROR',
    );
  }
  if (await User.findOne({ where: { username } }))
    throw new AppError(
      'That username is unavailable.',
      409,
      'USERNAME_UNAVAILABLE',
    );
  const registration = await providerRequest('dbconnections/signup', {
    client_id: c.clientId,
    connection: c.connection,
    email: input.email.trim().toLowerCase(),
    password: input.password,
    user_metadata: { username },
  });
  if (
    typeof registration._id !== 'string' ||
    !/^[A-Za-z0-9|_-]{1,255}$/.test(registration._id)
  )
    throw new AppError(
      'The registration response is invalid.',
      503,
      'AUTH0_UNAVAILABLE',
    );
  const csrfToken = randomToken();
  const email = input.email.trim().toLowerCase();
  const subject = registration._id.startsWith('auth0|')
    ? registration._id
    : `auth0|${registration._id}`;
  const token = await createStoredSession(
    'registration',
    { subject, email, username, csrfToken },
    3600000,
  );
  return {
    token,
    data: {
      status: 'verification_required',
      email,
      csrfToken,
      loginRequired: true,
    },
  };
}
export async function resetPassword(email) {
  if (
    typeof email !== 'string' ||
    email.length > 255 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    throw new AppError('Enter a valid email.', 400, 'VALIDATION_ERROR');
  const c = getAuth0Config();
  await providerRequest('dbconnections/change_password', {
    client_id: c.clientId,
    connection: c.connection,
    email: email.trim().toLowerCase(),
  });
  return {
    message:
      'If the account is eligible, password reset instructions will be sent.',
  };
}
export async function logoutSession(token, csrf) {
  await lockedSession(token, async (data, row, transaction) => {
    assertCsrf(data, csrf);
    if (data.refreshToken) {
      const c = getAuth0Config();
      try {
        await providerRequest('oauth/revoke', {
          client_id: c.clientId,
          client_secret: c.clientSecret,
          token: data.refreshToken,
        });
      } catch {
        /* Local revocation must succeed even when the provider is unavailable. */
      }
    }
    await row.update({ revokedAt: new Date() }, { transaction });
  });
  const c = getAuth0Config();
  const url = new URL('v2/logout', c.issuer);
  url.searchParams.set('client_id', c.clientId);
  url.searchParams.set('returnTo', c.frontendUrl);
  return { logoutUrl: url.href };
}

// Persistent fixed-window limits work across backend instances. Expired buckets may be removed by maintenance.
export async function rateLimit(scope, key, maximum, windowMs = 600000) {
  const bucket = Math.floor(Date.now() / windowMs);
  const tokenHash = hashToken(`rate:${scope}:${key}:${bucket}`);
  await sequelize.transaction(async (transaction) => {
    const [row] = await Auth0Session.findOrCreate({
      where: { tokenHash },
      defaults: {
        kind: 'rate',
        encryptedData: encryptSession({ count: 0 }),
        expiresAt: new Date((bucket + 1) * windowMs),
        lastUsedAt: new Date(),
      },
      transaction,
    });
    await row.reload({ transaction, lock: transaction.LOCK.UPDATE });
    const data = decryptSession(row.encryptedData);
    if (data.count >= maximum)
      throw new AppError(
        'Please wait before trying again.',
        429,
        'TOO_MANY_REQUESTS',
      );
    data.count += 1;
    await row.update({ encryptedData: encryptSession(data) }, { transaction });
  });
}

// A signup-bound cookie authorizes only this newly-created identity's verification job.
export async function registrationState(token, csrf, resend = false) {
  if (!token) throw invalidSession();
  return sequelize.transaction(async (transaction) => {
    const row = await Auth0Session.findOne({
      where: { tokenHash: hashToken(token) },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    checkStored(row, 'registration');
    const data = decryptSession(row.encryptedData);
    if (resend) {
      assertCsrf(data, csrf);
      if (data.lastVerificationSentAt > Date.now() - 60000)
        throw new AppError(
          'Please wait before trying again.',
          429,
          'TOO_MANY_REQUESTS',
        );
      await providerRequest(
        'api/v2/jobs/verification-email',
        { user_id: data.subject, client_id: getAuth0Config().clientId },
        await managementToken(),
      );
      data.lastVerificationSentAt = Date.now();
      await row.update(
        { encryptedData: encryptSession(data) },
        { transaction },
      );
      return { sent: true };
    }
    const profile = await providerRequest(
      `api/v2/users/${encodeURIComponent(data.subject)}`,
      undefined,
      await managementToken(),
    );
    if (
      profile.user_id !== data.subject ||
      profile.email?.toLowerCase() !== data.email
    )
      throw invalidSession();
    return {
      status:
        profile.email_verified === true
          ? 'login_required'
          : 'verification_required',
      email: data.email,
      csrfToken: data.csrfToken,
      loginRequired: true,
    };
  });
}

export async function logoutRegistration(token, csrf) {
  if (!token) throw invalidSession();
  await sequelize.transaction(async (transaction) => {
    const row = await Auth0Session.findOne({
      where: { tokenHash: hashToken(token) },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    checkStored(row, 'registration');
    assertCsrf(decryptSession(row.encryptedData), csrf);
    await row.update({ revokedAt: new Date() }, { transaction });
  });
  return { logoutUrl: getAuth0Config().frontendUrl };
}
