import type { RoundMode } from '../enums/round-mode.enum.js';

export type DomainEvent =
  | { readonly type: 'MATCH_STARTED'; readonly matchId: string }
  | {
      readonly type: 'ROUND_STARTED';
      readonly mode: RoundMode;
      readonly roundCount: number;
    }
  | { readonly type: 'CARD_PLAYED'; readonly playerId: string }
  | {
      readonly type: 'CALL_MADE';
      readonly playerId: string;
      readonly call: string;
    }
  | {
      readonly type: 'BET_RESPONDED';
      readonly playerId: string;
      readonly response: string;
    }
  | { readonly type: 'PLAYER_FOLDED'; readonly playerId: string }
  | { readonly type: 'ROUND_FINISHED'; readonly winnerTeamId: string | null }
  | { readonly type: 'MATCH_FINISHED'; readonly winnerTeamId: string }
  | {
      readonly type: 'MATCH_ABANDONED';
      readonly playerId: string;
      readonly winnerTeamId: string;
    };
