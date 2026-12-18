import { createHash } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { getGoogleAuthConfig } from '../config/google-auth.js';
import AppError from '../errors/app-error.js';

const GOOGLE_USERNAME_PREFIX = 'google_';

export async function verifyGoogleCredential(credential) {
  const { clientId } = getGoogleAuthConfig();
  const client = new OAuth2Client(clientId);

  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: clientId,
    });
    const payload = ticket.getPayload();

    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.email !== 'string' ||
      !payload.email ||
      payload.email_verified !== true
    ) {
      throw new AppError(
        'The Google identity does not contain a verified email address.',
        401,
        'GOOGLE_EMAIL_UNVERIFIED',
      );
    }

    return {
      subject: payload.sub,
      email: payload.email.trim().toLowerCase(),
    };
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    throw new AppError(
      'The Google credential is invalid or expired.',
      401,
      'GOOGLE_CREDENTIAL_INVALID',
    );
  }
}

export function createGoogleUsername(subject) {
  const subjectHash = createHash('sha256').update(subject).digest('hex');

  return `${GOOGLE_USERNAME_PREFIX}${subjectHash.slice(0, 24)}`;
}
