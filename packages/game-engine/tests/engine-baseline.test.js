import { describe, expect, test } from '@jest/globals';
import {
  CallResponse,
  Deck,
  EnvidoCall,
  Match,
  MatchStatus,
  Player,
  Team,
  TrucoCall,
} from '../dist/index.js';
import { RoundRules } from '../dist/rules/round.rules.js';

function seededRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 1;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function createMatch({ playersPerTeam = 1, seed = 123, targetScore = 15 } = {}) {
  const teamA = new Team('team:a', 'Team A');
  const teamB = new Team('team:b', 'Team B');

  for (let index = 1; index <= playersPerTeam; index += 1) {
    teamA.addPlayer(new Player(`a:${index}`, `A${index}`));
    teamB.addPlayer(new Player(`b:${index}`, `B${index}`));
  }

  const match = new Match('match:test', teamA, teamB, {
    targetScore,
    florEnabled: false,
    puntaYHachaEnabled: playersPerTeam === 3,
    random: seededRandom(seed),
  });

  match.start();
  match.drainEvents();
  return { match, teamA, teamB };
}

function finishedTrick(winner) {
  return {
    isFinished: () => true,
    getWinningTeam: () => winner,
  };
}

describe('deck invariants', () => {
  test('contains exactly the forty unique Spanish-suited cards', () => {
    const deck = new Deck(seededRandom(1));
    deck.shuffle();
    const cards = Array.from({ length: 40 }, () => deck.draw());

    expect(deck.getRemainingCards()).toBe(0);
    expect(new Set(cards.map((card) => `${card.value}:${card.suit}`)).size).toBe(40);
    expect(() => deck.draw()).toThrow('The deck is empty');
  });
});

describe('match setup and privacy invariants', () => {
  test.each([1, 2, 3])(
    'deals three unique cards to every player in a %i-vs-%i match',
    (playersPerTeam) => {
      const { match, teamA, teamB } = createMatch({ playersPerTeam });
      const players = [...teamA.getPlayers(), ...teamB.getPlayers()];
      const dealtCards = players.flatMap((player) => player.getOriginalHand());

      expect(dealtCards).toHaveLength(playersPerTeam * 2 * 3);
      expect(new Set(dealtCards.map((card) => `${card.value}:${card.suit}`)).size).toBe(
        dealtCards.length,
      );
      expect(match.getPublicState().manoPlayerId).toBe('b:1');
    },
  );

  test('does not expose a rival hand in public state', () => {
    const { match } = createMatch();

    expect(match.getPublicState()).not.toHaveProperty('hand');
    expect(match.getPrivateState('a:1').hand).toHaveLength(3);
    expect(match.getPrivateState('b:1').hand).toHaveLength(3);
  });
});

describe('turn and bet guards', () => {
  test('rejects an out-of-turn card without mutating either hand', () => {
    const { match } = createMatch();

    expect(() =>
      match.execute({ type: 'PLAY_CARD', playerId: 'a:1', cardIndex: 0 }),
    ).toThrow('It is not your turn');
    expect(match.getPrivateState('a:1').hand).toHaveLength(3);
    expect(match.getPrivateState('b:1').hand).toHaveLength(3);
  });

  test('blocks cards while truco is pending and resumes after acceptance', () => {
    const { match } = createMatch();

    match.execute({ type: 'CALL_TRUCO', playerId: 'a:1', call: TrucoCall.TRUCO });
    expect(() =>
      match.execute({ type: 'PLAY_CARD', playerId: 'b:1', cardIndex: 0 }),
    ).toThrow('There is a pending bet');

    match.execute({
      type: 'RESPOND_TRUCO',
      playerId: 'b:1',
      response: CallResponse.QUIERO,
    });
    match.execute({ type: 'PLAY_CARD', playerId: 'b:1', cardIndex: 0 });

    expect(match.getPrivateState('b:1').hand).toHaveLength(2);
  });

  test('keeps an accepted falta envido terminal and rejects later actions', () => {
    const { match, teamA } = createMatch({ targetScore: 15 });
    teamA.addPoints(14);

    match.execute({
      type: 'CALL_ENVIDO',
      playerId: 'a:1',
      call: EnvidoCall.FALTA_ENVIDO,
    });
    match.execute({
      type: 'RESPOND_ENVIDO',
      playerId: 'b:1',
      response: CallResponse.QUIERO,
    });

    expect(match.getPublicState().status).toBe(MatchStatus.FINISHED);
    expect(() =>
      match.execute({ type: 'CALL_TRUCO', playerId: 'a:1', call: TrucoCall.TRUCO }),
    ).toThrow('The match is not in progress');
  });
});

describe('parda round resolution', () => {
  test.each([
    ['first parda, second won by B', [null, 'b'], 'b'],
    ['first won by A, second parda', ['a', null], 'a'],
    ['two first tricks won by A', ['a', 'a'], 'a'],
    ['split first two, third parda', ['a', 'b', null], 'a'],
    ['three pardas', [null, null, null], 'a'],
  ])('%s follows the mano precedence rules', (_name, winners, expectedWinner) => {
    const teamA = new Team('a', 'A');
    const teamB = new Team('b', 'B');
    const teamById = { a: teamA, b: teamB };
    const tricks = winners.map((winner) =>
      finishedTrick(winner === null ? null : teamById[winner]),
    );

    expect(RoundRules.getWinner(tricks, teamA)).toBe(teamById[expectedWinner]);
  });
});
