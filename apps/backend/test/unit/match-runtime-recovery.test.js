import { describe, expect, jest, test } from '@jest/globals';
import { Match as EngineMatch, Player, Team } from '@truco/game-engine';

let fixture;

const Match = {
  findAll: jest.fn(async () => [{ id: fixture.match.id }]),
  findByPk: jest.fn(async () => fixture.match),
};
const MatchAction = {
  findAll: jest.fn(async () => fixture.actions),
};
const MatchPlayer = {
  findAll: jest.fn(async () => fixture.matchPlayers),
  findOne: jest.fn(async ({ where: { userId } }) =>
    fixture.matchPlayers.find((player) => player.userId === userId),
  ),
};
const MatchSnapshot = {
  scope: jest.fn(() => ({
    findOne: jest.fn(async () => fixture.snapshot),
  })),
};
const MatchTeam = {
  findAll: jest.fn(async () => fixture.matchTeams),
};
const Room = {
  findByPk: jest.fn(() => {
    throw new Error('Runtime recovery must not read the room.');
  }),
};
const RoomPlayer = {
  findAll: jest.fn(() => {
    throw new Error('Runtime recovery must not read room players.');
  }),
};

jest.unstable_mockModule('../../src/models/index.js', () => ({
  Match,
  MatchAction,
  MatchEvent: {
    max: jest.fn(async () => 0),
  },
  MatchPlayer,
  MatchRound: {
    findOne: jest.fn(async () => null),
  },
  MatchSnapshot,
  MatchTeam,
  Room,
  RoomPlayer,
  User: {},
}));
jest.unstable_mockModule('../../src/db/index.js', () => ({
  sequelize: {},
}));

const { getMatchState, restoreActiveMatchRuntimes } =
  await import('../../src/services/match-service.js');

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

function playerIds(playersPerTeam) {
  return Array.from(
    { length: playersPerTeam * 2 },
    (_, index) => `user:${index + 1}`,
  );
}

function createEngine({ seed, florEnabled = false, playersPerTeam = 1 }) {
  const teamOne = new Team('team:1', 'Equipo 1');
  const teamTwo = new Team('team:2', 'Equipo 2');

  for (let index = 0; index < playersPerTeam; index += 1) {
    teamOne.addPlayer(new Player(`user:${index * 2 + 1}`, `Uno ${index + 1}`));
    teamTwo.addPlayer(new Player(`user:${index * 2 + 2}`, `Dos ${index + 1}`));
  }

  const engine = new EngineMatch('match:1', teamOne, teamTwo, {
    targetScore: 15,
    florEnabled,
    puntaYHachaEnabled: false,
    random: createSeededRandom(seed),
  });

  engine.start();
  engine.drainEvents();

  return engine;
}

function executeAvailableAction(
  engine,
  type,
  matcher = () => true,
  playersPerTeam = 1,
) {
  const action = playerIds(playersPerTeam)
    .flatMap((playerId) => engine.getPrivateState(playerId).availableActions)
    .find((candidate) => candidate.type === type && matcher(candidate));

  if (!action) {
    throw new Error(`No ${type} action is available for the recovery fixture.`);
  }

  engine.execute(action);
  engine.drainEvents();

  const { playerId, ...payload } = action;

  return {
    matchPlayerId: Number(playerId.replace('user:', '')),
    actionType: payload.type,
    payload,
  };
}

function buildRecoveryCases() {
  const cases = [];
  const addCase = (name, options, steps) => {
    const engine = createEngine(options);
    const actions = [];

    for (const step of steps) {
      actions.push(step(engine));
      cases.push({
        name: `${name}: recovers after ${actions.at(-1).actionType}`,
        options,
        actions: [...actions],
        expectedPublicState: engine.getPublicState(),
        expectedPrivateState: {
          ...engine.getPrivateState('user:1'),
          players: playerIds(options.playersPerTeam ?? 1).map(
            (playerId, index) => ({
              id: playerId,
              username: `Jugador ${index + 1}`,
              seatPosition: index + 1,
              teamId: index % 2 === 0 ? 'team:1' : 'team:2',
            }),
          ),
        },
      });
    }
  };

  addCase('card play', { seed: 123 }, [
    (engine) => executeAvailableAction(engine, 'PLAY_CARD'),
  ]);
  addCase('pending truco', { seed: 123 }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_TRUCO',
        (action) => action.call === 'truco',
      ),
  ]);
  addCase('accepted truco', { seed: 123 }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_TRUCO',
        (action) => action.call === 'truco',
      ),
    (engine) =>
      executeAvailableAction(
        engine,
        'RESPOND_TRUCO',
        (action) => action.response === 'quiero',
      ),
  ]);
  addCase('pending envido', { seed: 123 }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_ENVIDO',
        (action) => action.call === 'envido',
      ),
  ]);
  addCase('accepted envido', { seed: 123 }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_ENVIDO',
        (action) => action.call === 'envido',
      ),
    (engine) =>
      executeAvailableAction(
        engine,
        'RESPOND_ENVIDO',
        (action) => action.response === 'quiero',
      ),
  ]);
  addCase('pending flor', { seed: 240, florEnabled: true }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_FLOR',
        (action) => action.call === 'flor' && action.playerId === 'user:1',
      ),
  ]);
  addCase('accepted contraflor', { seed: 240, florEnabled: true }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_FLOR',
        (action) => action.call === 'flor' && action.playerId === 'user:1',
      ),
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_FLOR',
        (action) => action.call === 'flor' && action.playerId === 'user:2',
      ),
    (engine) =>
      executeAvailableAction(
        engine,
        'CALL_FLOR',
        (action) =>
          action.call === 'contraflor' && action.playerId === 'user:2',
      ),
    (engine) =>
      executeAvailableAction(
        engine,
        'RESPOND_FLOR',
        (action) => action.response === 'quiero',
      ),
  ]);
  addCase('fold', { seed: 123 }, [
    (engine) => executeAvailableAction(engine, 'FOLD'),
  ]);
  addCase('2 vs 2 fold', { seed: 123, playersPerTeam: 2 }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'FOLD',
        (action) => action.playerId === 'user:1',
        2,
      ),
  ]);
  addCase('3 vs 3 fold', { seed: 123, playersPerTeam: 3 }, [
    (engine) =>
      executeAvailableAction(
        engine,
        'FOLD',
        (action) => action.playerId === 'user:1',
        3,
      ),
  ]);

  return cases;
}

function normalizeJsonb(value) {
  if (Array.isArray(value)) return value.map(normalizeJsonb);

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, normalizeJsonb(value[key])]),
    );
  }

  return value;
}

function setFixture(recoveryCase) {
  const playersPerTeam = recoveryCase.options.playersPerTeam ?? 1;
  const matchPlayers = Array.from(
    { length: playersPerTeam * 2 },
    (_, index) => {
      const userId = index + 1;
      const teamNumber = userId % 2 === 1 ? 1 : 2;

      return {
        id: userId,
        matchId: 1,
        matchTeamId: teamNumber,
        userId,
        displayName: `Jugador ${userId}`,
        enginePlayerId: `user:${userId}`,
        seatPosition: userId,
        team: { engineTeamId: `team:${teamNumber}` },
      };
    },
  );
  fixture = {
    match: {
      id: 1,
      roomId: 1,
      status: 'in_progress',
      stateVersion: recoveryCase.actions.length + 1,
      engineSeed: recoveryCase.options.seed,
      playerCount: playersPerTeam * 2,
      targetScore: 15,
      florEnabled: recoveryCase.options.florEnabled ?? false,
      puntaYHachaEnabled: false,
      turnDurationSeconds: 30,
    },
    matchTeams: [
      { id: 1, matchId: 1, teamNumber: 1, engineTeamId: 'team:1' },
      { id: 2, matchId: 1, teamNumber: 2, engineTeamId: 'team:2' },
    ],
    matchPlayers,
    actions: recoveryCase.actions.map((action, index) => ({
      ...action,
      sequenceNumber: index + 1,
    })),
    snapshot: {
      state: normalizeJsonb(recoveryCase.expectedPublicState),
    },
  };
}

describe('match runtime recovery', () => {
  test('accepts snapshots written before trick winner ids were serialized', async () => {
    const recoveryCase = buildRecoveryCases()[0];
    setFixture(recoveryCase);
    for (const round of fixture.snapshot.state.rounds) {
      for (const trick of round.tricks) delete trick.winnerPlayerIds;
    }

    await restoreActiveMatchRuntimes();

    await expect(getMatchState(1, 1)).resolves.toEqual({
      ...recoveryCase.expectedPrivateState,
      stateVersion: recoveryCase.actions.length + 1,
      eventSequence: 0,
      turn: { durationSeconds: 30, deadlineAt: null },
    });
  });

  test('uses the associated username for a legacy roster without a display-name snapshot', async () => {
    const recoveryCase = buildRecoveryCases()[0];
    setFixture(recoveryCase);
    fixture.matchPlayers[1].displayName = null;
    fixture.matchPlayers[1].user = { username: 'ricardo' };

    await restoreActiveMatchRuntimes();

    const state = await getMatchState(1, 1);
    expect(state.players).toContainEqual({
      id: 'user:2',
      username: 'ricardo',
      seatPosition: 2,
      teamId: 'team:2',
    });
  });

  test.each(buildRecoveryCases())('$name', async (recoveryCase) => {
    setFixture(recoveryCase);

    await restoreActiveMatchRuntimes();

    await expect(getMatchState(1, 1)).resolves.toEqual({
      ...recoveryCase.expectedPrivateState,
      stateVersion: recoveryCase.actions.length + 1,
      eventSequence: 0,
      turn: { durationSeconds: 30, deadlineAt: null },
    });
  });

  test('does not expose a stale runtime when its persisted roster is corrupted', async () => {
    const recoveryCase = buildRecoveryCases().at(0);
    if (!recoveryCase) throw new Error('The recovery fixture is empty.');
    setFixture(recoveryCase);
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    await restoreActiveMatchRuntimes();
    fixture.matchPlayers[1].seatPosition = fixture.matchPlayers[0].seatPosition;

    await restoreActiveMatchRuntimes();

    await expect(getMatchState(1, 1)).rejects.toMatchObject({
      statusCode: 409,
      code: 'MATCH_RUNTIME_UNAVAILABLE',
    });

    errorSpy.mockRestore();
  });
});
