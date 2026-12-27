import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { getJwtConfig } from '../config/jwt.js';
import { findEnabledUserById } from '../repositories/user-repository.js';

let realtimeServer = null;
const LOBBY_ROOM = 'lobby:public';

export function userRoom(userId) {
  return `user:${userId}`;
}

export function lobbyRoom() {
  return LOBBY_ROOM;
}

function isAccessTokenSubject(payload) {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    typeof payload.sub === 'string' &&
    /^[1-9]\d*$/.test(payload.sub)
  );
}

async function authenticateSocket(socket) {
  if (socket.handshake.query.token !== undefined) {
    throw new Error('Socket authentication must use the auth payload.');
  }

  const token = socket.handshake.auth?.token;
  if (typeof token !== 'string' || token.length === 0) {
    throw new Error('A bearer access token is required.');
  }

  let payload;
  try {
    const config = getJwtConfig();
    payload = jwt.verify(token, config.secret, { algorithms: [config.algorithm] });
  } catch {
    throw new Error('The access token is invalid or expired.');
  }

  if (!isAccessTokenSubject(payload)) {
    throw new Error('The access token is invalid.');
  }

  const user = await findEnabledUserById(Number(payload.sub));
  if (!user) {
    throw new Error('The authenticated user is unavailable.');
  }

  socket.data.userId = user.id;
}

export function emitToUserRooms(io, userIds, event, payload) {
  for (const userId of new Set(userIds)) {
    io.to(userRoom(userId)).emit(event, payload);
  }
}

export function attachRealtimeServer(httpServer) {
  const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
    },
  });

  io.use((socket, next) => {
    authenticateSocket(socket)
      .then(() => next())
      .catch((error) => next(error instanceof Error ? error : new Error('Socket authentication failed.')));
  });

  io.on('connection', (socket) => {
    socket.join(userRoom(socket.data.userId));
    socket.join(lobbyRoom());
  });

  realtimeServer = io;
  return io;
}

function emitToMatchParticipants(userIds, event, payload) {
  if (!realtimeServer) return;

  emitToUserRooms(realtimeServer, userIds, event, payload);
}

export function emitToLobby(io) {
  io.to(lobbyRoom()).emit('lobby:changed');
}

export function emitLobbyChanged() {
  if (realtimeServer) emitToLobby(realtimeServer);
}

export function emitMatchStarted({
  matchId,
  participantUserIds,
  stateVersion,
  eventSequence,
}) {
  emitToMatchParticipants(participantUserIds, 'match:started', {
    matchId,
    stateVersion,
    eventSequence,
  });
}

export function emitMatchUpdated({
  matchId,
  participantUserIds,
  stateVersion,
  eventSequence,
}) {
  emitToMatchParticipants(participantUserIds, 'match:updated', {
    matchId,
    stateVersion,
    eventSequence,
  });
}
