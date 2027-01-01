import auth0 from 'auth0-js';
import { auth0Request, type Auth0Session } from './auth0-session.js';
import type { LoginCredentials, RegisterCredentials } from '../types/auth.js';

export interface Auth0Config {
  domain: string;
  clientId: string;
  audience: string;
  connection: string;
  googleConnection: string;
  passwordMinLength: number;
  callbackUrl: string;
}
interface Auth0Transaction {
  state: string;
  nonce: string;
  codeChallenge: string;
  codeChallengeMethod: 'S256';
  redirectUri: string;
  domain: string;
  clientId: string;
  audience: string;
  connection: string;
}
let configPromise: Promise<Auth0Config> | null = null;
export function getAuth0Config() {
  configPromise ??= auth0Request<Auth0Config>('/config').then((config) => {
    if (!config.domain || !config.clientId || !config.audience || !Number.isInteger(config.passwordMinLength)) throw new Error('Invalid authentication configuration');
    return config;
  }).catch((error: unknown) => { configPromise = null; throw error; });
  return configPromise;
}
export async function startEmbeddedLogin(credentials?: LoginCredentials) {
  const config = await getAuth0Config();
  const transaction = await auth0Request<Auth0Transaction>('/transaction', 'POST', { intent: credentials ? 'login' : 'google', returnTo: window.location.pathname });
  const client = new auth0.WebAuth({ domain: transaction.domain, clientID: transaction.clientId, audience: transaction.audience, redirectUri: transaction.redirectUri, responseType: 'code', scope: 'openid profile email offline_access' });
  const options = {
    state: transaction.state,
    nonce: transaction.nonce,
    codeChallenge: transaction.codeChallenge,
    codeChallengeMethod: transaction.codeChallengeMethod,
    redirectUri: transaction.redirectUri,
    responseType: 'code',
    scope: 'openid profile email offline_access',
  };
  if (!credentials) {
    client.authorize({ ...options, connection: config.googleConnection });
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const loginOptions = { ...options, realm: config.connection, username: credentials.email, password: credentials.password, prompt: 'none' };
    client.login(loginOptions, (error) => {
      if (error) reject(error); else resolve();
    });
  });
}
export function registerAuth0(credentials: RegisterCredentials) {
  return auth0Request<Auth0Session>('/register', 'POST', credentials);
}
