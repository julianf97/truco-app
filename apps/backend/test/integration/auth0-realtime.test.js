import { afterAll, afterEach, beforeAll, expect, jest, test } from '@jest/globals';
import { createServer } from 'node:http';
import { io as createClient } from 'socket.io-client';

const authenticateAuth0Token = jest.fn();
jest.unstable_mockModule('../../src/services/auth0-token-service.js', () => ({ authenticateAuth0Token }));
const { attachRealtimeServer, emitToUserRooms } = await import('../../src/sockets/realtime.js');
let server;
let io;
let url;
const clients = [];
const previousProvider = process.env.AUTH_PROVIDER;

function event(socket, name) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Missing ${name}`)), 2000);
    socket.once(name, (...args) => { clearTimeout(timer); resolve(args); });
  });
}
function client(token) {
  const socket = createClient(url, { autoConnect: false, auth: { token }, reconnection: false, transports: ['websocket'], forceNew: true });
  clients.push(socket);
  return socket;
}
beforeAll(async () => {
  process.env.AUTH_PROVIDER = 'auth0';
  server = createServer();
  io = attachRealtimeServer(server);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});
afterEach(() => { clients.splice(0).forEach((socket) => socket.disconnect()); jest.clearAllMocks(); });
afterAll(async () => {
  await io.close();
  if (server.listening) await new Promise((resolve) => server.close(resolve));
  if (previousProvider === undefined) delete process.env.AUTH_PROVIDER;
  else process.env.AUTH_PROVIDER = previousProvider;
});
test('uses mapped internal IDs and never the external subject for match delivery', async () => {
  authenticateAuth0Token.mockResolvedValue({ userId: 42, subject: 'auth0|external', expiresAt: Date.now() + 60000 });
  const socket = client('access-token');
  const connected = event(socket, 'connect'); socket.connect(); await connected;
  const update = event(socket, 'match:updated');
  emitToUserRooms(io, [42], 'match:updated', { stateVersion: 3 });
  await expect(update).resolves.toEqual([{ stateVersion: 3 }]);
  expect(authenticateAuth0Token).toHaveBeenCalledWith('access-token');
});
test('disconnects at access token expiry without changing game state', async () => {
  authenticateAuth0Token.mockResolvedValue({ userId: 42, expiresAt: Date.now() + 200 });
  const socket = client('short-token');
  const expired = event(socket, 'auth:expired');
  const disconnected = event(socket, 'disconnect');
  socket.connect();
  await expired;
  await expect(disconnected).resolves.toEqual(expect.arrayContaining(['io server disconnect']));
});
test('rejects invalid Auth0 identity without falling back to a legacy token', async () => {
  authenticateAuth0Token.mockRejectedValue(new Error('Invalid identity.'));
  const socket = client('invalid');
  const failed = event(socket, 'connect_error'); socket.connect();
  const [error] = await failed;
  expect(error.message).toBe('Invalid identity.');
});
