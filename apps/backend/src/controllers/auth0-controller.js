import { parse, serialize } from 'cookie';
import { getAuth0Config, getAuthProvider } from '../config/auth0.js';
import AppError from '../errors/app-error.js';
import * as auth0Service from '../services/auth0-service.js';

export function auth0Only(_request, _response, next) {
  return getAuthProvider() === 'auth0'
    ? next()
    : next(
        new AppError(
          'Authentication provider is unavailable.',
          404,
          'NOT_FOUND',
        ),
      );
}
export function trustedRead(request, _response, next) {
  if (request.get('Origin') !== getAuth0Config().frontendUrl) {
    return next(
      new AppError('The request could not be verified.', 403, 'CSRF_INVALID'),
    );
  }
  return next();
}
export function trustedMutation(request, _response, next) {
  if (
    request.get('Origin') !== getAuth0Config().frontendUrl ||
    !request.is('application/json')
  ) {
    return next(
      new AppError('The request could not be verified.', 403, 'CSRF_INVALID'),
    );
  }
  return next();
}
const registrationCookie = (request) =>
  parse(request.headers.cookie ?? '')[auth0Service.cookieNames.registration];
const sessionCookie = (request) =>
  parse(request.headers.cookie ?? '')[auth0Service.cookieNames.session];
const csrf = (request) => request.get('X-CSRF-Token');
function setCookie(response, kind, value, maxAge) {
  response.append(
    'Set-Cookie',
    serialize(auth0Service.cookieNames[kind], value, {
      httpOnly: true,
      secure: getAuth0Config().secure,
      sameSite: 'lax',
      path: '/auth0',
      maxAge,
    }),
  );
}
const clearCookie = (response, kind) => setCookie(response, kind, '', 0);
export const handle = (operation) => async (request, response, next) => {
  response.set('Cache-Control', 'no-store');
  try {
    await operation(request, response);
  } catch (error) {
    next(error);
  }
};
export const config = handle(async (_request, response) =>
  response.json(auth0Service.publicConfig()),
);
export const transaction = handle(async (request, response) => {
  await auth0Service.rateLimit('transaction', request.ip, 30);
  const result = await auth0Service.createTransaction(
    request.body ?? {},
    registrationCookie(request),
  );
  setCookie(response, 'transaction', result.token, 600);
  response.json(result.data);
});
export const callback = handle(async (request, response) => {
  try {
    const token = parse(request.headers.cookie ?? '')[
      auth0Service.cookieNames.transaction
    ];
    const result = await auth0Service.completeTransaction(token, request.query);
    clearCookie(response, 'transaction');
    if (result.token)
      setCookie(
        response,
        'session',
        result.token,
        getAuth0Config().sessionDays * 86400,
      );
    const destination = new URL(
      auth0Service.safeFrontendPath(result.returnTo),
      getAuth0Config().frontendUrl,
    );
    destination.searchParams.set('auth0', result.outcome);
    response.redirect(303, destination.href);
  } catch {
    clearCookie(response, 'transaction');
    response.redirect(303, `${getAuth0Config().frontendUrl}/?auth0=failed`);
  }
});
export const session = handle(async (request, response) =>
  response.json(
    sessionCookie(request)
      ? await auth0Service.sessionState(sessionCookie(request))
      : await auth0Service.registrationState(registrationCookie(request)),
  ),
);
export const verification = handle(async (request, response) =>
  response.json(
    sessionCookie(request)
      ? await auth0Service.verificationState(sessionCookie(request))
      : await auth0Service.registrationState(registrationCookie(request)),
  ),
);
export const refresh = handle(async (request, response) =>
  response.json(
    await auth0Service.refreshSession(sessionCookie(request), csrf(request)),
  ),
);
export const profile = handle(async (request, response) =>
  response.json(
    await auth0Service.saveProfile(
      sessionCookie(request),
      csrf(request),
      request.body?.username,
    ),
  ),
);
export const link = handle(async (request, response) => {
  await auth0Service.rateLimit('link', request.ip, 5);
  response.json(
    await auth0Service.linkIdentity(
      sessionCookie(request),
      csrf(request),
      request.body?.password,
    ),
  );
});
export const resend = handle(async (request, response) =>
  response.json(
    sessionCookie(request)
      ? await auth0Service.resendVerification(
          sessionCookie(request),
          csrf(request),
        )
      : await auth0Service.registrationState(
          registrationCookie(request),
          csrf(request),
          true,
        ),
  ),
);
export const register = handle(async (request, response) => {
  await auth0Service.rateLimit('register', request.ip, 5);
  const result = await auth0Service.registerAccount(request.body ?? {});
  setCookie(response, 'registration', result.token, 3600);
  response.status(201).json(result.data);
});
export const passwordReset = handle(async (request, response) => {
  await auth0Service.rateLimit('password-reset', request.ip, 5);
  response.json(await auth0Service.resetPassword(request.body?.email));
});
export const logout = handle(async (request, response) => {
  const result = sessionCookie(request)
    ? await auth0Service.logoutSession(sessionCookie(request), csrf(request))
    : await auth0Service.logoutRegistration(
        registrationCookie(request),
        csrf(request),
      );
  clearCookie(response, 'session');
  clearCookie(response, 'transaction');
  clearCookie(response, 'registration');
  response.json(result);
});
