import { describe, expect, test } from '@jest/globals';
import {
  CallResponse,
  EnvidoCall,
  Match,
  Player,
  Team,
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

function createPuntaYHachaMatch() {
  const teamA = new Team('team:a', 'Equipo A');
  const teamB = new Team('team:b', 'Equipo B');

  for (let index = 1; index <= 3; index += 1) {
    teamA.addPlayer(new Player(`player:a:${index}`, `A${index}`));
    teamB.addPlayer(new Player(`player:b:${index}`, `B${index}`));
  }

  // Punta y Hacha is active from 10 through 19 points in a 30-point match.
  teamA.addPoints(19);

  const match = new Match('match:punta-y-hacha', teamA, teamB, {
    targetScore: 30,
    florEnabled: false,
    puntaYHachaEnabled: true,
    random: createSeededRandom(2),
  });

  match.start();
  match.drainEvents();

  return match;
}

describe('Punta y Hacha match completion', () => {
  test('keeps the match in progress until a team reaches the target score', () => {
    const match = createPuntaYHachaMatch();

    match.execute({
      type: 'FOLD',
      playerId: 'player:b:1',
    });

    const state = match.getPublicState();

    expect(state).toMatchObject({
      status: 'in_progress',
      winnerTeamId: null,
    });
    expect(
      state.scores.find((team) => team.teamId === 'team:a')?.score,
    ).toBeLessThan(30);
    expect(state.rounds).toHaveLength(3);
    expect(
      state.rounds.filter((round) => round.status === 'finished'),
    ).toHaveLength(1);
  });

  test('closes the match as soon as one subround reaches the target score', () => {
    const match = createPuntaYHachaMatch();

    match.execute({
      type: 'CALL_ENVIDO',
      playerId: 'player:a:2',
      call: EnvidoCall.FALTA_ENVIDO,
    });
    match.execute({
      type: 'RESPOND_ENVIDO',
      playerId: 'player:b:1',
      response: CallResponse.QUIERO,
    });

    const state = match.getPublicState();
    const events = match.drainEvents();

    expect(state).toMatchObject({
      status: 'finished',
      winnerTeamId: 'team:a',
      scores: [
        { teamId: 'team:a', score: 30 },
        { teamId: 'team:b', score: 0 },
      ],
    });
    expect(state.rounds).toHaveLength(3);
    expect(match.getRoundStates()).toHaveLength(3);
    expect(events.filter((event) => event.type === 'ROUND_FINISHED')).toHaveLength(
      1,
    );
    expect(
      events.filter((event) => event.type === 'MATCH_FINISHED'),
    ).toEqual([{ type: 'MATCH_FINISHED', winnerTeamId: 'team:a' }]);
    expect(() =>
      match.execute({
        type: 'PLAY_CARD',
        playerId: 'player:b:2',
        cardIndex: 0,
      }),
    ).toThrow('The match is not in progress');
  });
});
