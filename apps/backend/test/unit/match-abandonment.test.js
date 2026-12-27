import { describe, expect, test } from '@jest/globals';
import { Match, MatchStatus, Player, Team } from '@truco/game-engine';

function createMatch(playersPerTeam) {
  const teamA = new Team('team:a', 'Team A');
  const teamB = new Team('team:b', 'Team B');

  for (let index = 1; index <= playersPerTeam; index += 1) {
    teamA.addPlayer(new Player(`a:${String(index)}`, `A${String(index)}`));
    teamB.addPlayer(new Player(`b:${String(index)}`, `B${String(index)}`));
  }

  return new Match('match:abandonment', teamA, teamB, {
    targetScore: 30,
    florEnabled: false,
    puntaYHachaEnabled: playersPerTeam === 3,
    random: () => 0.5,
  });
}

describe('match abandonment', () => {
  test.each([1, 2, 3])(
    'cancels a %i vs. %i match without assigning points',
    (playersPerTeam) => {
      const match = createMatch(playersPerTeam);
      match.start();
      match.drainEvents();
      const playerId = `a:${String(playersPerTeam)}`;
      const abandonAction = match
        .getPrivateState(playerId)
        .availableActions.find((action) => action.type === 'ABANDON_MATCH');

      expect(abandonAction).toEqual({ type: 'ABANDON_MATCH', playerId });
      match.execute(abandonAction);

      expect(match.getPublicState()).toMatchObject({
        status: MatchStatus.FINISHED,
        winnerTeamId: 'team:b',
        abandonedPlayerId: playerId,
        scores: [
          { teamId: 'team:a', score: 0 },
          { teamId: 'team:b', score: 0 },
        ],
      });
      expect(match.drainEvents()).toEqual([
        { type: 'MATCH_ABANDONED', playerId, winnerTeamId: 'team:b' },
      ]);
      expect(() => match.execute(abandonAction)).toThrow(
        'The match is not in progress',
      );
    },
  );
});
