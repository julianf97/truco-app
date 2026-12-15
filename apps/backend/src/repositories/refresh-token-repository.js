import { RefreshToken } from '../models/index.js';

export async function createRefreshToken(values, options) {
  return RefreshToken.create(values, options);
}

export async function findRefreshTokenByHash(tokenHash, options) {
  return RefreshToken.unscoped().findOne({
    where: { tokenHash },
    ...options,
  });
}

export async function revokeRefreshToken(id, options) {
  return RefreshToken.update(
    { revokedAt: new Date() },
    {
      where: {
        id,
        revokedAt: null,
      },
      ...options,
    },
  );
}
