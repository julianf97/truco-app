import jwt from 'jsonwebtoken';
import { getJwtConfig } from '../config/jwt.js';
import { AUTH_ERROR_CODES } from '../constants/auth-constants.js';
import AppError from '../errors/app-error.js';
import { findEnabledUserById } from '../repositories/user-repository.js';
import { getAuthProvider } from '../config/auth0.js';

export default async function authenticate(request, _response, next) {
  const authorization = request.get('Authorization');
  const match = /^Bearer\s+(.+)$/i.exec(authorization ?? '');

  if (!match) {
    return next(
      new AppError(
        'A bearer token is required.',
        401,
        AUTH_ERROR_CODES.TOKEN_REQUIRED,
      ),
    );
  }

  try {
    if (getAuthProvider() === 'auth0') {
      const { authenticateAuth0Token } = await import('../services/auth0-token-service.js');
      request.auth = await authenticateAuth0Token(match[1]);
      return next();
    }
  } catch (error) {
    return next(error);
  }

  let payload;

  try {
    const config = getJwtConfig();
    payload = jwt.verify(match[1], config.secret, {
      algorithms: [config.algorithm],
    });
  } catch {
    return next(
      new AppError(
        'The access token is invalid or expired.',
        401,
        AUTH_ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      ),
    );
  }

  if (
    typeof payload !== 'object' ||
    payload === null ||
    typeof payload.sub !== 'string' ||
    !/^[1-9]\d*$/.test(payload.sub)
  ) {
    return next(
      new AppError(
        'The access token is invalid.',
        401,
        AUTH_ERROR_CODES.INVALID_OR_EXPIRED_TOKEN,
      ),
    );
  }

  try {
    const user = await findEnabledUserById(Number(payload.sub));

    if (!user) {
      return next(
        new AppError(
          'The authenticated user is unavailable.',
          401,
          AUTH_ERROR_CODES.USER_UNAVAILABLE,
        ),
      );
    }

    request.auth = {
      userId: user.id,
      role: user.role,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}
