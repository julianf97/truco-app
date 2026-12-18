import { randomUUID } from 'node:crypto';
import { Match as EngineMatch, Player, Team } from '@truco/game-engine';
import { MATCH_STATUSES, ROOM_STATUSES } from '../constants/constants.js';
import AppError from '../errors/app-error.js';
import { Match, MatchAction, MatchPlayer, MatchRound, MatchSnapshot, MatchTeam, Room, RoomPlayer, User } from '../models/index.js';
import { sequelize } from '../db/index.js';

const runtimes = new Map();
const enginePlayerId = (userId) => `user:${userId}`;
const engineMatchId = (matchId) => `match:${matchId}`;

function notFound(resource) { return new AppError(`${resource} was not found.`, 404, 'RESOURCE_NOT_FOUND'); }
function forbidden() { return new AppError('You are not allowed to access this resource.', 403, 'FORBIDDEN'); }
function conflict(message) { return new AppError(message, 409, 'MATCH_CONFLICT'); }

function createEngine(matchId, room, roomPlayers) {
  const teamOne = new Team('team:1', 'Equipo 1');
  const teamTwo = new Team('team:2', 'Equipo 2');
  for (const participation of roomPlayers) {
    const player = new Player(enginePlayerId(participation.userId), participation.user.username);
    (participation.teamNumber === 1 ? teamOne : teamTwo).addPlayer(player);
  }
  const engine = new EngineMatch(engineMatchId(matchId), teamOne, teamTwo, {
    targetScore: room.targetScore,
    florEnabled: room.florEnabled,
    puntaYHachaEnabled: room.puntaYHachaEnabled,
  });
  engine.start();
  engine.drainEvents();
  return engine;
}

async function synchronizeProjection(match, engine, transaction) {
  const state = engine.getPublicState();
  const players = await MatchPlayer.findAll({ where: { matchId: match.id }, transaction });
  const playerByEngineId = new Map(players.map((player) => [player.enginePlayerId, player]));
  const teams = await MatchTeam.findAll({ where: { matchId: match.id }, transaction });
  const teamByEngineId = new Map(teams.map((team) => [team.engineTeamId, team]));
  for (const score of state.scores) await teamByEngineId.get(score.teamId)?.update({ score: score.score }, { transaction });
  for (const [index, round] of state.rounds.entries()) {
    const values = {
      mode: round.mode,
      status: round.status,
      manoPlayerId: playerByEngineId.get(round.manoPlayerId)?.id,
      dealerPlayerId: playerByEngineId.get(state.dealerPlayerId)?.id,
      winningTeamId: round.winnerTeamId ? teamByEngineId.get(round.winnerTeamId)?.id : null,
      startedAt: round.status === 'waiting' ? null : new Date(),
      finishedAt: round.status === 'finished' ? new Date() : null,
    };
    if (!values.manoPlayerId || !values.dealerPlayerId) throw new Error('Match projection cannot resolve a player.');
    await MatchRound.upsert({ matchId: match.id, roundNumber: index + 1, ...values }, { transaction });
  }
  const winner = state.winnerTeamId ? teamByEngineId.get(state.winnerTeamId) : null;
  await match.update({ status: state.status, winningTeamId: winner?.id ?? null, ...(state.status === MATCH_STATUSES.FINISHED ? { finishedAt: new Date() } : {}) }, { transaction });
  return { state, playerByEngineId };
}

async function privateState(matchId, userId) {
  const matchPlayer = await MatchPlayer.findOne({ where: { matchId, userId } });
  if (!matchPlayer) throw forbidden();
  const engine = runtimes.get(matchId);
  if (!engine) throw new AppError('This development match must be resumed while its server is running.', 409, 'MATCH_RUNTIME_UNAVAILABLE');
  return engine.getPrivateState(matchPlayer.enginePlayerId);
}

export async function createRoom(ownerId, input) {
  return sequelize.transaction(async (transaction) => {
    const room = await Room.create({ ...input, ownerId, code: randomUUID().replaceAll('-', '').slice(0, 8) }, { transaction });
    await RoomPlayer.create({ roomId: room.id, userId: ownerId, teamNumber: 1, seatPosition: 1, isReady: true }, { transaction });
    return room;
  });
}

export async function joinRoom(roomId, userId) {
  return sequelize.transaction(async (transaction) => {
    const room = await Room.findByPk(roomId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!room) throw notFound('Room');
    if (room.status !== ROOM_STATUSES.WAITING) throw conflict('This room is no longer accepting players.');
    const existing = await RoomPlayer.findOne({ where: { roomId, userId }, transaction });
    if (existing) return room;
    const count = await RoomPlayer.count({ where: { roomId }, transaction });
    if (count >= room.maxPlayers) throw conflict('This room is full.');
    await RoomPlayer.create({ roomId, userId, seatPosition: count + 1, teamNumber: count % 2 === 0 ? 1 : 2, isReady: true }, { transaction });
    return room;
  });
}

export async function startRoom(roomId, ownerId) {
  const created = await sequelize.transaction(async (transaction) => {
    const room = await Room.findByPk(roomId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!room) throw notFound('Room');
    if (room.ownerId !== ownerId) throw forbidden();
    if (room.status !== ROOM_STATUSES.WAITING) throw conflict('This room has already started.');
    const players = await RoomPlayer.findAll({ where: { roomId }, include: [{ model: User, as: 'user', attributes: ['id', 'username'] }], order: [['seatPosition', 'ASC']], transaction });
    if (players.length !== room.maxPlayers) throw conflict('The room needs all seats occupied before starting.');
    const match = await Match.create({ engineMatchId: randomUUID(), roomId: room.id, status: MATCH_STATUSES.IN_PROGRESS, playerCount: room.maxPlayers, targetScore: room.targetScore, florEnabled: room.florEnabled, puntaYHachaEnabled: room.puntaYHachaEnabled, startedAt: new Date() }, { transaction });
    const [teamOne, teamTwo] = await Promise.all([MatchTeam.create({ matchId: match.id, engineTeamId: 'team:1', teamNumber: 1 }, { transaction }), MatchTeam.create({ matchId: match.id, engineTeamId: 'team:2', teamNumber: 2 }, { transaction })]);
    await Promise.all(players.map((player) => MatchPlayer.create({ matchId: match.id, matchTeamId: player.teamNumber === 1 ? teamOne.id : teamTwo.id, userId: player.userId, enginePlayerId: enginePlayerId(player.userId), seatPosition: player.seatPosition }, { transaction })));
    const engine = createEngine(match.id, room, players);
    const { state } = await synchronizeProjection(match, engine, transaction);
    await MatchSnapshot.create({ matchId: match.id, version: 1, engineVersion: '0.1.0', sequenceNumber: 0, state }, { transaction });
    await room.update({ status: ROOM_STATUSES.PLAYING }, { transaction });
    return { matchId: match.id, state: engine.getPrivateState(enginePlayerId(ownerId)), engine };
  });
  runtimes.set(created.matchId, created.engine);
  return { matchId: created.matchId, state: created.state };
}

export async function getMatchState(matchId, userId) { return privateState(matchId, userId); }

export async function executeAction(matchId, userId, { clientActionId, action }) {
  const existing = await MatchAction.findOne({ where: { matchId, clientActionId } });
  if (existing) return privateState(matchId, userId);
  const matchPlayer = await MatchPlayer.findOne({ where: { matchId, userId } });
  if (!matchPlayer) throw forbidden();
  const engine = runtimes.get(matchId);
  if (!engine) throw new AppError('This development match must be resumed while its server is running.', 409, 'MATCH_RUNTIME_UNAVAILABLE');
  const serverAction = { ...action, playerId: matchPlayer.enginePlayerId };
  try {
    engine.execute(serverAction);
  } catch (error) {
    throw new AppError(error instanceof Error ? error.message : 'The game action is invalid.', 400, 'INVALID_GAME_ACTION');
  }
  engine.drainEvents();
  await sequelize.transaction(async (transaction) => {
    const match = await Match.findByPk(matchId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!match) throw notFound('Match');
    const sequenceNumber = (await MatchAction.max('sequenceNumber', { where: { matchId }, transaction }) ?? 0) + 1;
    const { state } = await synchronizeProjection(match, engine, transaction);
    const round = await MatchRound.findOne({ where: { matchId, status: 'playing' }, order: [['roundNumber', 'DESC']], transaction }) ?? await MatchRound.findOne({ where: { matchId }, order: [['roundNumber', 'DESC']], transaction });
    await MatchAction.create({ matchId, matchRoundId: round.id, matchPlayerId: matchPlayer.id, actionType: action.type, payload: action, sequenceNumber, clientActionId }, { transaction });
    await MatchSnapshot.create({ matchId, version: sequenceNumber + 1, engineVersion: '0.1.0', sequenceNumber, state }, { transaction });
  });
  return privateState(matchId, userId);
}

export async function getRoom(roomId) {
  const room = await Room.findByPk(roomId, { include: [{ model: RoomPlayer, as: 'players', include: [{ model: User, as: 'user', attributes: ['id', 'username'] }] }], order: [[{ model: RoomPlayer, as: 'players' }, 'seatPosition', 'ASC']] });
  if (!room) throw notFound('Room');
  return room;
}
