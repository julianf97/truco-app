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
  updatePasswordHash,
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
    hasGoogleLogin: Boolean(user.googleSubject),
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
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
        await updateGoogleSubject(existingUser.id, googleIdentity.subject, {
          transaction,
        });
        existingUser.googleSubject = googleIdentity.subject;
        user = existingUser;
      } else {
        throw new AppError(
          'No account is registered with this Google identity.',
          401,
          AUTH_ERROR_CODES.GOOGLE_ACCOUNT_NOT_FOUND,
        );
      }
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

export async function registerWithGoogle(credential) {
  const googleIdentity = await verifyGoogleCredential(credential);

  return sequelize.transaction(async (transaction) => {
    const googleUser = await findUserByGoogleSubject(googleIdentity.subject, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (googleUser) {
      throw new AppError(
        'An account is already registered with this Google identity.',
        409,
        AUTH_ERROR_CODES.GOOGLE_ACCOUNT_ALREADY_REGISTERED,
      );
    }

    const emailUser = await findUserByEmail(googleIdentity.email, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (emailUser) {
      throw new AppError(
        'An account is already registered with this email.',
        409,
        AUTH_ERROR_CODES.EMAIL_ALREADY_REGISTERED,
      );
    }

    const user = await createUser(
      {
        username: createGoogleUsername(googleIdentity.subject),
        email: googleIdentity.email,
        passwordHash: null,
        googleSubject: googleIdentity.subject,
      },
      { transaction },
    );

    return createAuthenticatedResponse(user, transaction);
  });
}

export async function setPassword(userId, password) {
  const { bcryptSaltRounds } = getJwtConfig();
  const passwordHash = await bcrypt.hash(password, bcryptSaltRounds);

  return sequelize.transaction(async (transaction) => {
    const user = await findEnabledUserById(userId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });

    if (!user) {
      throw new AppError(
        'The authenticated user is unavailable.',
        401,
        AUTH_ERROR_CODES.USER_UNAVAILABLE,
      );
    }

    if (user.passwordHash || !user.googleSubject) {
      throw new AppError(
        'A password is already configured for this account.',
        409,
        'PASSWORD_ALREADY_CONFIGURED',
      );
    }

    await updatePasswordHash(user.id, passwordHash, { transaction });
    user.passwordHash = passwordHash;

    return toUserResponse(user);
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
