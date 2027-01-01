import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { getAuth0Config } from '../config/auth0.js';

export const randomToken = () => randomBytes(32).toString('base64url');
export const hashToken = (value) =>
  createHash('sha256').update(value).digest('hex');
export const codeChallenge = (value) =>
  createHash('sha256').update(value).digest('base64url');
export function secretMatches(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function encryptSession(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    'aes-256-gcm',
    getAuth0Config().encryptionKey,
    iv,
  );
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(value), 'utf8'),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}
export function decryptSession(value) {
  const bytes = Buffer.from(value, 'base64');
  const decipher = createDecipheriv(
    'aes-256-gcm',
    getAuth0Config().encryptionKey,
    bytes.subarray(0, 12),
  );
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(bytes.subarray(28)),
      decipher.final(),
    ]).toString('utf8'),
  );
}
