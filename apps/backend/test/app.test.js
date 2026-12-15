import { describe, expect, test } from '@jest/globals';
import request from 'supertest';
import { app } from '../src/app.js';

describe('application infrastructure', () => {
  test('returns the starter response from the root endpoint', async () => {
    const response = await request(app).get('/').expect(200);

    expect(response.text).toBe('Hello World!');
  });

  test('serves the interactive Swagger UI', async () => {
    const response = await request(app).get('/api-docs/').expect(200);

    expect(response.text).toContain('Truco API Documentation');
  });
});
