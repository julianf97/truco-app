import type { MatchStatus } from '../enums/match-status.enum.js';
import type { RoundMode } from '../enums/round-mode.enum.js';
import type { RoundStatus } from '../enums/round-status.enum.js';
import type { CardSuit } from '../enums/card-suit.enum.js';
import type { CardValue } from './card-value.type.js';
import type { GameAction } from './game-action.type.js';
import type { EnvidoCall } from '../enums/envido-call.enum.js';
import type { FlorCall } from '../enums/flor-call.enum.js';
import type { TrucoCall } from '../enums/truco-call-enum.js';
import type { EnvidoStatus } from '../enums/envido-status.enum.js';
import type { FlorStatus } from '../enums/flor-status.enum.js';
import type { TrucoStatus } from '../enums/truco-status.enum.js';

export interface CardState {
  readonly suit: CardSuit;
  readonly value: CardValue;
}
export interface TeamScoreState {
  readonly teamId: string;
  readonly score: number;
}
export interface PlayedCardState {
  readonly playerId: string;
  readonly card: CardState;
}
export interface TrickState {
  readonly plays: readonly PlayedCardState[];
  readonly winnerTeamId: string | null;
  /**
   * Players with the highest card rank when the trick is complete. The list is
   * empty for a parda between teams and can contain multiple players when the
   * winning team ties internally.
   */
  readonly winnerPlayerIds: readonly string[];
}
export interface RoundState {
  readonly status: RoundStatus;
  readonly mode: RoundMode;
  readonly manoPlayerId: string;
  readonly currentPlayerId: string | null;
  readonly winnerTeamId: string | null;
  readonly tricks: readonly TrickState[];
  readonly envido: {
    readonly status: EnvidoStatus;
    readonly calls: readonly EnvidoCall[];
    readonly respondingTeamId: string | null;
  };
  readonly truco: {
    readonly status: TrucoStatus;
    readonly calls: readonly TrucoCall[];
    readonly respondingTeamId: string | null;
  };
  readonly flor: {
    readonly status: FlorStatus;
    readonly calls: readonly FlorCall[];
    readonly respondingTeamId: string | null;
  };
}
export interface PublicMatchState {
  readonly id: string;
  readonly status: MatchStatus;
  readonly mode: RoundMode | null;
  readonly targetScore: 15 | 30;
  readonly scores: readonly TeamScoreState[];
  readonly dealerPlayerId: string | null;
  readonly manoPlayerId: string | null;
  readonly winnerTeamId: string | null;
  readonly abandonedPlayerId: string | null;
  readonly rounds: readonly RoundState[];
}
export interface PrivateMatchState extends PublicMatchState {
  readonly playerId: string;
  readonly teamId: string;
  readonly hand: readonly CardState[];
  /** Tantos privados del jugador, calculados sobre su reparto original. */
  readonly envidoPoints: number;
  /** Tantos de Flor solo cuando el jugador posee Flor; nunca expone cartas rivales. */
  readonly florPoints: number | null;
  readonly availableActions: readonly GameAction[];
  /** Historial de manos de la partida, incluso después de comenzar la siguiente. */
  readonly roundHistory: readonly RoundState[];
}
