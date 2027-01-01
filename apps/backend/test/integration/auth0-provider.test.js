import { afterAll, beforeAll, expect, test } from '@jest/globals';
import request from 'supertest';
import { app } from '../../src/app.js';

const settings = {
  AUTH_PROVIDER: 'auth0',
  AUTH0_DOMAIN: 'tenant.example.com',
  AUTH0_ISSUER_BASE_URL: 'https://tenant.example.com/',
  AUTH0_AUDIENCE: 'https://api.example.com',
  AUTH0_CLIENT_ID: 'public-client-id',
  AUTH0_CLIENT_SECRET: 'test-server-secret',
  AUTH0_SESSION_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
  AUTH0_FRONTEND_URL: 'http://localhost:5173',
};
const previous = Object.fromEntries(Object.keys(settings).map((key) => [key, process.env[key]]));
beforeAll(() => Object.assign(process.env, settings));
afterAll(() => {
  for (const [key, value] of Object.entries(previous)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});
test('does not leave legacy login available while Auth0 is selected', async () => {
  const response = await request(app).post('/auth/login').send({});
  expect(response.status).toBe(404);
  expect(response.body.error.code).toBe('AUTH_PROVIDER_DISABLED');
});
test('public config exposes no confidential credentials and is not cached', async () => {
  const response = await request(app).get('/auth0/config');
  expect(response.status).toBe(200);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body.clientId).toBe(settings.AUTH0_CLIENT_ID);
  expect(JSON.stringify(response.body)).not.toContain(settings.AUTH0_CLIENT_SECRET);
  expect(response.body).not.toHaveProperty('encryptionKey');
});
test('rejects cross-origin session reads before accessing persistence', async () => {
  const response = await request(app).get('/auth0/session').set('Origin', 'https://untrusted.example');
  expect(response.status).toBe(403);
  expect(response.body.error.code).toBe('CSRF_INVALID');
});
test('rejects cross-origin cookie mutations before accessing persistence', async () => {
  const response = await request(app).post('/auth0/refresh').set('Origin', 'https://untrusted.example').send({});
  expect(response.status).toBe(403);
  expect(response.body.error.code).toBe('CSRF_INVALID');
});
test('allows credentialed CORS only for the configured frontend', async () => {
  const response = await request(app).options('/auth0/session').set('Origin', 'http://localhost:5173').set('Access-Control-Request-Method', 'GET');
  expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  expect(response.headers['access-control-allow-credentials']).toBe('true');
  const denied = await request(app).options('/auth0/session').set('Origin', 'https://untrusted.example').set('Access-Control-Request-Method', 'GET');
  expect(denied.headers['access-control-allow-origin']).not.toBe('https://untrusted.example');
});
