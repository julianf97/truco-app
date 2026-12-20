import { EmailVerificationCode } from '../models/index.js';

export function createEmailVerificationCode(values, options) {
  return EmailVerificationCode.create(values, options);
}

export function findEmailVerificationCodeByUserId(userId, options) {
  return EmailVerificationCode.findOne({ where: { userId }, ...options });
}

export function deleteEmailVerificationCodeByUserId(userId, options) {
  return EmailVerificationCode.destroy({ where: { userId }, ...options });
}

export function updateEmailVerificationAttempts(id, attempts, options) {
  return EmailVerificationCode.update(
    { attempts },
    { where: { id }, ...options },
  );
}
