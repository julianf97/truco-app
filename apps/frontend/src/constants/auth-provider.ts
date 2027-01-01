export function resolveAuthProvider(value: unknown): 'auth0' | 'legacy' {
  if (value === undefined || value === 'legacy') return 'legacy';
  if (value === 'auth0') return 'auth0';
  throw new Error('VITE_AUTH_PROVIDER must be auth0 or legacy.');
}
export const IS_AUTH0 = resolveAuthProvider(import.meta.env.VITE_AUTH_PROVIDER) === 'auth0';
export const AUTH_API_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3000';
