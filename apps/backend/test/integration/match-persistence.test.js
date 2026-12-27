import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals';
import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import { closeDatabaseConnection, sequelize } from '../../src/db/index.js';
import { getSelectedSchema, quoteIdentifier } from '../../src/db/config.js';
import {
  Match,
  MatchAction,
  MatchEvent,
  MatchRound,
  MatchSnapshot,
  Room,
  RoomPlayer,
  User,
} from '../../src/models/index.js';
import {
  executeAction,
  listMatchEvents,
  getMatchState,
  startRoom,
} from '../../src/services/match-service.js';

const replicaOne =
  await import('../../src/services/match-service.js?replica=one');
const replicaTwo =
  await import('../../src/services/match-service.js?replica=two');

const runDatabaseTests = process.env.RUN_DB_INTEGRATION_TESTS === 'true';
const describeDatabase = runDatabaseTests ? describe : describe.skip;
const schema = getSelectedSchema();
const primarySchema = process.env.DB_SCHEMA ?? 'public';

function createUserInput(suffix) {
  return {
    username: `player_${suffix}`,
    email: `player_${suffix}@example.test`,
  };
}

async function createStartedMatch() {
  const suffix = randomUUID().slice(0, 8);
  const [owner, opponent] = await Promise.all([
    User.create(createUserInput(`${suffix}_one`)),
    User.create(createUserInput(`${suffix}_two`)),
  ]);
  const room = await Room.create({
    name: `Atomic match ${suffix}`,
    code: `AT${suffix.replaceAll('-', '').toUpperCase()}`,
    ownerId: owner.id,
    visibility: 'public',
    maxPlayers: 2,
    targetScore: 15,
    turnSeconds: 20,
    florEnabled: false,
    puntaYHachaEnabled: false,
  });
  await RoomPlayer.bulkCreate([
    {
      roomId: room.id,
      userId: owner.id,
      teamNumber: 1,
      seatPosition: 1,
      isReady: true,
    },
    {
      roomId: room.id,
      userId: opponent.id,
      teamNumber: 2,
      seatPosition: 2,
      isReady: true,
    },
  ]);

  const started = await startRoom(room.id, owner.id);
  const foldAction = started.state.availableActions.find(
    (candidate) => candidate.type === 'FOLD',
  );
  const trucoAction = started.state.availableActions.find(
    (candidate) =>
      candidate.type === 'CALL_TRUCO' && candidate.call === 'truco',
  );
  if (!foldAction || !trucoAction) {
    throw new Error('The started match did not expose the required actions.');
  }

  const withoutPlayerId = (action) => {
    const payload = { ...action };
    delete payload.playerId;
    return payload;
  };
  return {
    matchId: started.matchId,
    ownerId: owner.id,
    opponentId: opponent.id,
    stateVersion: started.state.stateVersion,
    eventSequence: started.state.eventSequence,
    foldAction: withoutPlayerId(foldAction),
    trucoAction: withoutPlayerId(trucoAction),
  };
}

describeDatabase('match action persistence', () => {
  beforeAll(async () => {
    if (process.env.DB_USE_TEST_SCHEMA !== 'true') {
      throw new Error(
        'Database integration tests require DB_USE_TEST_SCHEMA=true.',
      );
    }
    if (schema === primarySchema) {
      throw new Error(
        'Database integration tests require an isolated test schema.',
      );
    }

    await sequelize.authenticate();
    await sequelize.query(
      `CREATE SCHEMA IF NOT EXISTS ${quoteIdentifier(schema)}`,
    );
    await sequelize.sync({ force: true });
  });

  afterEach(async () => {
    await sequelize.truncate({ cascade: true, restartIdentity: true });
  });

  afterAll(async () => {
    if (runDatabaseTests) {
      await sequelize.query(
        `DROP SCHEMA IF EXISTS ${quoteIdentifier(schema)} CASCADE`,
      );
    }
    await closeDatabaseConnection();
  });

  test('persists one confirmed action, snapshot, event sequence, and state version', async () => {
    const fixture = await createStartedMatch();
    const state = await executeAction(fixture.matchId, fixture.ownerId, {
      clientActionId: randomUUID(),
      expectedVersion: fixture.stateVersion,
      action: fixture.foldAction,
    });

    const match = await Match.findByPk(fixture.matchId);
    const actions = await MatchAction.findAll({
      where: { matchId: fixture.matchId },
      order: [['sequenceNumber', 'ASC']],
    });
    const snapshots = await MatchSnapshot.scope('withState').findAll({
      where: { matchId: fixture.matchId },
      order: [['version', 'ASC']],
    });
    const actionEvents = await MatchEvent.findAll({
      where: { matchId: fixture.matchId, matchActionId: actions[0]?.id },
      order: [['sequenceNumber', 'ASC']],
    });

    expect(state.stateVersion).toBe(2);
    expect(state.eventSequence).toBe(actionEvents.at(-1)?.sequenceNumber);
    expect(match?.stateVersion).toBe(2);
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({
      sequenceNumber: 1,
      actionType: 'FOLD',
    });
    expect(snapshots.map((snapshot) => snapshot.version)).toEqual([1, 2]);
    expect(snapshots.at(-1)?.sequenceNumber).toBe(1);
    expect(actionEvents).not.toHaveLength(0);
    expect(actionEvents).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          eventType: 'PLAYER_FOLDED',
          stateVersion: 2,
          matchActionId: actions[0]?.id,
        }),
      ]),
    );
  });

  test('persists per-round server turn deadlines and returns the same deadline after recovery', async () => {
    const fixture = await createStartedMatch();
    const initial = await getMatchState(fixture.matchId, fixture.ownerId);
    const initialDeadline = initial.turn?.deadlineAt;

    expect(initial.turn).toEqual({
      durationSeconds: 20,
      deadlineAt: expect.any(String),
    });
    expect(initialDeadline).not.toBeNull();

    const next = await executeAction(fixture.matchId, fixture.ownerId, {
      clientActionId: randomUUID(),
      expectedVersion: fixture.stateVersion,
      action: fixture.trucoAction,
    });
    const persistedRound = await MatchRound.findOne({
      where: { matchId: fixture.matchId, roundNumber: 1 },
    });
    const recovered = await getMatchState(fixture.matchId, fixture.opponentId);

    expect(next.turn).toEqual({
      durationSeconds: 20,
      deadlineAt: expect.any(String),
    });
    expect(Date.parse(next.turn?.deadlineAt ?? '')).toBeGreaterThanOrEqual(
      Date.parse(initialDeadline ?? ''),
    );
    expect(persistedRound?.turnDeadlineAt?.toISOString()).toBe(
      next.turn?.deadlineAt,
    );
    expect(recovered.turn).toEqual(next.turn);
  });

  test('recovers only public events after an exclusive cursor for match participants', async () => {
    const fixture = await createStartedMatch();
    const initialEvent = await MatchEvent.findOne({
      where: { matchId: fixture.matchId, sequenceNumber: 1 },
    });
    if (!initialEvent) throw new Error('The match did not persist initial events.');

    await initialEvent.update({
      payload: {
        ...initialEvent.payload,
        hand: [{ suit: 'espadas', value: 1 }],
        opponentCards: [{ suit: 'bastos', value: 7 }],
      },
    });

    const initialEvents = await listMatchEvents(
      fixture.matchId,
      fixture.ownerId,
    );

    expect(initialEvents.eventSequence).toBe(fixture.eventSequence);
    expect(initialEvents.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sequenceNumber: 1,
          type: 'MATCH_STARTED',
          payload: { matchId: `match:${fixture.matchId}` },
        }),
      ]),
    );
    expect(JSON.stringify(initialEvents.events)).not.toContain('opponentCards');
    expect(JSON.stringify(initialEvents.events)).not.toContain('espadas');

    const confirmedState = await executeAction(
      fixture.matchId,
      fixture.ownerId,
      {
        clientActionId: randomUUID(),
        expectedVersion: fixture.stateVersion,
        action: fixture.foldAction,
      },
    );
    const recovered = await listMatchEvents(
      fixture.matchId,
      fixture.opponentId,
      fixture.eventSequence,
    );

    expect(recovered.eventSequence).toBe(confirmedState.eventSequence);
    expect(recovered.events).not.toHaveLength(0);
    expect(recovered.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          stateVersion: confirmedState.stateVersion,
          type: 'PLAYER_FOLDED',
          payload: { playerId: `user:${fixture.ownerId}` },
        }),
      ]),
    );
    expect(
      recovered.events.every(
        (event) => event.sequenceNumber > fixture.eventSequence,
      ),
    ).toBe(true);

    const outsider = await User.create(createUserInput(randomUUID().slice(0, 8)));
    await expect(
      listMatchEvents(fixture.matchId, outsider.id, 0),
    ).rejects.toMatchObject({ statusCode: 403, code: 'FORBIDDEN' });
  });

  test('rolls back every write when snapshot persistence fails', async () => {
    const fixture = await createStartedMatch();
    const snapshotCreate = jest
      .spyOn(MatchSnapshot, 'create')
      .mockRejectedValueOnce(new Error('Forced snapshot persistence failure.'));

    await expect(
      executeAction(fixture.matchId, fixture.ownerId, {
        clientActionId: randomUUID(),
        expectedVersion: fixture.stateVersion,
        action: fixture.foldAction,
      }),
    ).rejects.toThrow('Forced snapshot persistence failure.');
    snapshotCreate.mockRestore();

    const [match, actionCount, snapshotCount, actionEventCount, state] =
      await Promise.all([
        Match.findByPk(fixture.matchId),
        MatchAction.count({ where: { matchId: fixture.matchId } }),
        MatchSnapshot.count({ where: { matchId: fixture.matchId } }),
        MatchEvent.count({
          where: { matchId: fixture.matchId, matchActionId: { [Op.ne]: null } },
        }),
        getMatchState(fixture.matchId, fixture.ownerId),
      ]);

    expect(match?.stateVersion).toBe(1);
    expect(actionCount).toBe(0);
    expect(snapshotCount).toBe(1);
    expect(actionEventCount).toBe(0);
    expect(state.stateVersion).toBe(1);
  });

  test('confirms an identical retry exactly once across independent service replicas', async () => {
    const fixture = await createStartedMatch();
    const command = {
      clientActionId: randomUUID(),
      expectedVersion: fixture.stateVersion,
      action: fixture.foldAction,
    };

    expect(replicaOne.executeAction).not.toBe(replicaTwo.executeAction);

    const [firstState, secondState] = await Promise.all([
      replicaOne.executeAction(fixture.matchId, fixture.ownerId, command),
      replicaTwo.executeAction(fixture.matchId, fixture.ownerId, command),
    ]);
    const [match, actionCount, snapshotCount, actionEventCount] =
      await Promise.all([
        Match.findByPk(fixture.matchId),
        MatchAction.count({ where: { matchId: fixture.matchId } }),
        MatchSnapshot.count({ where: { matchId: fixture.matchId } }),
        MatchEvent.count({
          where: { matchId: fixture.matchId, matchActionId: { [Op.ne]: null } },
        }),
      ]);

    expect(firstState).toEqual(secondState);
    expect(match?.stateVersion).toBe(2);
    expect(actionCount).toBe(1);
    expect(snapshotCount).toBe(2);
    expect(actionEventCount).toBeGreaterThan(0);
  });

  test('rejects conflicting reuse of a client action ID across independent service replicas', async () => {
    const fixture = await createStartedMatch();
    const clientActionId = randomUUID();
    const [first, second] = await Promise.allSettled([
      replicaOne.executeAction(fixture.matchId, fixture.ownerId, {
        clientActionId,
        expectedVersion: fixture.stateVersion,
        action: fixture.foldAction,
      }),
      replicaTwo.executeAction(fixture.matchId, fixture.ownerId, {
        clientActionId,
        expectedVersion: fixture.stateVersion,
        action: fixture.trucoAction,
      }),
    ]);
    const results = [first, second];
    const rejected = results.find((result) => result.status === 'rejected');
    const [match, actionCount, snapshotCount] = await Promise.all([
      Match.findByPk(fixture.matchId),
      MatchAction.count({ where: { matchId: fixture.matchId } }),
      MatchSnapshot.count({ where: { matchId: fixture.matchId } }),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(rejected).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        code: 'MATCH_CONFLICT',
        statusCode: 409,
      }),
    });
    expect(match?.stateVersion).toBe(2);
    expect(actionCount).toBe(1);
    expect(snapshotCount).toBe(2);
  });

  test('rejects a different action with a stale version across independent service replicas', async () => {
    const fixture = await createStartedMatch();
    const [first, second] = await Promise.allSettled([
      replicaOne.executeAction(fixture.matchId, fixture.ownerId, {
        clientActionId: randomUUID(),
        expectedVersion: fixture.stateVersion,
        action: fixture.foldAction,
      }),
      replicaTwo.executeAction(fixture.matchId, fixture.ownerId, {
        clientActionId: randomUUID(),
        expectedVersion: fixture.stateVersion,
        action: fixture.trucoAction,
      }),
    ]);
    const results = [first, second];
    const rejected = results.find((result) => result.status === 'rejected');
    const [match, actionCount, snapshotCount] = await Promise.all([
      Match.findByPk(fixture.matchId),
      MatchAction.count({ where: { matchId: fixture.matchId } }),
      MatchSnapshot.count({ where: { matchId: fixture.matchId } }),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(rejected).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        code: 'MATCH_STATE_VERSION_CONFLICT',
        statusCode: 409,
      }),
    });
    expect(match?.stateVersion).toBe(2);
    expect(actionCount).toBe(1);
    expect(snapshotCount).toBe(2);
  });
});
