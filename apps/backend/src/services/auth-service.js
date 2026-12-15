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
  findUserByEmailWithPassword,
  updateLastLoginAt,
} from '../repositories/user-repository.js';
import {
  createAccessToken,
  createRefreshTokenValue,
  getRefreshTokenExpiry,
  hashRefreshToken,
} from '../utils/auth-tokens.js';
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
    !(await bcrypt.compare(password, user.passwordHash))
  ) {
    throw new AppError(
      'Invalid email or password.',
      401,
      AUTH_ERROR_CODES.INVALID_CREDENTIALS,
    );
  }

  return sequelize.transaction(async (transaction) => {
    await updateLastLoginAt(user.id, { transaction });
    const tokens = await issueTokens(user, transaction);

    return {
      user: toUserResponse(user),
      ...tokens,
    };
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
