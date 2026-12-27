import { request } from './http-client.js';
import { getAccessToken } from '../services/session-storage.js';

export type RoomStatus = 'waiting' | 'playing' | 'closed';

export interface GameRoom {
  id: number;
  name: string;
  code: string;
  ownerId: number;
  status: RoomStatus;
  maxPlayers: 2 | 4 | 6;
  targetScore: 15 | 30;
  turnSeconds: 15 | 20 | 30;
  florEnabled: boolean;
  puntaYHachaEnabled: boolean;
  visibility: 'public';
  players?: RoomParticipant[];
  activeMatchId?: number | null;
  completedMatchId?: number | null;
}

export interface RoomParticipant {
  id: number;
  userId: number;
  teamNumber: number;
  seatPosition: number;
  user?: { id: number; username: string };
}

export interface CreateRoomInput {
  name: string;
  maxPlayers: 2 | 4 | 6;
  targetScore: 15 | 30;
  turnSeconds: 15 | 20 | 30;
  florEnabled: boolean;
  puntaYHachaEnabled: boolean;
  visibility?: 'public';
}

export interface GameAction {
  type:
    | 'PLAY_CARD'
    | 'CALL_ENVIDO'
    | 'CALL_TRUCO'
    | 'CALL_FLOR'
    | 'RESPOND_ENVIDO'
    | 'RESPOND_TRUCO'
    | 'RESPOND_FLOR'
    | 'FOLD'
    | 'ABANDON_MATCH';
  cardIndex?: number;
  call?: string;
  response?: 'quiero' | 'no_quiero';
}

export interface GameBetState {
  status?: string;
  calls?: string[];
  respondingTeamId?: string | null;
}

export interface GameCardState {
  suit: string;
  value: number;
}

export interface GamePlayedCard {
  playerId: string;
  card: GameCardState;
}

export interface GameTrickState {
  plays: GamePlayedCard[];
  winnerTeamId: string | null;
  winnerPlayerIds?: string[];
}

export interface GameMatchPlayer {
  id: string;
  username: string;
  seatPosition: number;
  teamId: string | null;
}

export interface GameTeamScore {
  teamId: string;
  score: number;
}

export interface GameRoundState {
  status?: string;
  currentPlayerId?: string | null;
  manoPlayerId?: string | null;
  winnerTeamId?: string | null;
  tricks?: GameTrickState[];
  envido?: GameBetState;
  truco?: GameBetState;
  flor?: GameBetState;
}

export interface GameTurnState {
  durationSeconds: number;
  deadlineAt: string | null;
}

export interface GameState {
  stateVersion: number;
  eventSequence: number;
  status?: string;
  abandonedPlayerId?: string | null;
  playerId?: string;
  teamId?: string;
  targetScore?: number;
  currentPlayerId?: string;
  availableActions?: GameAction[];
  hand?: unknown[];
  envidoPoints?: number;
  florPoints?: number | null;
  players?: GameMatchPlayer[];
  scores?: GameTeamScore[];
  rounds?: GameRoundState[];
  roundHistory?: GameRoundState[];
  turn?: GameTurnState;
  [key: string]: unknown;
}

export type GameEventType =
  | 'MATCH_STARTED'
  | 'ROUND_STARTED'
  | 'CARD_PLAYED'
  | 'CALL_MADE'
  | 'BET_RESPONDED'
  | 'PLAYER_FOLDED'
  | 'ROUND_FINISHED'
  | 'MATCH_FINISHED'
  | 'MATCH_ABANDONED';

export type GameEventPayload =
  | { matchId: string | null }
  | { mode: string | null; roundCount: number | null }
  | { playerId: string | null }
  | { playerId: string | null; call: string | null }
  | { playerId: string | null; response: string | null }
  | { winnerTeamId: string | null }
  | { playerId: string | null; winnerTeamId: string | null }
  | Record<string, never>;

export interface GameMatchEvent {
  sequenceNumber: number;
  stateVersion: number;
  type: GameEventType;
  payload: GameEventPayload;
}

function authorizedOptions(options: RequestInit = {}): RequestInit {
  const accessToken = getAccessToken();
  if (!accessToken)
    throw new Error('No hay una sesión activa. Volvé a iniciar sesión.');
  return {
    ...options,
    headers: { ...options.headers, Authorization: `Bearer ${accessToken}` },
  };
}

export function listGameRooms() {
  return request<{ rooms: GameRoom[] }>('/game/rooms', authorizedOptions());
}

export function createGameRoom(input: CreateRoomInput) {
  return request<{ room: GameRoom }>(
    '/game/rooms',
    authorizedOptions({ method: 'POST', body: JSON.stringify(input) }),
  );
}

export function getGameRoom(roomId: number) {
  return request<{ room: GameRoom }>(
    `/game/rooms/${roomId}`,
    authorizedOptions(),
  );
}

export function deleteGameRoom(roomId: number) {
  return request<void>(
    `/game/rooms/${roomId}`,
    authorizedOptions({ method: 'DELETE' }),
  );
}

export interface JoinGameRoomResult {
  room: GameRoom;
  match?: { matchId: number; state: GameState };
}

export function joinGameRoom(roomId: number) {
  return request<JoinGameRoomResult>(
    `/game/rooms/${roomId}/join`,
    authorizedOptions({ method: 'POST' }),
  );
}

export function startGameRoom(roomId: number) {
  return request<{ matchId: number; state: GameState }>(
    `/game/rooms/${roomId}/start`,
    authorizedOptions({ method: 'POST' }),
  );
}

export function getGameState(matchId: number) {
  return request<{ state: GameState }>(
    `/game/matches/${matchId}`,
    authorizedOptions(),
  );
}

export function getGameEvents(matchId: number, afterSequence = 0) {
  return request<{ events: GameMatchEvent[]; eventSequence: number }>(
    `/game/matches/${matchId}/events?afterSequence=${afterSequence}`,
    authorizedOptions(),
  );
}

export function createClientActionId() {
  return crypto.randomUUID();
}

export function executeGameAction(
  matchId: number,
  clientActionId: string,
  expectedVersion: number,
  action: GameAction,
) {
  return request<{ state: GameState }>(
    `/game/matches/${matchId}/actions`,
    authorizedOptions({
      method: 'POST',
      body: JSON.stringify({
        clientActionId,
        expectedVersion,
        action,
      }),
    }),
  );
}
