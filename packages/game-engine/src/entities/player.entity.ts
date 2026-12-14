import { Card } from "./card.entity.js";
import { CARDS_PER_PLAYER } from "../constants/deck.constants.js";

export class Player {

    private hand: Card[] = [];
    private originalHand: Card[] = [];

    // Inicializa un jugador con su identificador y nombre.
    constructor(
        public readonly id: string,
        public readonly name: string
    ) {}

    // Agrega una carta a la mano actual y a la mano original.
    // Impide que el jugador reciba más de tres cartas por reparto.
    public receiveCard(card: Card): void {

        if (this.originalHand.length >= CARDS_PER_PLAYER) {
            throw new Error("The player's hand is full");
        }

        this.hand.push(card);
        this.originalHand.push(card);
    }

    // Devuelve las cartas que todavía tiene disponibles.
    public getHand(): Card[] {
        return [...this.hand];
    }

    // Devuelve las tres cartas originales del reparto.
    // Se utiliza para calcular el Envido y la Flor.
    public getOriginalHand(): Card[] {
        return [...this.originalHand];
    }

    // Juega una carta y la elimina de la mano actual,
    // conservándola en la mano original.
    public playCard(cardIndex: number): Card {

        const card = this.hand[cardIndex];

        if (!Number.isInteger(cardIndex) || !card) {
            throw new Error("Invalid card index");
        }

        this.hand.splice(cardIndex, 1);

        return card;
    }

    // Devuelve la cantidad de cartas disponibles.
    public getRemainingCards(): number {
        return this.hand.length;
    }

    // Indica si el jugador todavía tiene cartas para jugar.
    public hasCards(): boolean {
        return this.hand.length > 0;
    }

    // Limpia ambas manos para comenzar un nuevo reparto.
    public clearHand(): void {
        this.hand = [];
        this.originalHand = [];
    }
}