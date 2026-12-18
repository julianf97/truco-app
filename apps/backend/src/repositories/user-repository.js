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

export async function findUserByEmail(email, options) {
  return User.unscoped().findOne({
    where: { email },
    ...options,
  });
}

export async function findUserByGoogleSubject(googleSubject, options) {
  return User.unscoped().findOne({
    where: { googleSubject },
    ...options,
  });
}

export async function findEnabledUserById(id, options) {
  return User.unscoped().findOne({
    where: {
      id,
      enabled: true,
    },
    ...options,
  });
}

export async function updateGoogleSubject(id, googleSubject, options) {
  return User.update(
    { googleSubject },
    {
      where: { id },
      ...options,
    },
  );
}

export async function updatePasswordHash(id, passwordHash, options) {
  return User.update(
    { passwordHash },
    {
      where: { id },
      ...options,
    },
  );
}

export async function verifyUserEmail(id, options) {
  return User.update(
    { emailVerifiedAt: new Date() },
    {
      where: { id },
      ...options,
    },
  );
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
