import { CARD_VALUES } from "../constants/deck.constants.js";
import { CardSuit } from "../enums/card-suit.enum.js";
import type { RandomSource } from "../types/random-source.type.js";
import { Card } from "./card.entity.js";

export class Deck {
    private cards: Card[] = [];

    // Inicializa las cuarenta cartas y conserva una fuente de aleatoriedad inyectable.
    public constructor(private readonly random: RandomSource = Math.random) {
        this.generateDeck();
    }

    // Genera las cuarenta cartas únicas de la baraja española.
    private generateDeck(): void {
        for (const suit of Object.values(CardSuit)) {
            for (const value of CARD_VALUES) {
                this.cards.push(new Card(suit, value));
            }
        }
    }

    // Mezcla el mazo mediante Fisher-Yates sin depender de una plataforma concreta.
    public shuffle(): void {
        for (let index = this.cards.length - 1; index > 0; index -= 1) {
            const randomIndex = Math.floor(this.random() * (index + 1));
            [this.cards[index], this.cards[randomIndex]] = [
                this.cards[randomIndex]!,
                this.cards[index]!,
            ];
        }
    }

    // Extrae una carta sin exponer ni permitir mutar el orden interno del mazo.
    public draw(): Card {
        const card = this.cards.pop();
        if (!card) {
            throw new Error("The deck is empty");
        }
        return card;
    }

    // Devuelve el número de cartas que continúan ocultas en el mazo.
    public getRemainingCards(): number {
        return this.cards.length;
    }
}