import { IS_AUTH0 } from '../constants/auth-provider.js';
import { refreshAuth0Session } from '../services/auth0-session.js';
import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '../api/http-client.js';
import { getAccessToken, subscribeToSession } from '../services/session-storage.js';

export interface MatchStartedNotification {
  matchId: number;
  stateVersion: number;
  eventSequence: number;
}

export interface MatchUpdatedNotification {
  matchId: number;
  stateVersion: number;
  eventSequence: number;
}

type RealtimeEvent = 'lobby:changed' | 'match:started' | 'match:updated';
type RealtimeListener = (notification: MatchStartedNotification | MatchUpdatedNotification) => void;

export type RealtimeConnectionStatus =
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'offline';

let socket: Socket | null = null;
let subscriberCount = 0;
let lastToken = getAccessToken();
let refreshedForToken: string | null = null;
subscribeToSession(() => {
  const token = getAccessToken();
  if (socket && token !== lastToken) {
    socket.disconnect();
    if (token && subscriberCount > 0) socket.connect();
  }
  lastToken = token;
});
function recoverAuthentication() {
  const token = getAccessToken();
  if (!IS_AUTH0 || !token || refreshedForToken === token) return;
  refreshedForToken = token;
  void refreshAuth0Session().then(() => {
    if (subscriberCount > 0 && getAccessToken() && !socket?.connected) socket?.connect();
  }).catch(() => undefined);
}

function getSocket() {
  if (!socket) {
    socket = io(API_BASE_URL, {
      autoConnect: false,
      auth: (callback) => {
        const accessToken = getAccessToken();
        callback(accessToken ? { token: accessToken } : {});
      },
      reconnection: true,
    });
    socket.on('auth:expired', recoverAuthentication);
    socket.on('connect_error', (error: Error & { data?: { code?: string } }) => {
      if (['AUTHENTICATION_REQUIRED', 'INVALID_TOKEN', 'AUTH_TOKEN_INVALID', 'AUTH_TOKEN_EXPIRED', 'UNAUTHORIZED'].includes(error.data?.code ?? '')) recoverAuthentication();
    });
  }

  return socket;
}

function subscribe<T extends MatchStartedNotification | MatchUpdatedNotification>(
  event: RealtimeEvent,
  listener: (notification: T) => void,
) {
  const activeSocket = getSocket();
  subscriberCount += 1;
  activeSocket.on(event, listener as RealtimeListener);

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  return () => {
    activeSocket.off(event, listener as RealtimeListener);
    subscriberCount -= 1;

    if (subscriberCount === 0) {
      activeSocket.disconnect();
    }
  };
}

export function subscribeToMatchStarted(
  listener: (notification: MatchStartedNotification) => void,
) {
  return subscribe('match:started', listener);
}

export function subscribeToMatchUpdated(
  listener: (notification: MatchUpdatedNotification) => void,
) {
  return subscribe('match:updated', listener);
}

export function subscribeToLobbyChanged(listener: () => void) {
  return subscribe('lobby:changed', listener);
}

// A reconnect can happen after this client missed one or more notifications.
// Consumers must reconcile through the authorized HTTP endpoints instead of
// treating the socket as a source of match state.
export function subscribeToRealtimeReconnect(listener: () => void) {
  const activeSocket = getSocket();
  let connectedOnce = activeSocket.connected;

  const handleConnect = () => {
    if (connectedOnce) listener();
    connectedOnce = true;
  };

  subscriberCount += 1;
  activeSocket.on('connect', handleConnect);

  if (!activeSocket.connected) {
    activeSocket.connect();
  }

  return () => {
    activeSocket.off('connect', handleConnect);
    subscriberCount -= 1;

    if (subscriberCount === 0) {
      activeSocket.disconnect();
    }
  };
}

export function subscribeToRealtimeConnectionStatus(
  listener: (status: RealtimeConnectionStatus) => void,
) {
  const activeSocket = getSocket();
  const notify = (status: RealtimeConnectionStatus) => listener(status);
  const handleConnect = () => notify('connected');
  const handleReconnectAttempt = () => notify('reconnecting');
  const handleDisconnect = () => notify('offline');
  const handleConnectError = () => notify('offline');

  subscriberCount += 1;
  activeSocket.on('connect', handleConnect);
  activeSocket.io.on('reconnect_attempt', handleReconnectAttempt);
  activeSocket.on('disconnect', handleDisconnect);
  activeSocket.on('connect_error', handleConnectError);

  notify(activeSocket.connected ? 'connected' : 'connecting');
  if (!activeSocket.connected) activeSocket.connect();

  return () => {
    activeSocket.off('connect', handleConnect);
    activeSocket.io.off('reconnect_attempt', handleReconnectAttempt);
    activeSocket.off('disconnect', handleDisconnect);
    activeSocket.off('connect_error', handleConnectError);
    subscriberCount -= 1;

    if (subscriberCount === 0) activeSocket.disconnect();
  };
}
