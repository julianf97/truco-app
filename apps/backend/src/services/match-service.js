import { randomInt, randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { Match as EngineMatch, Player, Team } from '@truco/game-engine';
import {
  MATCH_STATUSES,
  ROOM_STATUSES,
  TURN_DURATIONS,
} from '../constants/constants.js';
import AppError from '../errors/app-error.js';
import {
  Match,
  MatchAction,
  MatchEvent,
  MatchPlayer,
  MatchRound,
  MatchSnapshot,
  MatchTeam,
  Room,
  RoomPlayer,
  User,
} from '../models/index.js';
import { sequelize } from '../db/index.js';
import { enqueueMatchCommand } from '../utils/match-command-queue.js';
import {
  emitLobbyChanged,
  emitMatchStarted,
  emitMatchUpdated,
} from '../sockets/realtime.js';
import { Op, Transaction } from 'sequelize';

const runtimes = new Map();
const unavailableRuntimes = new Map();
const enginePlayerId = (userId) => `user:${userId}`;
const engineMatchId = (matchId) => `match:${matchId}`;
const MATCH_PLAYER_ROSTER_INCLUDE = [
  { model: User, as: 'user', attributes: ['username'] },
  { model: MatchTeam, as: 'team', attributes: ['engineTeamId'] },
];
const DEFAULT_TURN_DURATION_SECONDS = TURN_DURATIONS.THIRTY_SECONDS;

function roomTurnDurationSeconds(room) {
  if (room.turnSeconds == null) return DEFAULT_TURN_DURATION_SECONDS;

  if (!Object.values(TURN_DURATIONS).includes(room.turnSeconds)) {
    throw new Error('The room turn duration is invalid.');
  }

  return room.turnSeconds;
}

function matchTurnDurationSeconds(match) {
  return Object.values(TURN_DURATIONS).includes(match.turnDurationSeconds)
    ? match.turnDurationSeconds
    : DEFAULT_TURN_DURATION_SECONDS;
}

function isTurnPending(matchState, round) {
  return (
    matchState.status === MATCH_STATUSES.IN_PROGRESS &&
    round.status === 'playing' &&
    typeof round.currentPlayerId === 'string'
  );
}

function nextTurnDeadline(match, now = new Date()) {
  return new Date(now.getTime() + matchTurnDurationSeconds(match) * 1000);
}

function toDeadlineIsoString(value) {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  return null;
}

async function turnMetadataForPlayer({
  match,
  engine,
  enginePlayerId: currentEnginePlayerId,
  transaction,
  roundsByNumber = null,
}) {
  const turnDurationSeconds = matchTurnDurationSeconds(match);
  if (engine.getStatus() !== MATCH_STATUSES.IN_PROGRESS) {
    return { turnDurationSeconds, turnDeadlineAt: null };
  }

  let roundNumber;
  try {
    roundNumber = engine.getActiveRoundNumberForPlayer(currentEnginePlayerId);
  } catch {
    return { turnDurationSeconds, turnDeadlineAt: null };
  }

  const round =
    roundsByNumber?.get(roundNumber) ??
    (await MatchRound.findOne({
      where: { matchId: match.id, roundNumber },
      transaction,
    }));

  return {
    turnDurationSeconds,
    turnDeadlineAt: toDeadlineIsoString(round?.turnDeadlineAt),
  };
}

function matchPlayerDisplayName(matchPlayer) {
  return (
    matchPlayer.displayName ??
    matchPlayer.user?.username ??
    `Jugador ${matchPlayer.userId}`
  );
}

function notFound(resource) {
  return new AppError(`${resource} was not found.`, 404, 'RESOURCE_NOT_FOUND');
}
function forbidden() {
  return new AppError(
    'You are not allowed to access this resource.',
    403,
    'FORBIDDEN',
  );
}
function conflict(message) {
  return new AppError(message, 409, 'MATCH_CONFLICT');
}

function isTerminalMatchStatus(status) {
  return (
    status === MATCH_STATUSES.FINISHED || status === MATCH_STATUSES.CANCELLED
  );
}

async function closeRoomForTerminalMatch(match, transaction) {
  if (!match.roomId || !isTerminalMatchStatus(match.status)) return false;

  const room = await Room.findByPk(match.roomId, {
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!room || room.status === ROOM_STATUSES.CLOSED) return false;

  await room.update({ status: ROOM_STATUSES.CLOSED }, { transaction });
  return true;
}

async function ensureUserHasNoActiveMatch(userId, transaction) {
  const activeParticipation = await MatchPlayer.findOne({
    where: { userId },
    include: [
      {
        model: Match,
        as: 'match',
        required: true,
        attributes: ['id'],
        where: { status: MATCH_STATUSES.IN_PROGRESS },
      },
    ],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });

  if (activeParticipation) {
    throw conflict('You already have an active match.');
  }
}

function developmentOnly() {
  if (process.env.NODE_ENV !== 'development') {
    throw new AppError(
      'Room deletion is only available in the development environment.',
      403,
      'DEVELOPMENT_ONLY',
    );
  }
}

function stateVersionConflict(expectedVersion, currentStateVersion) {
  return new AppError(
    'The match state has changed. Refresh the game state and try again.',
    409,
    'MATCH_STATE_VERSION_CONFLICT',
    { expectedVersion, currentStateVersion },
  );
}

function createSeededRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createEngine(
  match,
  matchTeams,
  matchPlayers,
  { retainInitialEvents = false } = {},
) {
  if (!Number.isInteger(match.engineSeed))
    throw new Error('This match has no deterministic engine seed.');
  if (matchTeams.length !== 2 || matchPlayers.length !== match.playerCount) {
    throw new Error('The persisted match roster is incomplete.');
  }

  const engineTeams = new Map();
  const teamNumbers = new Set();
  for (const matchTeam of matchTeams) {
    if (
      !Number.isInteger(matchTeam.teamNumber) ||
      !matchTeam.engineTeamId ||
      teamNumbers.has(matchTeam.teamNumber)
    ) {
      throw new Error('The persisted match team is invalid.');
    }
    if (engineTeams.has(matchTeam.id)) {
      throw new Error('The persisted match contains duplicate teams.');
    }
    engineTeams.set(
      matchTeam.id,
      new Team(matchTeam.engineTeamId, `Equipo ${matchTeam.teamNumber}`),
    );
    teamNumbers.add(matchTeam.teamNumber);
  }

  const orderedPlayers = [...matchPlayers].sort(
    (first, second) => first.seatPosition - second.seatPosition,
  );
  const seats = new Set();
  const enginePlayerIds = new Set();
  for (const matchPlayer of orderedPlayers) {
    const team = engineTeams.get(matchPlayer.matchTeamId);
    if (
      !team ||
      !Number.isInteger(matchPlayer.seatPosition) ||
      seats.has(matchPlayer.seatPosition) ||
      !matchPlayer.enginePlayerId ||
      enginePlayerIds.has(matchPlayer.enginePlayerId)
    ) {
      throw new Error('The persisted match player is invalid.');
    }
    seats.add(matchPlayer.seatPosition);
    enginePlayerIds.add(matchPlayer.enginePlayerId);
    team.addPlayer(
      new Player(
        matchPlayer.enginePlayerId,
        matchPlayerDisplayName(matchPlayer),
      ),
    );
  }

  const teamOne = matchTeams.find((team) => team.teamNumber === 1);
  const teamTwo = matchTeams.find((team) => team.teamNumber === 2);
  const engineTeamOne = teamOne ? engineTeams.get(teamOne.id) : null;
  const engineTeamTwo = teamTwo ? engineTeams.get(teamTwo.id) : null;
  if (
    !engineTeamOne ||
    !engineTeamTwo ||
    engineTeamOne.getPlayerCount() === 0 ||
    engineTeamTwo.getPlayerCount() === 0
  ) {
    throw new Error('The persisted match roster has an empty team.');
  }

  const engine = new EngineMatch(
    engineMatchId(match.id),
    engineTeamOne,
    engineTeamTwo,
    {
      targetScore: match.targetScore,
      florEnabled: match.florEnabled,
      puntaYHachaEnabled: match.puntaYHachaEnabled,
      random: createSeededRandom(match.engineSeed),
    },
  );
  engine.start();
  if (!retainInitialEvents) engine.drainEvents();
  return engine;
}

function getRuntime(matchId) {
  const engine = runtimes.get(matchId);
  if (engine) return engine;
  const reason =
    unavailableRuntimes.get(matchId) ??
    'El motor de la partida no está disponible. Reiniciá el servidor e intentá nuevamente.';
  throw new AppError(reason, 409, 'MATCH_RUNTIME_UNAVAILABLE');
}

function sameState(first, second) {
  return isDeepStrictEqual(first, second);
}

// Snapshots written before trick winners were serialized remain valid after
// this presentation-only state addition. New snapshots retain the full shape.
function withoutTrickWinnerPlayerIds(state) {
  if (!isRecord(state) || !Array.isArray(state.rounds)) return state;

  return {
    ...state,
    rounds: state.rounds.map((round) => {
      if (!isRecord(round) || !Array.isArray(round.tricks)) return round;

      return {
        ...round,
        tricks: round.tricks.map((trick) => {
          if (!isRecord(trick)) return trick;
          const legacyTrick = { ...trick };
          delete legacyTrick.winnerPlayerIds;
          return legacyTrick;
        }),
      };
    }),
  };
}

function snapshotIncludesTrickWinnerPlayerIds(state) {
  return (
    isRecord(state) &&
    Array.isArray(state.rounds) &&
    state.rounds.some(
      (round) =>
        isRecord(round) &&
        Array.isArray(round.tricks) &&
        round.tricks.some(
          (trick) => isRecord(trick) && 'winnerPlayerIds' in trick,
        ),
    )
  );
}

function samePersistedEngineState(snapshotState, recoveredState) {
  if (snapshotIncludesTrickWinnerPlayerIds(snapshotState)) {
    return sameState(snapshotState, recoveredState);
  }

  return sameState(
    withoutTrickWinnerPlayerIds(snapshotState),
    withoutTrickWinnerPlayerIds(recoveredState),
  );
}

function playerRoster(matchPlayers) {
  return [...matchPlayers]
    .sort((first, second) => first.seatPosition - second.seatPosition)
    .map((matchPlayer) => {
      if (
        !matchPlayer.enginePlayerId ||
        !Number.isInteger(matchPlayer.seatPosition)
      ) {
        throw new Error('The persisted match player is invalid.');
      }

      return {
        id: matchPlayer.enginePlayerId,
        username: matchPlayerDisplayName(matchPlayer),
        seatPosition: matchPlayer.seatPosition,
        teamId: matchPlayer.team?.engineTeamId ?? null,
      };
    });
}

function toPrivateState(confirmed) {
  return {
    ...confirmed.engine.getPrivateState(confirmed.enginePlayerId),
    players: playerRoster(confirmed.matchPlayers),
    stateVersion: confirmed.stateVersion,
    eventSequence: confirmed.eventSequence,
    turn: {
      durationSeconds: confirmed.turnDurationSeconds,
      deadlineAt: confirmed.turnDeadlineAt,
    },
  };
}

function isUniqueConstraintError(error) {
  return error?.name === 'SequelizeUniqueConstraintError';
}

function assertMatchingClientAction(existing, matchPlayer, action) {
  if (
    existing.matchPlayerId !== matchPlayer.id ||
    existing.actionType !== action.type ||
    !sameState(existing.payload, action)
  ) {
    throw conflict(
      'The client action id is already assigned to another action.',
    );
  }
}

async function findConfirmedClientAction(
  matchId,
  userId,
  clientActionId,
  action,
  transaction,
  match,
) {
  const matchPlayer = await MatchPlayer.findOne({
    where: { matchId, userId },
    transaction,
  });
  if (!matchPlayer) throw forbidden();

  const existing = await MatchAction.findOne({
    where: { matchId, clientActionId },
    transaction,
  });
  if (!existing) return { matchPlayer, confirmed: null };

  assertMatchingClientAction(existing, matchPlayer, action);

  const engine = await rebuildRuntime(matchId, transaction, match);
  const turn = await turnMetadataForPlayer({
    match,
    engine,
    enginePlayerId: matchPlayer.enginePlayerId,
    transaction,
  });

  return {
    matchPlayer,
    confirmed: {
      engine,
      enginePlayerId: matchPlayer.enginePlayerId,
      matchPlayers: await MatchPlayer.findAll({
        where: { matchId },
        include: MATCH_PLAYER_ROSTER_INCLUDE,
        transaction,
      }),
      stateVersion: match.stateVersion,
      eventSequence: await getLastPersistedEventSequence(matchId, transaction),
      turnDurationSeconds: turn.turnDurationSeconds,
      turnDeadlineAt: turn.turnDeadlineAt,
    },
  };
}

function publishConfirmedRuntime(matchId, confirmed) {
  runtimes.set(matchId, confirmed.engine);
  unavailableRuntimes.delete(matchId);

  if (confirmed.participantUserIds) {
    emitMatchUpdated({
      matchId,
      participantUserIds: confirmed.participantUserIds,
      stateVersion: confirmed.stateVersion,
      eventSequence: confirmed.eventSequence,
    });
  }

  return toPrivateState(confirmed);
}

async function getLastPersistedEventSequence(matchId, transaction) {
  return (
    (await MatchEvent.max('sequenceNumber', {
      where: { matchId },
      transaction,
    })) ?? 0
  );
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringProperty(record, property) {
  const value = record[property];
  return typeof value === 'string' ? value : null;
}

function numberProperty(record, property) {
  const value = record[property];
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

// Events are a public timeline for match participants. Do not return the raw
// JSONB payload: future domain events can carry private data such as cards.
function projectMatchEvent(event) {
  const payload = isRecord(event.payload) ? event.payload : {};
  let publicPayload;

  switch (event.eventType) {
    case 'MATCH_STARTED':
      publicPayload = { matchId: stringProperty(payload, 'matchId') };
      break;
    case 'ROUND_STARTED':
      publicPayload = {
        mode: stringProperty(payload, 'mode'),
        roundCount: numberProperty(payload, 'roundCount'),
      };
      break;
    case 'CARD_PLAYED':
    case 'PLAYER_FOLDED':
      publicPayload = { playerId: stringProperty(payload, 'playerId') };
      break;
    case 'CALL_MADE':
      publicPayload = {
        playerId: stringProperty(payload, 'playerId'),
        call: stringProperty(payload, 'call'),
      };
      break;
    case 'BET_RESPONDED':
      publicPayload = {
        playerId: stringProperty(payload, 'playerId'),
        response: stringProperty(payload, 'response'),
      };
      break;
    case 'ROUND_FINISHED':
    case 'MATCH_FINISHED':
      publicPayload = { winnerTeamId: stringProperty(payload, 'winnerTeamId') };
      break;
    case 'MATCH_ABANDONED':
      publicPayload = {
        playerId: stringProperty(payload, 'playerId'),
        winnerTeamId: stringProperty(payload, 'winnerTeamId'),
      };
      break;
    default:
      publicPayload = {};
  }

  return {
    sequenceNumber: event.sequenceNumber,
    stateVersion: event.stateVersion,
    type: event.eventType,
    payload: publicPayload,
  };
}

async function recoverUniqueClientAction(
  matchId,
  userId,
  clientActionId,
  action,
) {
  return sequelize.transaction(async (transaction) => {
    const match = await Match.findByPk(matchId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!match) throw notFound('Match');

    const { confirmed } = await findConfirmedClientAction(
      matchId,
      userId,
      clientActionId,
      action,
      transaction,
      match,
    );

    return confirmed;
  });
}

async function rebuildRuntime(
  matchId,
  transaction,
  persistedMatch = null,
  actionRoundNumbers = null,
) {
  const match =
    persistedMatch ?? (await Match.findByPk(matchId, { transaction }));
  if (!match) throw notFound('Match');
  if (!Number.isInteger(match.engineSeed)) {
    throw new Error(
      'Esta partida fue creada antes de activar la recuperación exacta. Creá una mesa nueva.',
    );
  }

  // A Sequelize transaction uses one pg client. Query it sequentially so the
  // recovery path remains compatible with pg versions that reject concurrent
  // client.query calls.
  const actions = await MatchAction.findAll({
    where: { matchId },
    order: [['sequenceNumber', 'ASC']],
    transaction,
  });
  const matchPlayers = await MatchPlayer.findAll({
    where: { matchId },
    include: MATCH_PLAYER_ROSTER_INCLUDE,
    transaction,
  });
  const matchTeams = await MatchTeam.findAll({
    where: { matchId },
    transaction,
  });
  const snapshot = await MatchSnapshot.scope('withState').findOne({
    where: { matchId },
    order: [['sequenceNumber', 'DESC']],
    transaction,
  });
  const engine = createEngine(match, matchTeams, matchPlayers);
  const playersById = new Map(
    matchPlayers.map((player) => [player.id, player]),
  );
  for (const actionRecord of actions) {
    const player = playersById.get(actionRecord.matchPlayerId);
    if (
      !player ||
      !actionRecord.payload ||
      typeof actionRecord.payload !== 'object'
    ) {
      throw new Error(
        `The persisted action #${actionRecord.sequenceNumber} is invalid.`,
      );
    }
    if (actionRoundNumbers) {
      actionRoundNumbers.set(
        actionRecord.id,
        engine.getActiveRoundNumberForPlayer(player.enginePlayerId),
      );
    }
    engine.execute({
      ...actionRecord.payload,
      playerId: player.enginePlayerId,
    });
    engine.drainEvents();
  }

  if (
    snapshot &&
    !samePersistedEngineState(snapshot.state, engine.getPublicState())
  ) {
    throw new Error(
      'El estado recuperado no coincide con el último snapshot persistido.',
    );
  }
  return engine;
}

async function synchronizePersistedActionRounds(
  actionRoundNumbers,
  roundsByNumber,
  transaction,
) {
  for (const [actionId, roundNumber] of actionRoundNumbers) {
    const round = roundsByNumber.get(roundNumber);
    if (!round) {
      throw new Error(
        'A persisted action cannot resolve its historical round.',
      );
    }
    await MatchAction.update(
      { matchRoundId: round.id },
      { where: { id: actionId }, transaction },
    );
  }
}

async function persistDomainEvents({
  matchId,
  matchActionId = null,
  stateVersion,
  events,
  transaction,
}) {
  if (events.length === 0) return;

  const lastSequenceNumber =
    (await MatchEvent.max('sequenceNumber', {
      where: { matchId },
      transaction,
    })) ?? 0;

  await MatchEvent.bulkCreate(
    events.map((event, index) => ({
      matchId,
      matchActionId,
      eventType: event.type,
      payload: event,
      sequenceNumber: lastSequenceNumber + index + 1,
      stateVersion,
    })),
    { transaction },
  );
}

export async function restoreActiveMatchRuntimes() {
  const matches = await Match.findAll({
    where: { status: MATCH_STATUSES.IN_PROGRESS },
    attributes: ['id'],
  });
  for (const match of matches) {
    try {
      const engine = await rebuildRuntime(match.id);
      runtimes.set(match.id, engine);
      unavailableRuntimes.delete(match.id);
      console.info(`Recovered match runtime ${match.id}.`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo recuperar la partida.';
      runtimes.delete(match.id);
      unavailableRuntimes.set(match.id, message);
      console.error(`Could not recover match runtime ${match.id}:`, message);
    }
  }
}

async function synchronizeProjection(
  match,
  engine,
  transaction,
  { resetTurnDeadlineForRoundNumber = null } = {},
) {
  const state = engine.getPublicState();
  const roundStates = engine.getRoundStates();
  const players = await MatchPlayer.findAll({
    where: { matchId: match.id },
    include: MATCH_PLAYER_ROSTER_INCLUDE,
    transaction,
  });
  const playerByEngineId = new Map(
    players.map((player) => [player.enginePlayerId, player]),
  );
  const teams = await MatchTeam.findAll({
    where: { matchId: match.id },
    transaction,
  });
  const teamByEngineId = new Map(
    teams.map((team) => [team.engineTeamId, team]),
  );
  for (const score of state.scores)
    await teamByEngineId
      .get(score.teamId)
      ?.update({ score: score.score }, { transaction });
  const roundsByNumber = new Map();
  for (const [index, round] of roundStates.entries()) {
    const roundNumber = index + 1;
    const values = {
      mode: round.mode,
      status: round.status,
      manoPlayerId: playerByEngineId.get(round.manoPlayerId)?.id,
      dealerPlayerId: playerByEngineId.get(state.dealerPlayerId)?.id,
      winningTeamId: round.winnerTeamId
        ? teamByEngineId.get(round.winnerTeamId)?.id
        : null,
      startedAt: round.status === 'waiting' ? null : new Date(),
      finishedAt: round.status === 'finished' ? new Date() : null,
    };
    if (!values.manoPlayerId || !values.dealerPlayerId)
      throw new Error('Match projection cannot resolve a player.');
    const existingRound = await MatchRound.findOne({
      where: { matchId: match.id, roundNumber },
      transaction,
    });
    const now = new Date();
    const shouldResetTurnDeadline =
      resetTurnDeadlineForRoundNumber === roundNumber || !existingRound;
    const turnDeadlineAt = isTurnPending(state, round)
      ? shouldResetTurnDeadline || !existingRound.turnDeadlineAt
        ? nextTurnDeadline(match, now)
        : existingRound.turnDeadlineAt
      : null;
    const timestamps = {
      startedAt: existingRound?.startedAt ?? now,
      finishedAt:
        round.status === 'finished' ? (existingRound?.finishedAt ?? now) : null,
      turnDeadlineAt,
    };
    const persistedRound = existingRound
      ? await existingRound.update(
          { ...values, ...timestamps },
          { transaction },
        )
      : await MatchRound.create(
          { matchId: match.id, roundNumber, ...values, ...timestamps },
          { transaction },
        );
    roundsByNumber.set(roundNumber, persistedRound);
  }
  const winner = state.winnerTeamId
    ? teamByEngineId.get(state.winnerTeamId)
    : null;
  await match.update(
    {
      status: state.status,
      winningTeamId: winner?.id ?? null,
      ...(
        state.status === MATCH_STATUSES.FINISHED ||
        state.status === MATCH_STATUSES.CANCELLED
          ? { finishedAt: new Date() }
          : {}
      ),
    },
    { transaction },
  );
  return { state, playerByEngineId, roundsByNumber };
}

async function privateState(matchId, userId) {
  const [match, matchPlayer, matchPlayers, eventSequence] = await Promise.all([
    Match.findByPk(matchId, {
      attributes: ['id', 'stateVersion', 'status', 'turnDurationSeconds'],
    }),
    MatchPlayer.findOne({ where: { matchId, userId } }),
    MatchPlayer.findAll({
      where: { matchId },
      include: MATCH_PLAYER_ROSTER_INCLUDE,
    }),
    getLastPersistedEventSequence(matchId),
  ]);
  if (!match) throw notFound('Match');
  if (!matchPlayer) throw forbidden();

  let engine = runtimes.get(matchId);
  if (!engine) {
    if (match.status === MATCH_STATUSES.IN_PROGRESS) getRuntime(matchId);

    engine = await rebuildRuntime(matchId);
    runtimes.set(matchId, engine);
    unavailableRuntimes.delete(matchId);
  }

  const turn = await turnMetadataForPlayer({
    match,
    engine,
    enginePlayerId: matchPlayer.enginePlayerId,
  });

  return toPrivateState({
    engine,
    enginePlayerId: matchPlayer.enginePlayerId,
    matchPlayers,
    stateVersion: match.stateVersion,
    eventSequence,
    turnDurationSeconds: turn.turnDurationSeconds,
    turnDeadlineAt: turn.turnDeadlineAt,
  });
}

export async function listRooms() {
  const visibleStatuses = [ROOM_STATUSES.WAITING, ROOM_STATUSES.PLAYING];
  if (process.env.NODE_ENV === 'development') {
    visibleStatuses.push(ROOM_STATUSES.CLOSED);
  }

  const rooms = await Room.findAll({
    where: {
      visibility: 'public',
      status: { [Op.in]: visibleStatuses },
    },
    include: [
      {
        model: RoomPlayer,
        as: 'players',
        include: [{ model: User, as: 'user', attributes: ['id', 'username'] }],
      },
      {
        model: Match,
        as: 'matches',
        attributes: ['id', 'status'],
        required: false,
      },
    ],
    order: [
      ['createdAt', 'DESC'],
      [{ model: RoomPlayer, as: 'players' }, 'seatPosition', 'ASC'],
    ],
  });

  return rooms.map((room) => {
    const serialized = room.toJSON();
    const matches = serialized.matches ?? [];
    const activeMatch = matches.find(
      (match) => match.status === MATCH_STATUSES.IN_PROGRESS,
    );
    const completedMatch = matches
      .filter(
        (match) =>
          match.status === MATCH_STATUSES.FINISHED ||
          match.status === MATCH_STATUSES.CANCELLED,
      )
      .sort((first, second) => second.id - first.id)[0];
    return {
      ...serialized,
      activeMatchId: activeMatch?.id ?? null,
      completedMatchId:
        serialized.status === ROOM_STATUSES.CLOSED
          ? (completedMatch?.id ?? null)
          : null,
    };
  });
}

export async function createRoom(ownerId, input) {
  const room = await sequelize.transaction(async (transaction) => {
    await ensureUserHasNoActiveMatch(ownerId, transaction);

    const room = await Room.create(
      { ...input, ownerId, code: randomUUID().replaceAll('-', '').slice(0, 8) },
      { transaction },
    );
    await RoomPlayer.create(
      {
        roomId: room.id,
        userId: ownerId,
        teamNumber: 1,
        seatPosition: 1,
        isReady: true,
      },
      { transaction },
    );
    return room;
  });

  emitLobbyChanged();
  return room;
}

export async function deleteRoomForDevelopment(roomId) {
  developmentOnly();

  const deletedMatchIds = await sequelize.transaction(async (transaction) => {
    const room = await Room.findByPk(roomId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!room) throw notFound('Room');

    const matches = await Match.findAll({
      where: { roomId },
      attributes: ['id'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    const matchIds = matches.map((match) => match.id);

    if (matchIds.length > 0) {
      const matchWhere = { matchId: { [Op.in]: matchIds } };

      await MatchEvent.destroy({ where: matchWhere, transaction });
      await MatchAction.destroy({ where: matchWhere, transaction });
      await MatchSnapshot.destroy({ where: matchWhere, transaction });
      await MatchRound.destroy({ where: matchWhere, transaction });
      await MatchPlayer.destroy({ where: matchWhere, transaction });
      await MatchTeam.destroy({ where: matchWhere, transaction });
      await Match.destroy({ where: { id: { [Op.in]: matchIds } }, transaction });
    }

    await RoomPlayer.destroy({ where: { roomId }, transaction });
    await room.destroy({ transaction });

    return matchIds;
  });

  for (const matchId of deletedMatchIds) {
    runtimes.delete(matchId);
    unavailableRuntimes.delete(matchId);
  }

  emitLobbyChanged();
}

async function startRoomInTransaction(room, players, stateUserId, transaction) {
  const users = await User.findAll({
    where: { id: players.map((player) => player.userId) },
    attributes: ['id', 'username'],
    transaction,
  });
  const userNamesById = new Map(
    users.map((user) => [user.id, user.username]),
  );
  if (userNamesById.size !== players.length) {
    throw new Error('The room roster has an unavailable user.');
  }

  const match = await Match.create(
    {
      engineMatchId: randomUUID(),
      stateVersion: 1,
      engineSeed: randomInt(1, 2147483647),
      turnDurationSeconds: roomTurnDurationSeconds(room),
      roomId: room.id,
      status: MATCH_STATUSES.IN_PROGRESS,
      playerCount: room.maxPlayers,
      targetScore: room.targetScore,
      florEnabled: room.florEnabled,
      puntaYHachaEnabled: room.puntaYHachaEnabled,
      startedAt: new Date(),
    },
    { transaction },
  );
  const teamOne = await MatchTeam.create(
    { matchId: match.id, engineTeamId: 'team:1', teamNumber: 1 },
    { transaction },
  );
  const teamTwo = await MatchTeam.create(
    { matchId: match.id, engineTeamId: 'team:2', teamNumber: 2 },
    { transaction },
  );
  const matchPlayers = [];
  for (const player of players) {
    const displayName = userNamesById.get(player.userId);
    if (!displayName) throw new Error('The room roster has an invalid user.');

    matchPlayers.push(
      await MatchPlayer.create(
        {
          matchId: match.id,
          matchTeamId: player.teamNumber === 1 ? teamOne.id : teamTwo.id,
          userId: player.userId,
          displayName,
          enginePlayerId: enginePlayerId(player.userId),
          seatPosition: player.seatPosition,
        },
        { transaction },
      ),
    );
  }
  const engine = createEngine(match, [teamOne, teamTwo], matchPlayers, {
    retainInitialEvents: true,
  });
  const initialEvents = engine.drainEvents();
  const { state, roundsByNumber } = await synchronizeProjection(
    match,
    engine,
    transaction,
  );
  const turn = await turnMetadataForPlayer({
    match,
    engine,
    enginePlayerId: enginePlayerId(stateUserId),
    transaction,
    roundsByNumber,
  });
  await MatchSnapshot.create(
    {
      matchId: match.id,
      version: 1,
      engineVersion: '0.1.0',
      sequenceNumber: 0,
      state,
    },
    { transaction },
  );
  await persistDomainEvents({
    matchId: match.id,
    stateVersion: match.stateVersion,
    events: initialEvents,
    transaction,
  });
  const eventSequence = await getLastPersistedEventSequence(
    match.id,
    transaction,
  );
  await room.update({ status: ROOM_STATUSES.PLAYING }, { transaction });

  return {
    matchId: match.id,
    state: toPrivateState({
      engine,
      enginePlayerId: enginePlayerId(stateUserId),
      matchPlayers,
      stateVersion: match.stateVersion,
      eventSequence,
      turnDurationSeconds: turn.turnDurationSeconds,
      turnDeadlineAt: turn.turnDeadlineAt,
    }),
    engine,
    participantUserIds: players.map((player) => player.userId),
  };
}

function publishStartedMatch(started) {
  runtimes.set(started.matchId, started.engine);
  unavailableRuntimes.delete(started.matchId);

  emitMatchStarted({
    matchId: started.matchId,
    participantUserIds: started.participantUserIds,
    stateVersion: started.state.stateVersion,
    eventSequence: started.state.eventSequence,
  });
  emitLobbyChanged();

  return { matchId: started.matchId, state: started.state };
}

export async function joinRoom(roomId, userId) {
  const result = await sequelize.transaction(async (transaction) => {
    const room = await Room.findByPk(roomId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!room) throw notFound('Room');

    const existing = await RoomPlayer.findOne({
      where: { roomId, userId },
      transaction,
    });
    if (existing) {
      if (room.status === ROOM_STATUSES.WAITING) return { room, started: null };

      if (room.status === ROOM_STATUSES.PLAYING) {
        const match = await Match.findOne({
          where: { roomId, status: MATCH_STATUSES.IN_PROGRESS },
          transaction,
        });
        if (!match) {
          throw conflict('This room has no active match.');
        }
        return { room, started: null, existingMatchId: match.id };
      }

      throw conflict('This room is no longer accepting players.');
    }

    if (room.status !== ROOM_STATUSES.WAITING)
      throw conflict('This room is no longer accepting players.');

    await ensureUserHasNoActiveMatch(userId, transaction);

    const count = await RoomPlayer.count({ where: { roomId }, transaction });
    if (count >= room.maxPlayers) throw conflict('This room is full.');

    await RoomPlayer.create(
      {
        roomId,
        userId,
        seatPosition: count + 1,
        teamNumber: count % 2 === 0 ? 1 : 2,
        isReady: true,
      },
      { transaction },
    );

    const playerCount = count + 1;
    if (playerCount !== room.maxPlayers) {
      return { room, started: null, lobbyChanged: true };
    }

    const players = await RoomPlayer.findAll({
      where: { roomId },
      order: [['seatPosition', 'ASC']],
      transaction,
    });
    const started = await startRoomInTransaction(
      room,
      players,
      userId,
      transaction,
    );
    return { room, started };
  });

  if (result.started) {
    return { room: result.room, match: publishStartedMatch(result.started) };
  }

  if (result.lobbyChanged) {
    emitLobbyChanged();
  }

  if (result.existingMatchId) {
    return {
      room: result.room,
      match: {
        matchId: result.existingMatchId,
        state: await privateState(result.existingMatchId, userId),
      },
    };
  }

  return { room: result.room };
}

export async function startRoom(roomId, ownerId) {
  const started = await sequelize.transaction(async (transaction) => {
    const room = await Room.findByPk(roomId, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!room) throw notFound('Room');
    if (room.ownerId !== ownerId) throw forbidden();
    if (room.status !== ROOM_STATUSES.WAITING)
      throw conflict('This room has already started.');

    await ensureUserHasNoActiveMatch(ownerId, transaction);

    const players = await RoomPlayer.findAll({
      where: { roomId },
      order: [['seatPosition', 'ASC']],
      transaction,
    });
    if (players.length !== room.maxPlayers)
      throw conflict('The room needs all seats occupied before starting.');

    return startRoomInTransaction(room, players, ownerId, transaction);
  });

  return publishStartedMatch(started);
}

export async function getMatchState(matchId, userId) {
  return privateState(matchId, userId);
}

export async function listMatchEvents(matchId, userId, afterSequence = 0) {
  return sequelize.transaction(
    { isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ },
    async (transaction) => {
      const match = await Match.findByPk(matchId, {
        attributes: ['id'],
        transaction,
      });
      if (!match) throw notFound('Match');

      const matchPlayer = await MatchPlayer.findOne({
        where: { matchId, userId },
        attributes: ['id'],
        transaction,
      });
      if (!matchPlayer) throw forbidden();

      const events = await MatchEvent.findAll({
        where: {
          matchId,
          sequenceNumber: { [Op.gt]: afterSequence },
        },
        attributes: ['eventType', 'payload', 'sequenceNumber', 'stateVersion'],
        order: [['sequenceNumber', 'ASC']],
        transaction,
      });
      const eventSequence = await getLastPersistedEventSequence(
        matchId,
        transaction,
      );

      return {
        events: events.map(projectMatchEvent),
        eventSequence,
      };
    },
  );
}

export async function executeAction(
  matchId,
  userId,
  { clientActionId, expectedVersion, action },
) {
  return enqueueMatchCommand(matchId, async () => {
    let confirmed;

    try {
      confirmed = await sequelize.transaction(async (transaction) => {
        const match = await Match.findByPk(matchId, {
          transaction,
          lock: transaction.LOCK.UPDATE,
        });
        if (!match) throw notFound('Match');

        const idempotency = await findConfirmedClientAction(
          matchId,
          userId,
          clientActionId,
          action,
          transaction,
          match,
        );
        if (idempotency.confirmed) return idempotency.confirmed;

        const { matchPlayer } = idempotency;
        if (match.stateVersion !== expectedVersion) {
          throw stateVersionConflict(expectedVersion, match.stateVersion);
        }

        // The candidate is rebuilt from the last committed action log while the
        // match row is locked. The shared cache is untouched until commit.
        const actionRoundNumbers = new Map();
        const engine = await rebuildRuntime(
          matchId,
          transaction,
          match,
          actionRoundNumbers,
        );
        const serverAction = {
          ...action,
          playerId: matchPlayer.enginePlayerId,
        };
        const activeRoundNumber = engine.getActiveRoundNumberForPlayer(
          matchPlayer.enginePlayerId,
        );
        try {
          engine.execute(serverAction);
        } catch (error) {
          throw new AppError(
            error instanceof Error
              ? error.message
              : 'The game action is invalid.',
            400,
            'INVALID_GAME_ACTION',
          );
        }
        const domainEvents = engine.drainEvents();

        const sequenceNumber =
          ((await MatchAction.max('sequenceNumber', {
            where: { matchId },
            transaction,
          })) ?? 0) + 1;
        const nextStateVersion = match.stateVersion + 1;
        const { state, roundsByNumber } = await synchronizeProjection(
          match,
          engine,
          transaction,
          { resetTurnDeadlineForRoundNumber: activeRoundNumber },
        );
        // Match completion and room closure are one authoritative transition.
        // The room is closed before the transaction commits, while match history,
        // snapshot, events, and state version are persisted in this same unit.
        const roomClosed = await closeRoomForTerminalMatch(match, transaction);
        await synchronizePersistedActionRounds(
          actionRoundNumbers,
          roundsByNumber,
          transaction,
        );
        const round = roundsByNumber.get(activeRoundNumber);
        if (!round) throw new Error('The match has no persisted round.');

        const persistedAction = await MatchAction.create(
          {
            matchId,
            matchRoundId: round.id,
            matchPlayerId: matchPlayer.id,
            actionType: action.type,
            payload: action,
            sequenceNumber,
            clientActionId,
          },
          { transaction },
        );
        await persistDomainEvents({
          matchId,
          matchActionId: persistedAction.id,
          stateVersion: nextStateVersion,
          events: domainEvents,
          transaction,
        });
        await MatchSnapshot.create(
          {
            matchId,
            version: nextStateVersion,
            engineVersion: '0.1.0',
            sequenceNumber,
            state,
          },
          { transaction },
        );
        await match.update({ stateVersion: nextStateVersion }, { transaction });

        const participants = await MatchPlayer.findAll({
          where: { matchId },
          include: MATCH_PLAYER_ROSTER_INCLUDE,
          transaction,
        });
        const turn = await turnMetadataForPlayer({
          match,
          engine,
          enginePlayerId: matchPlayer.enginePlayerId,
          transaction,
          roundsByNumber,
        });

        return {
          engine,
          enginePlayerId: matchPlayer.enginePlayerId,
          matchPlayers: participants,
          stateVersion: nextStateVersion,
          eventSequence: await getLastPersistedEventSequence(
            matchId,
            transaction,
          ),
          turnDurationSeconds: turn.turnDurationSeconds,
          turnDeadlineAt: turn.turnDeadlineAt,
          participantUserIds: participants.map((participant) => participant.userId),
          lobbyChanged: roomClosed,
        };
      });
    } catch (error) {
      if (!isUniqueConstraintError(error)) throw error;

      confirmed = await recoverUniqueClientAction(
        matchId,
        userId,
        clientActionId,
        action,
      );
      if (!confirmed) throw error;
    }

    // A failed transaction never reaches this point, so the cached runtime
    // always represents a database-confirmed match state.
    const state = publishConfirmedRuntime(matchId, confirmed);
    if (confirmed.lobbyChanged) emitLobbyChanged();

    return state;
  });
}

export async function getRoom(roomId) {
  const room = await Room.findByPk(roomId, {
    include: [
      {
        model: RoomPlayer,
        as: 'players',
        include: [{ model: User, as: 'user', attributes: ['id', 'username'] }],
      },
    ],
    order: [[{ model: RoomPlayer, as: 'players' }, 'seatPosition', 'ASC']],
  });
  if (!room) throw notFound('Room');
  return room;
}
