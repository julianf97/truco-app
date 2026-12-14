import { Card } from "../entities/card.entity.js";
import { CardSuit } from "../enums/card-suit.enum.js";

export class CardRules {

    // Devuelve la fuerza de una carta según
    // la jerarquía del Truco argentino.
    public static getRank(card: Card): number {

        if (card.value === 1 && card.suit === CardSuit.ESPADAS) {
            return 14;
        }

        if (card.value === 1 && card.suit === CardSuit.BASTOS) {
            return 13;
        }

        if (card.value === 7 && card.suit === CardSuit.ESPADAS) {
            return 12;
        }

        if (card.value === 7 && card.suit === CardSuit.OROS) {
            return 11;
        }

        switch (card.value) {
            case 3: return 10;
            case 2: return 9;
            case 1: return 8;
            case 12: return 7;
            case 11: return 6;
            case 10: return 5;
            case 7: return 4;
            case 6: return 3;
            case 5: return 2;
            case 4: return 1;
        }
    }

    // Compara dos cartas y determina cuál tiene mayor fuerza.
    // Devuelve 1 si gana la primera carta.
    // Devuelve -1 si gana la segunda carta.
    // Devuelve 0 si ambas cartas tienen la misma fuerza (parda).
    public static compare(cardA: Card, cardB: Card): number {

        const rankA = this.getRank(cardA);
        const rankB = this.getRank(cardB);

        if (rankA > rankB) {
            return 1;
        }

        if (rankA < rankB) {
            return -1;
        }

        return 0;
    }
}