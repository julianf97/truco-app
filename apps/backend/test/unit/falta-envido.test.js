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

function createMatch({
  playersPerTeam = 1,
  targetScore = 30,
  teamAScore = 0,
  teamBScore = 0,
  seed = 91,
} = {}) {
  const teamA = new Team('team:a', 'Equipo A');
  const teamB = new Team('team:b', 'Equipo B');

  for (let index = 1; index <= playersPerTeam; index += 1) {
    teamA.addPlayer(new Player(`player:a:${index}`, `A${index}`));
    teamB.addPlayer(new Player(`player:b:${index}`, `B${index}`));
  }

  if (teamAScore > 0) teamA.addPoints(teamAScore);
  if (teamBScore > 0) teamB.addPoints(teamBScore);

  const match = new Match(`match:falta:${playersPerTeam}:${seed}`, teamA, teamB, {
    targetScore,
    florEnabled: false,
    puntaYHachaEnabled: false,
    random: createSeededRandom(seed),
  });

  match.start();
  match.drainEvents();

  return match;
}

function getTotalScore(match) {
  return match
    .getPublicState()
    .scores.reduce((total, team) => total + team.score, 0);
}

function callEnvido(match, playerId, call) {
  match.execute({ type: 'CALL_ENVIDO', playerId, call });
}

function respondEnvido(match, playerId, response) {
  match.execute({ type: 'RESPOND_ENVIDO', playerId, response });
}

describe('falta envido', () => {
  test.each([
    [0, 0, 30],
    [5, 3, 25],
    [10, 8, 20],
    [14, 12, 16],
    [15, 12, 15],
    [20, 18, 10],
    [28, 25, 2],
    [29, 29, 1],
  ])(
    'awards %i points from %i-%i in a 30-point match when accepted',
    (teamAScore, teamBScore, expectedPoints) => {
      const match = createMatch({ teamAScore, teamBScore });
      const scoreBefore = getTotalScore(match);

      callEnvido(match, 'player:a:1', EnvidoCall.FALTA_ENVIDO);
      respondEnvido(match, 'player:b:1', CallResponse.QUIERO);

      const state = match.getPublicState();

      expect(getTotalScore(match) - scoreBefore).toBe(expectedPoints);
      expect(state.rounds[0]?.envido).toMatchObject({
        status: 'accepted',
        calls: [EnvidoCall.FALTA_ENVIDO],
      });
    },
  );

  test('uses the same leading-score formula in a 15-point match', () => {
    const match = createMatch({ targetScore: 15, teamAScore: 10, teamBScore: 8 });
    const scoreBefore = getTotalScore(match);

    callEnvido(match, 'player:a:1', EnvidoCall.FALTA_ENVIDO);
    respondEnvido(match, 'player:b:1', CallResponse.QUIERO);

    expect(getTotalScore(match) - scoreBefore).toBe(5);
  });

  test.each([
    [[EnvidoCall.FALTA_ENVIDO], 1],
    [[EnvidoCall.ENVIDO, EnvidoCall.FALTA_ENVIDO], 2],
    [[EnvidoCall.REAL_ENVIDO, EnvidoCall.FALTA_ENVIDO], 3],
    [[EnvidoCall.ENVIDO, EnvidoCall.ENVIDO, EnvidoCall.FALTA_ENVIDO], 4],
    [[EnvidoCall.ENVIDO, EnvidoCall.REAL_ENVIDO, EnvidoCall.FALTA_ENVIDO], 5],
    [
      [
        EnvidoCall.ENVIDO,
        EnvidoCall.ENVIDO,
        EnvidoCall.REAL_ENVIDO,
        EnvidoCall.FALTA_ENVIDO,
      ],
      7,
    ],
  ])(
    'awards %i points when %s is rejected',
    (calls, expectedPoints) => {
      const match = createMatch();
      const scoreBefore = getTotalScore(match);
      const callerIds = ['player:a:1', 'player:b:1'];

      calls.forEach((call, index) => {
        callEnvido(match, callerIds[index % callerIds.length], call);
      });

      respondEnvido(
        match,
        callerIds[calls.length % callerIds.length],
        CallResponse.NO_QUIERO,
      );

      expect(getTotalScore(match) - scoreBefore).toBe(expectedPoints);
      expect(match.getPublicState().rounds[0]?.envido).toMatchObject({
        status: 'rejected',
        calls,
      });
    },
  );

  test('does not add prior calls to an accepted falta envido', () => {
    const match = createMatch({ teamAScore: 29, teamBScore: 0 });
    const scoreBefore = getTotalScore(match);

    callEnvido(match, 'player:a:1', EnvidoCall.ENVIDO);
    callEnvido(match, 'player:b:1', EnvidoCall.ENVIDO);
    callEnvido(match, 'player:a:1', EnvidoCall.REAL_ENVIDO);
    callEnvido(match, 'player:b:1', EnvidoCall.FALTA_ENVIDO);
    respondEnvido(match, 'player:a:1', CallResponse.QUIERO);

    expect(getTotalScore(match) - scoreBefore).toBe(1);
  });

  test.each([1, 2, 3])(
    'finishes a %i-vs-%i match immediately after an accepted falta reaches the target',
    (playersPerTeam) => {
      const match = createMatch({
        playersPerTeam,
        teamAScore: 29,
        teamBScore: 29,
      });

      callEnvido(match, 'player:a:1', EnvidoCall.FALTA_ENVIDO);
      respondEnvido(match, 'player:b:1', CallResponse.QUIERO);

      expect(match.getPublicState()).toMatchObject({ status: 'finished' });
      expect(() =>
        callEnvido(match, 'player:a:1', EnvidoCall.ENVIDO),
      ).toThrow('The match is not in progress');
    },
  );

  test('does not allow further envido calls after a falta envido response', () => {
    const match = createMatch({ teamAScore: 20, teamBScore: 10 });

    callEnvido(match, 'player:a:1', EnvidoCall.FALTA_ENVIDO);
    respondEnvido(match, 'player:b:1', CallResponse.QUIERO);

    expect(() =>
      callEnvido(match, 'player:a:1', EnvidoCall.ENVIDO),
    ).toThrow('The envido is already finished');
  });
});
