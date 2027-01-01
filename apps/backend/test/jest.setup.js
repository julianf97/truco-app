process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-with-at-least-thirty-two-characters';
// Auth0 tests opt in explicitly; local .env must not change legacy fixtures.
process.env.AUTH_PROVIDER = 'legacy';
process.env.JWT_ACCESS_TOKEN_TTL = '15m';
process.env.REFRESH_TOKEN_TTL_DAYS = '30';
process.env.BCRYPT_SALT_ROUNDS = '12';
