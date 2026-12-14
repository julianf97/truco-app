import { Card } from "../entities/card.entity.js";
import { Player } from "../entities/player.entity.js";
import { Team } from "../entities/team.entity.js";
import { CardSuit } from "../enums/card-suit.enum.js";
import { CARDS_PER_PLAYER } from "../constants/deck.constants.js";

export class EnvidoRules {

    // Devuelve el valor de una carta para el Envido.
    // Las figuras (10, 11 y 12) valen cero puntos.
    public static getCardValue(card: Card): number {

        return card.value >= 10 ? 0 : card.value;
    }

    // Agrupa las cartas según el palo al que pertenecen.
    private static groupBySuit(
        cards: readonly Card[]
    ): Map<CardSuit, Card[]> {

        const groups = new Map<CardSuit, Card[]>();

        for (const card of cards) {

            const group = groups.get(card.suit) ?? [];

            group.push(card);

            groups.set(card.suit, group);
        }

        return groups;
    }

    // Calcula los tantos de Envido de una mano de tres cartas.
    // Si existen cartas del mismo palo, suma las dos mejores
    // y agrega 20 puntos.
    // Si todas son de distinto palo, devuelve el mayor valor.
    public static calculate(cards: readonly Card[]): number {

        if (cards.length !== CARDS_PER_PLAYER) {
            throw new Error("Invalid hand size");
        }

        const groups = this.groupBySuit(cards);

        let bestScore = Math.max(
            ...cards.map(card => this.getCardValue(card))
        );

        for (const group of groups.values()) {

            if (group.length < 2) {
                continue;
            }

            const values = group
                .map(card => this.getCardValue(card))
                .sort((a, b) => b - a);

            const score = 20 + values[0]! + values[1]!;

            bestScore = Math.max(bestScore, score);
        }

        return bestScore;
    }

    // Compara los tantos de Envido de dos jugadores.
    // Devuelve 1 si gana el primero.
    // Devuelve -1 si gana el segundo.
    // Devuelve 0 si ambos tienen los mismos tantos.
    public static compare(
        cardsA: readonly Card[],
        cardsB: readonly Card[]
    ): number {

        const scoreA = this.calculate(cardsA);
        const scoreB = this.calculate(cardsB);

        return Math.sign(scoreA - scoreB);
    }

    // Determina el jugador con mayor cantidad de tantos.
    // En caso de empate, gana quien tenga prioridad por ser mano.
    // Los jugadores deben recibirse en orden de juego,
    // comenzando por el jugador mano.
    public static getWinningPlayer(
        players: readonly Player[]
    ): Player {

        if (players.length === 0) {
            throw new Error("There are no participating players");
        }

        let winningPlayer = players[0]!;

        let highestScore = this.calculate(
            winningPlayer.getOriginalHand()
        );

        for (const player of players.slice(1)) {

            const score = this.calculate(
                player.getOriginalHand()
            );

            if (score > highestScore) {
                highestScore = score;
                winningPlayer = player;
            }
        }

        return winningPlayer;
    }

    // Determina el equipo al que pertenece
    // el jugador ganador del Envido.
    public static getWinningTeam(
        players: readonly Player[],
        teamA: Team,
        teamB: Team
    ): Team {

        const winningPlayer = this.getWinningPlayer(players);

        if (teamA.hasPlayer(winningPlayer.id)) {
            return teamA;
        }

        if (teamB.hasPlayer(winningPlayer.id)) {
            return teamB;
        }

        throw new Error("The player does not belong to any team");
    }
}