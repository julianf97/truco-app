import { describe, expect, test } from '@jest/globals';
import {
  CallResponse,
  EnvidoCall,
  FlorCall,
  Match,
  Player,
  Team,
  TrucoCall,
} from '@truco/game-engine';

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

  const match = new Match(`match:available:${playersPerTeam}:${seed}`, teamA, teamB, {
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

function callsFor(match, playerId, type) {
  return actionsFor(match, playerId, type).map((action) => action.call);
}

describe('available actions', () => {
  test('offers exactly the legal envido raises to the responding team', () => {
    const match = createMatch();

    match.execute({
      type: 'CALL_ENVIDO',
      playerId: 'player:a:1',
      call: EnvidoCall.ENVIDO,
    });

    expect(callsFor(match, 'player:b:1', 'CALL_ENVIDO')).toEqual([
      EnvidoCall.ENVIDO,
      EnvidoCall.REAL_ENVIDO,
      EnvidoCall.FALTA_ENVIDO,
    ]);
    expect(actionsFor(match, 'player:b:1', 'RESPOND_ENVIDO')).toHaveLength(2);
    expect(callsFor(match, 'player:a:1', 'CALL_ENVIDO')).toEqual([]);

    expect(() =>
      match.execute({
        type: 'CALL_ENVIDO',
        playerId: 'player:b:1',
        call: EnvidoCall.REAL_ENVIDO,
      }),
    ).not.toThrow();
  });

  test('offers retruco and the legal initial-envido interruption to the truco responder', () => {
    const match = createMatch();

    match.execute({
      type: 'CALL_TRUCO',
      playerId: 'player:a:1',
      call: TrucoCall.TRUCO,
    });

    expect(callsFor(match, 'player:b:1', 'CALL_TRUCO')).toEqual([
      TrucoCall.RETRUCO,
    ]);
    expect(callsFor(match, 'player:b:1', 'CALL_ENVIDO')).toEqual([
      EnvidoCall.ENVIDO,
      EnvidoCall.REAL_ENVIDO,
      EnvidoCall.FALTA_ENVIDO,
    ]);
    expect(actionsFor(match, 'player:b:1', 'RESPOND_TRUCO')).toHaveLength(2);
    expect(callsFor(match, 'player:a:1', 'CALL_ENVIDO')).toEqual([]);

    expect(() =>
      match.execute({
        type: 'CALL_TRUCO',
        playerId: 'player:b:1',
        call: TrucoCall.RETRUCO,
      }),
    ).not.toThrow();
  });

  test('offers vale cuatro only after the accepted retruco grants that raise', () => {
    const match = createMatch();

    match.execute({
      type: 'CALL_TRUCO',
      playerId: 'player:a:1',
      call: TrucoCall.TRUCO,
    });
    match.execute({
      type: 'CALL_TRUCO',
      playerId: 'player:b:1',
      call: TrucoCall.RETRUCO,
    });
    match.execute({
      type: 'RESPOND_TRUCO',
      playerId: 'player:a:1',
      response: CallResponse.QUIERO,
    });

    expect(callsFor(match, 'player:a:1', 'CALL_TRUCO')).toEqual([
      TrucoCall.VALE_CUATRO,
    ]);
    expect(callsFor(match, 'player:b:1', 'CALL_TRUCO')).toEqual([]);

    expect(() =>
      match.execute({
        type: 'CALL_TRUCO',
        playerId: 'player:a:1',
        call: TrucoCall.VALE_CUATRO,
      }),
    ).not.toThrow();
  });

  test('offers only legal flor actions to each player in a two-versus-two match', () => {
    const match = createMatch({ playersPerTeam: 2, florEnabled: true, seed: 1240 });

    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:a:1',
      call: FlorCall.FLOR,
    });

    expect(actionsFor(match, 'player:b:2', 'CALL_FLOR')).toEqual([]);
    expect(actionsFor(match, 'player:b:2', 'RESPOND_FLOR')).toEqual([]);
    expect(callsFor(match, 'player:b:1', 'CALL_FLOR')).toEqual([FlorCall.FLOR]);

    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:b:1',
      call: FlorCall.FLOR,
    });

    expect(callsFor(match, 'player:b:1', 'CALL_FLOR')).toEqual([
      FlorCall.RESOLVE_FLOR,
      FlorCall.CONTRAFLOR,
      FlorCall.CONTRAFLOR_AL_RESTO,
    ]);
    expect(actionsFor(match, 'player:b:2', 'CALL_FLOR')).toEqual([]);

    match.execute({
      type: 'CALL_FLOR',
      playerId: 'player:b:1',
      call: FlorCall.CONTRAFLOR,
    });

    expect(actionsFor(match, 'player:a:1', 'RESPOND_FLOR')).toHaveLength(2);
    expect(callsFor(match, 'player:a:1', 'CALL_FLOR')).toEqual([
      FlorCall.CONTRAFLOR_AL_RESTO,
    ]);
  });

  test('rejects calls and responses from a player who folded', () => {
    const match = createMatch({ playersPerTeam: 2 });

    match.execute({ type: 'FOLD', playerId: 'player:a:1' });

    expect(match.getPrivateState('player:a:1').availableActions).toEqual([
      { type: 'ABANDON_MATCH', playerId: 'player:a:1' },
    ]);
    expect(() =>
      match.execute({
        type: 'CALL_TRUCO',
        playerId: 'player:a:1',
        call: TrucoCall.TRUCO,
      }),
    ).toThrow('The player has folded');
  });
});
