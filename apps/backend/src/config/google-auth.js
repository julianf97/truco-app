import AppError from '../errors/app-error.js';

export function getGoogleAuthConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (typeof clientId !== 'string' || !clientId.trim()) {
    throw new AppError(
      'GOOGLE_CLIENT_ID must be configured.',
      500,
      'GOOGLE_CLIENT_ID_REQUIRED',
    );
  }

  return {
    clientId: clientId.trim(),
  };
}
