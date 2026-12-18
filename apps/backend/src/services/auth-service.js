import bcrypt from 'bcrypt';
import { sequelize } from '../db/index.js';
import AppError from '../errors/app-error.js';
import {
  createRefreshToken,
  findRefreshTokenByHash,
  revokeRefreshToken,
} from '../repositories/refresh-token-repository.js';
import {
  createUser,
  findEnabledUserById,
  findUserByEmail,
  findUserByEmailWithPassword,
  findUserByGoogleSubject,
  updateGoogleSubject,
  updateLastLoginAt,
} from '../repositories/user-repository.js';
import {
  createAccessToken,
  createRefreshTokenValue,
  getRefreshTokenExpiry,
  hashRefreshToken,
} from '../utils/auth-tokens.js';
import {
  createGoogleUsername,
  verifyGoogleCredential,
} from '../utils/google-identity.js';
import { getJwtConfig } from '../config/jwt.js';
import {
  AUTH_ERROR_CODES,
  AUTH_TOKEN_TYPES,
} from '../constants/auth-constants.js';

function toUserResponse(user) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    enabled: user.enabled,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function createGoogleLinkRequiredError() {
  return new AppError(
    'An account with this email already exists. Sign in with your password and link Google from your account settings.',
    409,
    'GOOGLE_ACCOUNT_LINK_REQUIRED',
  );
}

async function issueTokens(user, transaction) {
  const refreshToken = createRefreshTokenValue();

  await createRefreshToken(
    {
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: getRefreshTokenExpiry(),
    },
    { transaction },
  );

  return {
    accessToken: createAccessToken(user),
    refreshToken,
    tokenType: AUTH_TOKEN_TYPES.BEARER,
  };
}

async function createAuthenticatedResponse(user, transaction) {
  await updateLastLoginAt(user.id, { transaction });
  const tokens = await issueTokens(user, transaction);

  return {
    user: toUserResponse(user),
    ...tokens,
  };
}

export async function register({ username, email, password }) {
  const { bcryptSaltRounds } = getJwtConfig();
  const passwordHash = await bcrypt.hash(password, bcryptSaltRounds);

  return sequelize.transaction(async (transaction) => {
    const user = await createUser(
      {
        username,
        email,
        passwordHash,
      },
      { transaction },
    );
    const tokens = await issueTokens(user, transaction);

    return {
      user: toUserResponse(user),
      ...tokens,
    };
  });
}

export async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmailWithPassword(normalizedEmail);

  if (
    !user ||
    !user.enabled ||
    !user.passwordHash ||
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    throw new AppError(
      'Invalid email or password.',
      401,
      AUTH_ERROR_CODES.INVALID_CREDENTIALS,
    );
  }

  return sequelize.transaction(async (transaction) =>
    createAuthenticatedResponse(user, transaction),
  );
}

export async function loginWithGoogle(credential) {
  const googleIdentity = await verifyGoogleCredential(credential);

  return sequelize.transaction(async (transaction) => {
    let user = await findUserByGoogleSubject(googleIdentity.subject, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!user) {
      const existingUser = await findUserByEmail(googleIdentity.email, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      });

      if (existingUser) {
        throw createGoogleLinkRequiredError();
      }

      user = await createUser(
        {
          username: createGoogleUsername(googleIdentity.subject),
          email: googleIdentity.email,
          passwordHash: null,
          googleSubject: googleIdentity.subject,
        },
        { transaction },
      );
    }

    if (!user.enabled) {
      throw new AppError(
        'The authenticated user is unavailable.',
        401,
        AUTH_ERROR_CODES.USER_UNAVAILABLE,
      );
    }

    return createAuthenticatedResponse(user, transaction);
  });
}

export async function linkGoogleAccount(userId, credential) {
  const googleIdentity = await verifyGoogleCredential(credential);

  return sequelize.transaction(async (transaction) => {
    const [currentUser, linkedUser] = await Promise.all([
      findEnabledUserById(userId, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      }),
      findUserByGoogleSubject(googleIdentity.subject, {
        transaction,
        lock: transaction.LOCK.UPDATE,
      }),
    ]);

    if (!currentUser) {
      throw new AppError(
        'The authenticated user is unavailable.',
        401,
        AUTH_ERROR_CODES.USER_UNAVAILABLE,
      );
    }

    if (linkedUser && linkedUser.id !== currentUser.id) {
      throw new AppError(
        'This Google account is already linked to another user.',
        409,
        'GOOGLE_ACCOUNT_ALREADY_LINKED',
      );
    }

    if (!linkedUser) {
      await updateGoogleSubject(currentUser.id, googleIdentity.subject, {
        transaction,
      });
    }

    return toUserResponse(currentUser);
  });
}

export async function refresh(refreshToken) {
  const tokenHash = hashRefreshToken(refreshToken);

  return sequelize.transaction(async (transaction) => {
    const storedToken = await findRefreshTokenByHash(tokenHash, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (
      !storedToken ||
      storedToken.revokedAt ||
      storedToken.expiresAt <= new Date()
    ) {
      throw new AppError(
        'The refresh token is invalid or expired.',
        401,
        AUTH_ERROR_CODES.REFRESH_TOKEN_INVALID,
      );
    }

    const user = await findEnabledUserById(storedToken.userId, { transaction });

    if (!user) {
      throw new AppError(
        'The authenticated user is unavailable.',
        401,
        AUTH_ERROR_CODES.USER_UNAVAILABLE,
      );
    }

    await revokeRefreshToken(storedToken.id, { transaction });
    const tokens = await issueTokens(user, transaction);

    return {
      user: toUserResponse(user),
      ...tokens,
    };
  });
}

export async function logout(refreshToken) {
  const storedToken = await findRefreshTokenByHash(
    hashRefreshToken(refreshToken),
  );

  if (storedToken && !storedToken.revokedAt) {
    await revokeRefreshToken(storedToken.id);
  }
}

export async function getAuthenticatedUser(userId) {
  const user = await findEnabledUserById(userId);

  if (!user) {
    throw new AppError(
      'The authenticated user is unavailable.',
      401,
      AUTH_ERROR_CODES.USER_UNAVAILABLE,
    );
  }

  return toUserResponse(user);
}
