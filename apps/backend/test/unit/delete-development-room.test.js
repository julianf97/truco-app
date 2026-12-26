import { afterEach, describe, expect, jest, test } from '@jest/globals';

const calls = [];
const room = {
  destroy: jest.fn(async () => calls.push('room')),
};
const Match = {
  findAll: jest.fn(async () => [{ id: 11 }, { id: 12 }]),
  destroy: jest.fn(async () => calls.push('matches')),
};
const modelWithDestroy = (name) => ({
  destroy: jest.fn(async () => calls.push(name)),
});
const MatchAction = modelWithDestroy('actions');
const MatchEvent = modelWithDestroy('events');
const MatchPlayer = modelWithDestroy('players');
const MatchRound = modelWithDestroy('rounds');
const MatchSnapshot = modelWithDestroy('snapshots');
const MatchTeam = modelWithDestroy('teams');
const Room = {
  findByPk: jest.fn(async () => room),
};
const RoomPlayer = modelWithDestroy('room players');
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

const { deleteRoomForDevelopment } =
  await import('../../src/services/match-service.js');
const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
  calls.length = 0;
  jest.clearAllMocks();
});

describe('deleteRoomForDevelopment', () => {
  test('deletes room data in foreign-key order within one transaction', async () => {
    process.env.NODE_ENV = 'development';

    await deleteRoomForDevelopment(7);

    expect(sequelize.transaction).toHaveBeenCalledTimes(1);
    expect(Room.findByPk).toHaveBeenCalledWith(7, {
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    expect(Match.findAll).toHaveBeenCalledWith({
      where: { roomId: 7 },
      attributes: ['id'],
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    expect(calls).toEqual([
      'events',
      'actions',
      'snapshots',
      'rounds',
      'players',
      'teams',
      'matches',
      'room players',
      'room',
    ]);
    const matchDestroyCall = Match.destroy.mock.calls[0][0];
    expect(Reflect.ownKeys(matchDestroyCall.where.id)).toHaveLength(1);
    expect(matchDestroyCall.where.id[Reflect.ownKeys(matchDestroyCall.where.id)[0]]).toEqual([
      11,
      12,
    ]);
    expect(matchDestroyCall.transaction).toBe(transaction);
  });

  test('rejects deletion outside the development environment before database access', async () => {
    process.env.NODE_ENV = 'production';

    await expect(deleteRoomForDevelopment(7)).rejects.toMatchObject({
      statusCode: 403,
      code: 'DEVELOPMENT_ONLY',
    });

    expect(sequelize.transaction).not.toHaveBeenCalled();
    expect(Room.findByPk).not.toHaveBeenCalled();
  });
});
