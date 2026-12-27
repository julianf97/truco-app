import { afterAll, afterEach, beforeAll, describe, expect, jest, test } from '@jest/globals';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { io as createClient } from 'socket.io-client';

const findEnabledUserById = jest.fn(async (id) => ({ id }));

jest.unstable_mockModule('../../src/repositories/user-repository.js', () => ({
  findEnabledUserById,
}));

process.env.JWT_SECRET = 'test-secret-that-is-long-enough-for-hs256-signing';

const {
  attachRealtimeServer,
  emitMatchUpdated,
  emitToUserRooms,
} = await import('../../src/sockets/realtime.js');

let httpServer;
let realtimeServer;
let baseUrl;
let clients;

function accessToken(userId) {
  return jwt.sign(
    { sub: String(userId) },
    process.env.JWT_SECRET,
    { algorithm: 'HS256' },
  );
}

function waitFor(socket, event) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Timed out waiting for ${event}.`));
    }, 1500);
    socket.once(event, (...args) => {
      clearTimeout(timeout);
      resolve(args);
    });
  });
}

async function connect(userId, options = {}) {
  const socket = createClient(baseUrl, {
    auth: { token: accessToken(userId) },
    forceNew: true,
    reconnection: false,
    transports: ['websocket'],
    ...options,
  });
  clients.push(socket);
  await waitFor(socket, 'connect');
  return socket;
}

beforeAll(async () => {
  httpServer = createServer();
  realtimeServer = attachRealtimeServer(httpServer);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterEach(() => {
  for (const client of clients ?? []) client.disconnect();
  clients = [];
  jest.clearAllMocks();
});

afterAll(async () => {
  await realtimeServer.close();
  if (httpServer.listening) {
    await new Promise((resolve, reject) =>
      httpServer.close((error) => (error ? reject(error) : resolve())),
    );
  }
});

describe('Socket.IO protocol', () => {
  test('authenticates only an auth-payload bearer token', async () => {
    clients = [];
    const socket = createClient(baseUrl, {
      auth: { token: accessToken(1) },
      query: { token: accessToken(1) },
      forceNew: true,
      reconnection: false,
      transports: ['websocket'],
    });
    clients.push(socket);

    const [error] = await waitFor(socket, 'connect_error');

    expect(error.message).toBe('Socket authentication must use the auth payload.');
    expect(findEnabledUserById).not.toHaveBeenCalled();
  });

  test('delivers match updates only to matching authenticated users', async () => {
    clients = [];
    const participant = await connect(1);
    const spectator = await connect(2);
    const participantEvent = waitFor(participant, 'match:updated');
    let spectatorReceived = false;
    spectator.once('match:updated', () => {
      spectatorReceived = true;
    });

    emitToUserRooms(realtimeServer, [1], 'match:updated', {
      matchId: 7,
      stateVersion: 3,
      eventSequence: 11,
    });

    await expect(participantEvent).resolves.toEqual([
      { matchId: 7, stateVersion: 3, eventSequence: 11 },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(spectatorReceived).toBe(false);
    expect(findEnabledUserById).toHaveBeenCalledWith(1);
    expect(findEnabledUserById).toHaveBeenCalledWith(2);
  });

  test('notifies a reconnecting participant from the active realtime server', async () => {
    clients = [];
    const firstSession = await connect(3);
    firstSession.disconnect();
    const reconnectedSession = await connect(3);
    const event = waitFor(reconnectedSession, 'match:updated');

    emitMatchUpdated({
      matchId: 8,
      participantUserIds: [3],
      stateVersion: 4,
      eventSequence: 15,
    });

    await expect(event).resolves.toEqual([
      { matchId: 8, stateVersion: 4, eventSequence: 15 },
    ]);
  });
});


