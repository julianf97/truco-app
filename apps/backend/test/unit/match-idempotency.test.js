import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import { Match as EngineMatch, Player, Team } from '@truco/game-engine';

let fixture;

const Match = {
  findByPk: jest.fn(async () => fixture.match),
  findOne: jest.fn(async ({ where: { roomId, status } }) =>
    fixture.match?.roomId === roomId && fixture.match?.status === status
      ? fixture.match
      : null,
  ),
  create: jest.fn(async (values) => {
    const match = {
      id: 1,
      ...values,
      update: jest.fn(async (updates) => Object.assign(match, updates)),
    };
    fixture.match = match;
    return match;
  }),
};
const MatchAction = {
  create: jest.fn(async (values) => {
    if (fixture.createAction) return fixture.createAction(values);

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
  create: jest.fn(async (values) => {
    const player = { id: fixture.matchPlayers.length + 1, ...values };
    fixture.matchPlayers.push(player);
    return player;
  }),
  findAll: jest.fn(async () => fixture.matchPlayers),
  findOne: jest.fn(async ({ where, include }) => {
    if (include) return fixture.activeMatchParticipation ?? null;

    return (
      fixture.matchPlayers.find(
        (player) =>
          player.matchId === where.matchId && player.userId === where.userId,
      ) ?? null
    );
  }),
};
const MatchRound = {
  create: jest.fn(async (values) => {
    const round = {
      id: values.roundNumber,
      ...values,
      update: jest.fn(async (updates) => Object.assign(round, updates)),
    };
    fixture.rounds.set(values.roundNumber, round);
    return round;
  }),
  findOne: jest.fn(async ({ where: { roundNumber } }) =>
    fixture.rounds.get(roundNumber),
  ),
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
  create: jest.fn(async (values) => {
    const team = {
      id: fixture.matchTeams.length + 1,
      ...values,
      update: jest.fn(async () => team),
    };
    fixture.matchTeams.push(team);
    return team;
  }),
  findAll: jest.fn(async () => fixture.matchTeams),
};
const Room = {
  findByPk: jest.fn(async () => fixture.room),
  create: jest.fn(async (values) => ({ id: 2, ...values })),
};
const RoomPlayer = {
  create: jest.fn(async (values) => {
    const player = { id: fixture.roomPlayers.length + 1, ...values };
    fixture.roomPlayers.push(player);
    return player;
  }),
  count: jest.fn(async () => fixture.roomPlayers.length),
  findAll: jest.fn(async () => fixture.roomPlayers),
  findOne: jest.fn(async ({ where: { userId } }) =>
    fixture.roomPlayers.find((player) => player.userId === userId) ?? null,
  ),
};
const User = {
  findAll: jest.fn(async ({ where: { id } }) =>
    fixture.roomPlayers
      .filter((player) => id.includes(player.userId))
      .map((player) =>
        player.user ?? {
          id: player.userId,
          username: `Jugador ${player.userId}`,
        },
      ),
  ),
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
  User,
}));
jest.unstable_mockModule('../../src/db/index.js', () => ({ sequelize }));

const { createRoom, executeAction, joinRoom, startRoom } =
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

function createFixture({ persisted = false } = {}) {
  const engineSeed = 123;
  const engine = createEngine(engineSeed);
  const initialAction = ['user:1', 'user:2']
    .flatMap((playerId) => engine.getPrivateState(playerId).availableActions)
    .find((action) => action.type === 'FOLD');

  if (!initialAction) {
    throw new Error(
      'The idempotency fixture requires an available FOLD action.',
    );
  }

  engine.execute(initialAction);
  engine.drainEvents();

  const { playerId, ...action } = initialAction;
  const userId = Number(playerId.replace('user:', ''));
  const clientActionId = '8d9d4258-df43-4fbf-8115-ca944cf710d6';
  const matchPlayers = [
    {
      id: 1,
      matchId: 1,
      matchTeamId: 1,
      userId: 1,
      displayName: 'Uno',
      enginePlayerId: 'user:1',
      seatPosition: 1,
      team: { engineTeamId: 'team:1' },
    },
    {
      id: 2,
      matchId: 1,
      matchTeamId: 2,
      userId: 2,
      displayName: 'Dos',
      enginePlayerId: 'user:2',
      seatPosition: 2,
      team: { engineTeamId: 'team:2' },
    },
  ];
  const actor = matchPlayers.find((player) => player.userId === userId);

  fixture = {
    match: {
      id: 1,
      roomId: 1,
      status: 'in_progress',
      stateVersion: persisted ? 2 : 1,
      engineSeed,
      playerCount: 2,
      targetScore: 15,
      florEnabled: false,
      puntaYHachaEnabled: false,
      turnDurationSeconds: 30,
      update: jest.fn(async (values) => Object.assign(fixture.match, values)),
    },
    room: {
      id: 1,
      ownerId: 1,
      status: 'playing',
      targetScore: 15,
      florEnabled: false,
      puntaYHachaEnabled: false,
      turnDurationSeconds: 30,
      update: jest.fn(async (values) => Object.assign(fixture.room, values)),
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
    matchPlayers,
    matchTeams: [
      { id: 1, teamNumber: 1, engineTeamId: 'team:1', update: jest.fn() },
      { id: 2, teamNumber: 2, engineTeamId: 'team:2', update: jest.fn() },
    ],
    rounds: new Map(),
    actions: persisted
      ? [
          {
            matchPlayerId: actor.id,
            actionType: action.type,
            clientActionId,
            payload: action,
            sequenceNumber: 1,
          },
        ]
      : [],
    snapshot: persisted ? { state: engine.getPublicState() } : null,
    snapshots: [],
    events: [],
    publicStateAfterAction: engine.getPublicState(),
    expectedState: {
      ...engine.getPrivateState(playerId),
      players: matchPlayers.map((player) => ({
        id: player.enginePlayerId,
        username: player.displayName,
        seatPosition: player.seatPosition,
        teamId: player.team.engineTeamId,
      })),
    },
    request: {
      matchId: 1,
      userId,
      command: {
        clientActionId,
        expectedVersion: 1,
        action,
      },
    },
  };
}

function executeRequest(
  command = fixture.request.command,
  userId = fixture.request.userId,
) {
  return executeAction(fixture.request.matchId, userId, command);
}

function stateVersionUpdates() {
  return fixture.match.update.mock.calls.filter(
    ([values]) => values.stateVersion !== undefined,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('match action idempotency', () => {
  test('returns the already confirmed state for an identical retry with an older expected version', async () => {
    createFixture({ persisted: true });

    const response = await executeRequest({
      ...fixture.request.command,
      expectedVersion: 1,
    });

    expect(response).toEqual({
      ...fixture.expectedState,
      stateVersion: 2,
      eventSequence: 0,
      turn: { durationSeconds: 30, deadlineAt: null },
    });
    expect(MatchAction.create).not.toHaveBeenCalled();
    expect(MatchSnapshot.create).not.toHaveBeenCalled();
    expect(MatchEvent.bulkCreate).not.toHaveBeenCalled();
    expect(fixture.match.update).not.toHaveBeenCalled();
    expect(MatchAction.max).not.toHaveBeenCalled();
  });

  test.each([
    {
      name: 'action type',
      changeCommand: (command) => ({
        ...command,
        action: { type: 'CALL_TRUCO' },
      }),
    },
    {
      name: 'payload',
      changeCommand: (command) => ({
        ...command,
        action: { ...command.action, replayMarker: 'different' },
      }),
    },
    {
      name: 'player',
      changeCommand: (command) => command,
      otherPlayer: true,
    },
  ])(
    'rejects a client action id reused with a different $name',
    async ({ changeCommand, otherPlayer }) => {
      createFixture({ persisted: true });
      const userId = otherPlayer
        ? fixture.request.userId === 1
          ? 2
          : 1
        : fixture.request.userId;

      await expect(
        executeRequest(changeCommand(fixture.request.command), userId),
      ).rejects.toMatchObject({
        code: 'MATCH_CONFLICT',
        statusCode: 409,
      });

      expect(MatchAction.create).not.toHaveBeenCalled();
      expect(MatchSnapshot.create).not.toHaveBeenCalled();
      expect(MatchEvent.bulkCreate).not.toHaveBeenCalled();
      expect(fixture.match.update).not.toHaveBeenCalled();
      expect(fixture.actions).toHaveLength(1);
      expect(fixture.match.stateVersion).toBe(2);
    },
  );

  test('persists exactly once when identical commands arrive concurrently', async () => {
    createFixture();

    const [firstResponse, retryResponse] = await Promise.all([
      executeRequest(),
      executeRequest(),
    ]);

    expect(retryResponse).toEqual(firstResponse);
    expect(MatchAction.create).toHaveBeenCalledTimes(1);
    expect(MatchSnapshot.create).toHaveBeenCalledTimes(1);
    expect(MatchEvent.bulkCreate).toHaveBeenCalledTimes(1);
    expect(stateVersionUpdates()).toHaveLength(1);
    expect(fixture.actions).toHaveLength(1);
    expect(fixture.actions[0]).toMatchObject({
      clientActionId: fixture.request.command.clientActionId,
      sequenceNumber: 1,
    });
    expect(fixture.snapshots).toEqual([
      expect.objectContaining({ version: 2, sequenceNumber: 1 }),
    ]);
    expect(fixture.match.stateVersion).toBe(2);
    expect(fixture.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          matchId: 1,
          matchActionId: 1,
          sequenceNumber: 1,
          stateVersion: 2,
        }),
      ]),
    );
  });

  test('allows only one of two concurrent commands that reuse an id incompatibly', async () => {
    createFixture();
    const conflictingCommand = {
      ...fixture.request.command,
      action: { type: 'CALL_TRUCO' },
    };

    const [first, second] = await Promise.allSettled([
      executeRequest(),
      executeRequest(conflictingCommand),
    ]);

    expect(first.status).toBe('fulfilled');
    expect(second).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        code: 'MATCH_CONFLICT',
        statusCode: 409,
      }),
    });
    expect(MatchAction.create).toHaveBeenCalledTimes(1);
    expect(MatchSnapshot.create).toHaveBeenCalledTimes(1);
    expect(MatchEvent.bulkCreate).toHaveBeenCalledTimes(1);
    expect(fixture.actions).toHaveLength(1);
    expect(fixture.match.stateVersion).toBe(2);
  });

  test('records a match forfeit atomically when a participant abandons it', async () => {
    createFixture();
    const command = {
      clientActionId: '2d78e966-8720-446f-b2b1-6a16a962a117',
      expectedVersion: 1,
      action: { type: 'ABANDON_MATCH' },
    };

    const state = await executeRequest(command);

    expect(state).toMatchObject({
      status: 'finished',
      stateVersion: 2,
      winnerTeamId: 'team:2',
      abandonedPlayerId: fixture.matchPlayers.find(
        (player) => player.userId === fixture.request.userId,
      ).enginePlayerId,
    });
    expect(fixture.match).toMatchObject({
      status: 'finished',
      stateVersion: 2,
      winningTeamId: 2,
    });
    expect(fixture.room.status).toBe('closed');
    expect(fixture.actions).toEqual([
      expect.objectContaining({ actionType: 'ABANDON_MATCH', sequenceNumber: 1 }),
    ]);
    expect(fixture.snapshots).toEqual([
      expect.objectContaining({ version: 2, sequenceNumber: 1 }),
    ]);
    expect(fixture.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: 'MATCH_ABANDONED',
          stateVersion: 2,
          payload: expect.objectContaining({
            type: 'MATCH_ABANDONED',
            playerId: fixture.matchPlayers.find(
              (player) => player.userId === fixture.request.userId,
            ).enginePlayerId,
            winnerTeamId: 'team:2',
          }),
        }),
      ]),
    );
  });

  test('closes the room after a normally completed match and preserves its final history', async () => {
    createFixture();
    const replay = createEngine(fixture.match.engineSeed);
    let commandCount = 0;

    while (replay.getPublicState().status === 'in_progress') {
      const fold = ['user:1', 'user:2']
        .flatMap((playerId) => replay.getPrivateState(playerId).availableActions)
        .find((action) => action.type === 'FOLD');
      if (!fold) throw new Error('The normal-completion fixture needs a fold.');

      const { playerId, ...action } = fold;
      commandCount += 1;
      await executeAction(1, Number(playerId.replace('user:', '')), {
        clientActionId: `00000000-0000-4000-8000-${String(commandCount).padStart(12, '0')}`,
        expectedVersion: fixture.match.stateVersion,
        action,
      });
      replay.execute(fold);
      replay.drainEvents();
    }

    expect(fixture.match.status).toBe('finished');
    expect(fixture.room.status).toBe('closed');
    expect(fixture.actions).toHaveLength(commandCount);
    expect(fixture.snapshots.at(-1)).toMatchObject({
      version: fixture.match.stateVersion,
      state: expect.objectContaining({ status: 'finished' }),
    });
    expect(fixture.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ eventType: 'MATCH_FINISHED' }),
      ]),
    );

    const actionCount = fixture.actions.length;
    await expect(
      executeAction(1, 1, {
        clientActionId: '00000000-0000-4000-8000-000000009999',
        expectedVersion: fixture.match.stateVersion,
        action: { type: 'ABANDON_MATCH' },
      }),
    ).rejects.toMatchObject({ code: 'INVALID_GAME_ACTION', statusCode: 400 });
    expect(fixture.actions).toHaveLength(actionCount);

    await expect(joinRoom(1, 3)).rejects.toMatchObject({
      code: 'MATCH_CONFLICT',
      statusCode: 409,
    });
    await expect(startRoom(1, 1)).rejects.toMatchObject({
      code: 'MATCH_CONFLICT',
      statusCode: 409,
    });
  });

  test('recovers an identical command after a cross-instance unique constraint race', async () => {
    createFixture();
    fixture.createAction = async (values) => {
      fixture.actions.push(values);
      fixture.snapshot = { state: fixture.publicStateAfterAction };
      fixture.match.stateVersion = 2;

      const error = new Error('duplicate key value violates unique constraint');
      error.name = 'SequelizeUniqueConstraintError';
      throw error;
    };

    await expect(executeRequest()).resolves.toEqual(
      expect.objectContaining({
        ...fixture.expectedState,
        stateVersion: 2,
        eventSequence: 0,
        turn: {
          durationSeconds: 30,
          deadlineAt: expect.any(String),
        },
      }),
    );

    expect(MatchAction.create).toHaveBeenCalledTimes(1);
    expect(MatchSnapshot.create).not.toHaveBeenCalled();
    expect(MatchEvent.bulkCreate).not.toHaveBeenCalled();
    expect(stateVersionUpdates()).toHaveLength(0);
    expect(fixture.actions).toHaveLength(1);
    expect(fixture.match.stateVersion).toBe(2);
    expect(sequelize.transaction).toHaveBeenCalledTimes(2);
  });
});

describe('room auto-start', () => {
  test('does not let a player with an active match create or join another room', async () => {
    fixture = {
      room: {
        id: 1,
        ownerId: 1,
        status: 'waiting',
        maxPlayers: 2,
      },
      roomPlayers: [],
      match: null,
      matchPlayers: [],
      matchTeams: [],
      actions: [],
      rounds: new Map(),
      snapshot: null,
      snapshots: [],
      events: [],
      activeMatchParticipation: { id: 99, userId: 2 },
    };

    await expect(joinRoom(1, 2)).rejects.toMatchObject({
      code: 'MATCH_CONFLICT',
      statusCode: 409,
    });
    await expect(
      createRoom(2, {
        name: 'Otra mesa',
        maxPlayers: 2,
        targetScore: 15,
        florEnabled: false,
        puntaYHachaEnabled: false,
        visibility: 'public',
      }),
    ).rejects.toMatchObject({
      code: 'MATCH_CONFLICT',
      statusCode: 409,
    });

    expect(RoomPlayer.create).not.toHaveBeenCalled();
    expect(Room.create).not.toHaveBeenCalled();
  });

  test('starts the match atomically when the final player joins and returns their private state', async () => {
    fixture = {
      room: {
        id: 1,
        ownerId: 1,
        status: 'waiting',
        maxPlayers: 2,
        targetScore: 15,
        florEnabled: false,
        puntaYHachaEnabled: false,
        update: jest.fn(async (values) => Object.assign(fixture.room, values)),
      },
      roomPlayers: [
        {
          id: 1,
          roomId: 1,
          userId: 1,
          teamNumber: 1,
          seatPosition: 1,
        },
      ],
      match: null,
      matchPlayers: [],
      matchTeams: [],
      actions: [],
      rounds: new Map(),
      snapshot: null,
      snapshots: [],
      events: [],
    };

    const result = await joinRoom(1, 2);

    expect(result.match).toEqual(
      expect.objectContaining({
        matchId: 1,
        state: expect.objectContaining({
          playerId: 'user:2',
          stateVersion: 1,
        }),
      }),
    );
    expect(fixture.room.status).toBe('playing');
    expect(fixture.matchPlayers).toHaveLength(2);
    expect(fixture.snapshots).toHaveLength(1);
    expect(fixture.events).toHaveLength(2);
    expect(sequelize.transaction).toHaveBeenCalledTimes(1);
  });
});

describe('match domain event persistence', () => {
  test('persists match-start events with an ordered outbox sequence', async () => {
    fixture = {
      room: {
        id: 1,
        ownerId: 1,
        status: 'waiting',
        maxPlayers: 2,
        targetScore: 15,
        florEnabled: false,
        puntaYHachaEnabled: false,
        update: jest.fn(async (values) => Object.assign(fixture.room, values)),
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
      match: null,
      matchPlayers: [],
      matchTeams: [],
      actions: [],
      rounds: new Map(),
      snapshot: null,
      snapshots: [],
      events: [],
    };

    await startRoom(1, 1);

    expect(fixture.events).toEqual([
      expect.objectContaining({
        eventType: 'MATCH_STARTED',
        sequenceNumber: 1,
        stateVersion: 1,
        matchActionId: null,
      }),
      expect.objectContaining({
        eventType: 'ROUND_STARTED',
        sequenceNumber: 2,
        stateVersion: 1,
        matchActionId: null,
      }),
    ]);
  });
});
