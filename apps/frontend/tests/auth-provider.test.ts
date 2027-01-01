import { describe, expect, it } from 'vitest';
import { resolveAuthProvider } from '../src/constants/auth-provider.js';

describe('explicit authentication provider configuration', () => {
  it('accepts only the supported provider values', () => {
    expect(resolveAuthProvider('auth0')).toBe('auth0');
    expect(resolveAuthProvider('legacy')).toBe('legacy');
    expect(resolveAuthProvider(undefined)).toBe('legacy');
    for (const value of ['Auth0', 'autho', '', null, false]) expect(() => resolveAuthProvider(value)).toThrow();
  });
});
