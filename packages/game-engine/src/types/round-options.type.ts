import type { Deck } from "../entities/deck.entity.js";
import type { Player } from "../entities/player.entity.js";

export interface RoundOptions {
    readonly deck?: Deck;
    readonly playerOrder?: readonly Player[];
    readonly shuffleDeck?: boolean;
}