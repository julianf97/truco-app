import { describe, expect, test } from '@jest/globals';
import { Match, Player, Team } from '@truco/game-engine';

function createMatch(playersPerTeam) {
  const teamOne = new Team('team:1', 'Team one');
  const teamTwo = new Team('team:2', 'Team two');

  for (let index = 0; index < playersPerTeam; index += 1) {
    teamOne.addPlayer(new Player(`user:${index * 2 + 1}`, `Player ${index * 2 + 1}`));
    teamTwo.addPlayer(new Player(`user:${index * 2 + 2}`, `Player ${index * 2 + 2}`));
  }

  const match = new Match('match:test', teamOne, teamTwo, {
    targetScore: 15,
    florEnabled: false,
    puntaYHachaEnabled: false,
    random: () => 0.5,
  });
  match.start();
  match.drainEvents();
  return match;
}

describe('trick winner state', () => {
  test.each([1, 2, 3])(
    'serializes winning player ids for %i players per team',
    (playersPerTeam) => {
      const match = createMatch(playersPerTeam);

      for (let index = 0; index < playersPerTeam * 2; index += 1) {
        const round = match.getPublicState().rounds[0];
        const playerId = round.currentPlayerId;
        if (!playerId) throw new Error('The trick must have a current player.');

        const action = match
          .getPrivateState(playerId)
          .availableActions.find((candidate) => candidate.type === 'PLAY_CARD');
        if (!action) throw new Error('The current player must be able to play.');

        match.execute(action);
      }

      const trick = match.getPublicState().rounds[0].tricks[0];
      expect(trick).toBeDefined();

      if (trick.winnerTeamId === null) {
        expect(trick.winnerPlayerIds).toEqual([]);
        return;
      }

      expect(trick.winnerPlayerIds.length).toBeGreaterThan(0);
      expect(trick.winnerPlayerIds).toEqual(
        expect.arrayContaining([expect.stringMatching(/^user:/)]),
      );
    },
  );
});
