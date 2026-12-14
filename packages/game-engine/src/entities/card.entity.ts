import { CardSuit } from "../enums/card-suit.enum.js";
import { CardValue } from "../types/card-value.type.js";

export class Card {

    constructor(
        public readonly suit: CardSuit,
        public readonly value: CardValue
    ){}

}