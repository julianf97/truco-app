import assert from 'node:assert/strict';
import test from 'node:test';
import request from 'supertest';

import { app } from '../src/app.js';

test('GET / returns the starter response', async () => {
  const response = await request(app).get('/').expect(200);

  assert.equal(response.text, 'Hello World!');
});
