import { describe, expect, test } from '@jest/globals';
import { FlorCall, Match, Player, Team } from '@truco/game-engine';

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

function createMatch() {
  const teamOne = new Team('team:1', 'Equipo 1');
  const teamTwo = new Team('team:2', 'Equipo 2');

  teamOne.addPlayer(new Player('user:1', 'Uno'));
  teamTwo.addPlayer(new Player('user:2', 'Dos'));

  const match = new Match('match:flor', teamOne, teamTwo, {
    targetScore: 15,
    florEnabled: true,
    puntaYHachaEnabled: false,
    random: createSeededRandom(240),
  });
  match.start();
  match.drainEvents();

  return match;
}

function findFlorAction(match, playerId, call) {
  const action = match
    .getPrivateState(playerId)
    .availableActions.find(
      (candidate) =>
        candidate.type === 'CALL_FLOR' && candidate.call === call,
    );

  if (!action) {
    throw new Error(`Expected ${call} to be available for ${playerId}.`);
  }

  return action;
}

describe('flor resolution', () => {
  test('offers the opposing team a simple-flor resolution after both teams declare', () => {
    const match = createMatch();

    match.execute(findFlorAction(match, 'user:1', FlorCall.FLOR));
    match.execute(findFlorAction(match, 'user:2', FlorCall.FLOR));

    expect(
      match
        .getPrivateState('user:1')
        .availableActions.filter((action) => action.type === 'CALL_FLOR'),
    ).toEqual([]);
    expect(match.getPrivateState('user:2').availableActions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'CALL_FLOR',
          call: FlorCall.RESOLVE_FLOR,
        }),
      ]),
    );

    match.execute(
      findFlorAction(match, 'user:2', FlorCall.RESOLVE_FLOR),
    );

    const state = match.getPrivateState('user:1');

    expect(state.rounds[0]?.flor.status).toBe('resolved');
    expect(state.scores).toEqual([
      { teamId: 'team:1', score: 3 },
      { teamId: 'team:2', score: 0 },
    ]);
    expect(state.availableActions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'FOLD' }),
      ]),
    );
  });
});
