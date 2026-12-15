import { User } from '../models/index.js';

export async function createUser(values, options) {
  return User.create(values, options);
}

export async function findUserByEmailWithPassword(email, options) {
  return User.unscoped().findOne({
    where: { email },
    ...options,
  });
}

export async function findEnabledUserById(id, options) {
  return User.findOne({
    where: {
      id,
      enabled: true,
    },
    ...options,
  });
}

export async function updateLastLoginAt(id, options) {
  return User.update(
    { lastLoginAt: new Date() },
    {
      where: { id },
      ...options,
    },
  );
}
