import { io, type Socket } from 'socket.io-client';
import { API_BASE_URL } from '../api/http-client.js';
import { getAccessToken } from '../services/session-storage.js';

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

let socket: Socket | null = null;
let subscriberCount = 0;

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
