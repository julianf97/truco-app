import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

const CODE_LENGTH = 6;
const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;

function getSecret() {
  const secret =
    process.env.EMAIL_VERIFICATION_SECRET ?? process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error(
      'EMAIL_VERIFICATION_SECRET or JWT_SECRET must contain at least 32 characters.',
    );
  }

  return secret;
}

export function createVerificationCode() {
  return String(randomInt(10 ** (CODE_LENGTH - 1), 10 ** CODE_LENGTH));
}

export function hashVerificationCode(code) {
  return createHmac('sha256', getSecret()).update(code).digest('hex');
}

export function verificationCodeMatches(code, codeHash) {
  const expectedHash = Buffer.from(hashVerificationCode(code), 'hex');
  const receivedHash = Buffer.from(codeHash, 'hex');
  return (
    expectedHash.length === receivedHash.length &&
    timingSafeEqual(expectedHash, receivedHash)
  );
}

export function getVerificationCodeExpiry() {
  return new Date(Date.now() + CODE_TTL_MINUTES * 60 * 1000);
}

export { MAX_ATTEMPTS };
