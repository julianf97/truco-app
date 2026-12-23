import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Match as EngineMatch, Player, Team } from '@truco/game-engine';

let fixture;

const Match = {
  findByPk: jest.fn(async () => fixture.match),
};
const MatchAction = {
  create: jest.fn(async (values) => {
    const action = { id: fixture.actions.length + 1, ...values };
    fixture.actions.push(action);

    return action;
  }),
  findAll: jest.fn(async () => fixture.actions),
  findOne: jest.fn(async ({ where: { clientActionId } }) =>
    fixture.actions.find((action) => action.clientActionId === clientActionId),
  ),
  max: jest.fn(async () =>
    fixture.actions.length === 0
      ? null
      : Math.max(...fixture.actions.map((action) => action.sequenceNumber)),
  ),
  update: jest.fn(async (values, { where: { id } }) => {
    const action = fixture.actions.find((item) => item.id === id);
    if (action) Object.assign(action, values);

    return [action ? 1 : 0];
  }),
};
const MatchEvent = {
  bulkCreate: jest.fn(async (values) => {
    fixture.events.push(...values);
    return values;
  }),
  max: jest.fn(async () =>
    fixture.events.length === 0
      ? null
      : Math.max(...fixture.events.map((event) => event.sequenceNumber)),
  ),
};
const MatchPlayer = {
  findAll: jest.fn(async () => fixture.matchPlayers),
  findOne: jest.fn(async ({ where: { matchId, userId } }) =>
    fixture.matchPlayers.find(
      (player) => player.matchId === matchId && player.userId === userId,
    ),
  ),
};
function createRoundRecord(values) {
  const record = {
    id: fixture.nextRoundId++,
    ...values,
  };
  record.update = jest.fn(async (updates) => {
    Object.assign(record, updates);

    return record;
  });

  return record;
}

const MatchRound = {
  findOne: jest.fn(async ({ where = {}, order = [] }) => {
    let rounds = fixture.rounds.filter((round) =>
      Object.entries(where).every(([key, value]) => round[key] === value),
    );

    if (order[0]?.[0] === 'roundNumber' && order[0]?.[1] === 'DESC') {
      rounds = rounds.sort((first, second) =>
        second.roundNumber - first.roundNumber,
      );
    }

    return rounds[0] ?? null;
  }),
  create: jest.fn(async (values) => {
    const round = createRoundRecord(values);
    fixture.rounds.push(round);

    return round;
  }),
};
const MatchSnapshot = {
  create: jest.fn(async (values) => {
    fixture.snapshots.push(values);
    fixture.snapshot = { state: values.state };

    return values;
  }),
  scope: jest.fn(() => ({
    findOne: jest.fn(async () => fixture.snapshot),
  })),
};
const MatchTeam = {
  findAll: jest.fn(async () => fixture.matchTeams),
};
const Room = {
  findByPk: jest.fn(async () => fixture.room),
};
const RoomPlayer = {
  findAll: jest.fn(async () => fixture.roomPlayers),
};

const transaction = { LOCK: { UPDATE: 'UPDATE' } };
const sequelize = {
  transaction: jest.fn(async (callback) => callback(transaction)),
};

jest.unstable_mockModule('../../src/models/index.js', () => ({
  Match,
  MatchAction,
  MatchEvent,
  MatchPlayer,
  MatchRound,
  MatchSnapshot,
  MatchTeam,
  Room,
  RoomPlayer,
  User: {},
}));
jest.unstable_mockModule('../../src/db/index.js', () => ({ sequelize }));

const { executeAction } = await import('../../src/services/match-service.js');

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

function createEngine(seed) {
  const teamOne = new Team('team:1', 'Equipo 1');
  const teamTwo = new Team('team:2', 'Equipo 2');

  teamOne.addPlayer(new Player('user:1', 'Uno'));
  teamTwo.addPlayer(new Player('user:2', 'Dos'));

  const engine = new EngineMatch('match:1', teamOne, teamTwo, {
    targetScore: 15,
    florEnabled: false,
    puntaYHachaEnabled: false,
    random: createSeededRandom(seed),
  });
  engine.start();
  engine.drainEvents();

  return engine;
}

function availableFold(engine) {
  const action = ['user:1', 'user:2']
    .flatMap((playerId) => engine.getPrivateState(playerId).availableActions)
    .find((candidate) => candidate.type === 'FOLD');

  if (!action) throw new Error('The round-history fixture requires FOLD.');

  const { playerId, ...payload } = action;

  return {
    userId: Number(playerId.replace('user:', '')),
    payload,
  };
}

function createFixture() {
  const engineSeed = 123;
  const engine = createEngine(engineSeed);
  const firstFold = availableFold(engine);

  engine.execute({ ...firstFold.payload, playerId: `user:${firstFold.userId}` });
  engine.drainEvents();

  const secondFold = availableFold(engine);

  fixture = {
    match: {
      id: 1,
      roomId: 1,
      status: 'in_progress',
      stateVersion: 1,
      engineSeed,
      playerCount: 2,
      targetScore: 15,
      florEnabled: false,
      puntaYHachaEnabled: false,
      update: jest.fn(async (values) => Object.assign(fixture.match, values)),
    },
    room: {
      id: 1,
      targetScore: 15,
      florEnabled: false,
      puntaYHachaEnabled: false,
    },
    roomPlayers: [
      {
        userId: 1,
        teamNumber: 1,
        seatPosition: 1,
        user: { id: 1, username: 'Uno' },
      },
      {
        userId: 2,
        teamNumber: 2,
        seatPosition: 2,
        user: { id: 2, username: 'Dos' },
      },
    ],
    matchPlayers: [
      {
        id: 1,
        matchId: 1,
        matchTeamId: 1,
        userId: 1,
        enginePlayerId: 'user:1',
        seatPosition: 1,
      },
      {
        id: 2,
        matchId: 1,
        matchTeamId: 2,
        userId: 2,
        enginePlayerId: 'user:2',
        seatPosition: 2,
      },
    ],
    matchTeams: [
      { id: 1, teamNumber: 1, engineTeamId: 'team:1', update: jest.fn() },
      { id: 2, teamNumber: 2, engineTeamId: 'team:2', update: jest.fn() },
    ],
    actions: [],
    rounds: [],
    nextRoundId: 1,
    snapshot: null,
    snapshots: [],
    events: [],
    commands: [
      {
        userId: firstFold.userId,
        command: {
          clientActionId: 'a8ad6e2a-7d5d-4e16-b6e2-fc067e9f8656',
          expectedVersion: 1,
          action: firstFold.payload,
        },
      },
      {
        userId: secondFold.userId,
        command: {
          clientActionId: 'cd5bbf68-f9e5-4c33-b1e0-7c76570dc239',
          expectedVersion: 2,
          action: secondFold.payload,
        },
      },
    ],
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('match round history persistence', () => {
  test('keeps completed rounds and links each action to the round active when it was played', async () => {
    createFixture();

    for (const { userId, command } of fixture.commands) {
      await executeAction(1, userId, command);
    }

    expect(fixture.rounds).toEqual([
      expect.objectContaining({ id: 1, roundNumber: 1, status: 'finished' }),
      expect.objectContaining({ id: 2, roundNumber: 2, status: 'finished' }),
      expect.objectContaining({ id: 3, roundNumber: 3, status: 'playing' }),
    ]);
    expect(fixture.actions).toEqual([
      expect.objectContaining({ sequenceNumber: 1, matchRoundId: 1 }),
      expect.objectContaining({ sequenceNumber: 2, matchRoundId: 2 }),
    ]);
    expect(MatchAction.update).toHaveBeenCalledWith(
      { matchRoundId: 1 },
      expect.objectContaining({ where: { id: 1 } }),
    );
    expect(fixture.snapshots).toEqual([
      expect.objectContaining({ version: 2, sequenceNumber: 1 }),
      expect.objectContaining({ version: 3, sequenceNumber: 2 }),
    ]);
    expect(fixture.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: 'PLAYER_FOLDED',
          matchActionId: 1,
          stateVersion: 2,
        }),
        expect.objectContaining({
          eventType: 'ROUND_FINISHED',
          matchActionId: 1,
          stateVersion: 2,
        }),
        expect.objectContaining({
          eventType: 'PLAYER_FOLDED',
          matchActionId: 2,
          stateVersion: 3,
        }),
      ]),
    );
    expect(fixture.events.map((event) => event.sequenceNumber)).toEqual(
      [...fixture.events.keys()].map((index) => index + 1),
    );
  });
});


