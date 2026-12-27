import { describe, expect, jest, test } from '@jest/globals';
import {
  emitToLobby,
  emitToUserRooms,
  lobbyRoom,
} from '../../src/sockets/realtime.js';

describe('realtime delivery', () => {
  test('delivers a match notification only to the participating user rooms', () => {
    const emit = jest.fn();
    const io = {
      to: jest.fn(() => ({ emit })),
    };
    const notification = {
      matchId: 42,
      stateVersion: 7,
      eventSequence: 12,
    };

    emitToUserRooms(io, [4, 9, 4], 'match:updated', notification);

    expect(io.to).toHaveBeenCalledTimes(2);
    expect(io.to).toHaveBeenCalledWith('user:4');
    expect(io.to).toHaveBeenCalledWith('user:9');
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenCalledWith('match:updated', notification);
  });

  test('publishes safe lobby changes to the shared lobby room', () => {
    const emit = jest.fn();
    const io = {
      to: jest.fn(() => ({ emit })),
    };

    emitToLobby(io);

    expect(io.to).toHaveBeenCalledWith(lobbyRoom());
    expect(emit).toHaveBeenCalledWith('lobby:changed');
  });
});
