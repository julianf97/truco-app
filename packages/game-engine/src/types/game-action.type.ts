import type { CallResponse } from '../enums/call-response.enum.js';
import type { EnvidoCall } from '../enums/envido-call.enum.js';
import type { FlorCall } from '../enums/flor-call.enum.js';
import type { TrucoCall } from '../enums/truco-call-enum.js';

interface BaseAction {
  readonly playerId: string;
}

export type GameAction =
  | (BaseAction & { readonly type: 'PLAY_CARD'; readonly cardIndex: number })
  | (BaseAction & { readonly type: 'CALL_ENVIDO'; readonly call: EnvidoCall })
  | (BaseAction & { readonly type: 'CALL_TRUCO'; readonly call: TrucoCall })
  | (BaseAction & { readonly type: 'CALL_FLOR'; readonly call: FlorCall })
  | (BaseAction & {
      readonly type: 'RESPOND_ENVIDO';
      readonly response: CallResponse;
    })
  | (BaseAction & {
      readonly type: 'RESPOND_TRUCO';
      readonly response: CallResponse;
    })
  | (BaseAction & {
      readonly type: 'RESPOND_FLOR';
      readonly response: CallResponse;
    })
  | (BaseAction & { readonly type: 'FOLD' })
  | (BaseAction & { readonly type: 'ABANDON_MATCH' });
