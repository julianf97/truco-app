import { beforeEach, describe, expect, jest, test } from '@jest/globals';
import request from 'supertest';
import AppError from '../../src/errors/app-error.js';

const matchService = {
  createRoom: jest.fn(),
  deleteRoomForDevelopment: jest.fn(),
  executeAction: jest.fn(),
  listMatchEvents: jest.fn(),
  getMatchState: jest.fn(),
  getRoom: jest.fn(),
  joinRoom: jest.fn(),
  listRooms: jest.fn(),
  startRoom: jest.fn(),
};

jest.unstable_mockModule(
  '../../src/services/match-service.js',
  () => matchService,
);

jest.unstable_mockModule(
  '../../src/middlewares/authenticate.js',
  () => ({
    default: (request, _response, next) => {
      request.auth = { userId: 1, role: 'regular' };
      next();
    },
  }),
);

const { app } = await import('../../src/app.js');

const clientActionId = '8d9d4258-df43-4fbf-8115-ca944cf710d6';

beforeEach(() => {
  jest.clearAllMocks();
  matchService.executeAction.mockResolvedValue({
    stateVersion: 2,
    playerId: 'user:1',
    availableActions: [],
  });
});


describe('room join auto-start response', () => {
  test('returns the auto-started match and joining player state', async () => {
    matchService.joinRoom.mockResolvedValueOnce({
      room: { id: 1, status: 'playing' },
      match: {
        matchId: 9,
        state: { playerId: 'user:1', stateVersion: 1, eventSequence: 2 },
      },
    });

    const response = await request(app).post('/game/rooms/1/join').expect(200);

    expect(matchService.joinRoom).toHaveBeenCalledWith(1, 1);
    expect(response.body).toEqual({
      room: { id: 1, status: 'playing' },
      match: {
        matchId: 9,
        state: { playerId: 'user:1', stateVersion: 1, eventSequence: 2 },
      },
    });
  });
});

describe('development room deletion route', () => {
  test('deletes a room through the development-only service', async () => {
    const response = await request(app).delete('/game/rooms/1').expect(204);

    expect(response.text).toBe('');
    expect(matchService.deleteRoomForDevelopment).toHaveBeenCalledWith(1);
  });
});

describe('match action version contract', () => {
  test('requires the expected confirmed state version', async () => {
    const response = await request(app)
      .post('/game/matches/1/actions')
      .send({
        clientActionId,
        action: { type: 'FOLD' },
      })
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'expectedVersion' }),
    );
    expect(matchService.executeAction).not.toHaveBeenCalled();
  });

  test('forwards the expected version and returns a versioned state', async () => {
    const response = await request(app)
      .post('/game/matches/1/actions')
      .send({
        clientActionId,
        expectedVersion: 1,
        action: { type: 'FOLD' },
      })
      .expect(200);

    expect(matchService.executeAction).toHaveBeenCalledWith(1, 1, {
      clientActionId,
      expectedVersion: 1,
      action: { type: 'FOLD' },
    });
    expect(response.body.state.stateVersion).toBe(2);
  });

  test('surfaces idempotency conflicts as HTTP 409 without retrying the action', async () => {
    matchService.executeAction.mockRejectedValueOnce(
      new AppError(
        'This client action ID was already used for a different action.',
        409,
        'MATCH_CONFLICT',
      ),
    );

    const response = await request(app)
      .post('/game/matches/1/actions')
      .send({
        clientActionId,
        expectedVersion: 1,
        action: { type: 'FOLD' },
      })
      .expect(409);

    expect(response.body).toEqual({
      error: {
        code: 'MATCH_CONFLICT',
        message: 'This client action ID was already used for a different action.',
      },
    });
    expect(matchService.executeAction).toHaveBeenCalledTimes(1);
    expect(matchService.executeAction).toHaveBeenCalledWith(1, 1, {
      clientActionId,
      expectedVersion: 1,
      action: { type: 'FOLD' },
    });
  });
});

describe('match event recovery route', () => {
  test('forwards an exclusive event cursor to the authorized service', async () => {
    matchService.listMatchEvents.mockResolvedValueOnce({
      events: [
        {
          sequenceNumber: 4,
          stateVersion: 2,
          type: 'CALL_MADE',
          payload: { playerId: 'user:1', call: 'truco' },
        },
      ],
      eventSequence: 4,
    });

    const response = await request(app)
      .get('/game/matches/1/events?afterSequence=3')
      .expect(200);

    expect(matchService.listMatchEvents).toHaveBeenCalledWith(1, 1, 3);
    expect(response.body).toEqual({
      events: [
        {
          sequenceNumber: 4,
          stateVersion: 2,
          type: 'CALL_MADE',
          payload: { playerId: 'user:1', call: 'truco' },
        },
      ],
      eventSequence: 4,
    });
  });

  test('rejects an invalid event cursor before reaching the service', async () => {
    const response = await request(app)
      .get('/game/matches/1/events?afterSequence=-1')
      .expect(400);

    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toContainEqual(
      expect.objectContaining({ field: 'afterSequence' }),
    );
    expect(matchService.listMatchEvents).not.toHaveBeenCalled();
  });
});
