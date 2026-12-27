import { describe, expect, test } from '@jest/globals';
import { EnvidoCall, FlorCall, Match, Player, Team, TrucoCall } from '@truco/game-engine';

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

function createMatch({ playersPerTeam = 1, florEnabled = false, seed = 1 } = {}) {
  const teamA = new Team('team:a', 'Equipo A');
  const teamB = new Team('team:b', 'Equipo B');

  for (let index = 1; index <= playersPerTeam; index += 1) {
    teamA.addPlayer(new Player(`player:a:${index}`, `A${index}`));
    teamB.addPlayer(new Player(`player:b:${index}`, `B${index}`));
  }

  const match = new Match(`match:fold:${playersPerTeam}:${seed}`, teamA, teamB, {
    targetScore: 30,
    florEnabled,
    puntaYHachaEnabled: false,
    random: createSeededRandom(seed),
  });

  match.start();
  match.drainEvents();

  return match;
}

function actionsFor(match, playerId, type) {
  return match
    .getPrivateState(playerId)
    .availableActions.filter((action) => action.type === type);
}

describe('fold during pending bets', () => {
  test('keeps an envido pending while a teammate can still respond', () => {
    const match = createMatch({ playersPerTeam: 2 });

    match.execute({
      type: 'CALL_ENVIDO',
      playerId: 'player:a:1',
      call: EnvidoCall.ENVIDO,
    });
    match.execute({ type: 'FOLD', playerId: 'player:b:1' });

    expect(match.getPrivateState('player:b:1').availableActions).toEqual([
      { type: 'ABANDON_MATCH', playerId: 'player:b:1' },
    ]);
    expect(actionsFor(match, 'player:b:2', 'FOLD')).toHaveLength(1);
    expect(actionsFor(match, 'player:b:2', 'RESPOND_ENVIDO')).toHaveLength(2);
    expect(actionsFor(match, 'player:b:2', 'CALL_ENVIDO')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ call: EnvidoCall.REAL_ENVIDO }),
      ]),
    );
  });

  test('settles an envido started by the last active player before finishing the hand', () => {
    const match = createMatch();

    match.execute({
      type: 'CALL_ENVIDO',
      playerId: 'player:a:1',
      call: EnvidoCall.ENVIDO,
    });
    match.execute({ type: 'FOLD', playerId: 'player:a:1' });

    expect(match.getPrivateState('player:b:1').scores).toEqual([
      { teamId: 'team:a', score: 0 },
      { teamId: 'team:b', score: 2 },
    ]);
  });

  test('treats a last-player fold during Truco as rejecting that Truco', () => {
    const match = createMatch();

    match.execute({
      type: 'CALL_TRUCO',
      playerId: 'player:a:1',
      call: TrucoCall.TRUCO,
    });
    match.execute({ type: 'FOLD', playerId: 'player:a:1' });

    expect(match.getPrivateState('player:b:1').scores).toEqual([
      { teamId: 'team:a', score: 0 },
      { teamId: 'team:b', score: 1 },
    ]);
  });

  test('settles both pending Envido and Truco before ending the hand', () => {
    const match = createMatch();

    match.execute({
      type: 'CALL_TRUCO',
      playerId: 'player:a:1',
      call: TrucoCall.TRUCO,
    });
    match.execute({
      type: 'CALL_ENVIDO',
      playerId: 'player:b:1',
      call: EnvidoCall.ENVIDO,
    });
    match.execute({ type: 'FOLD', playerId: 'player:b:1' });

    expect(match.getPrivateState('player:a:1').scores).toEqual([
      { teamId: 'team:a', score: 2 },
      { teamId: 'team:b', score: 0 },
    ]);
  });

  test('removes a folded Flor declaration so active players cannot be blocked', () => {
    const match = createMatch({ playersPerTeam: 2, florEnabled: true, seed: 1240 });

    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:a:1',
      call: FlorCall.FLOR,
    });
    match.execute({ type: 'FOLD', playerId: 'player:a:1' });

    expect(actionsFor(match, 'player:b:1', 'CALL_FLOR')).toEqual([
      expect.objectContaining({ call: FlorCall.FLOR }),
    ]);

    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:b:1',
      call: FlorCall.FLOR,
    });

    expect(match.getPrivateState('player:b:1').scores).toEqual([
      { teamId: 'team:a', score: 0 },
      { teamId: 'team:b', score: 3 },
    ]);
  });

  test('settles Flor and the hand when its last caller folds', () => {
    const match = createMatch({ florEnabled: true, seed: 240 });

    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:a:1',
      call: FlorCall.FLOR,
    });
    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:b:1',
      call: FlorCall.FLOR,
    });
    match.execute({ type: 'FOLD', playerId: 'player:b:1' });

    expect(match.getPrivateState('player:a:1').scores).toEqual([
      { teamId: 'team:a', score: 4 },
      { teamId: 'team:b', score: 0 },
    ]);
  });
});
