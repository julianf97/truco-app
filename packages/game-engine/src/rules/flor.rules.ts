import { Card } from "../entities/card.entity.js";

import { Player } from "../entities/player.entity.js";

import { Team } from "../entities/team.entity.js";

import { EnvidoRules } from "./envido.rules.js";

import { CARDS_PER_PLAYER } from "../constants/deck.constants.js";



export class FlorRules {



    // Verifica si las tres cartas pertenecen al mismo palo.

    public static hasFlor(cards: readonly Card[]): boolean {

        return cards.length === CARDS_PER_PLAYER && cards.every(card => card.suit === cards[0]!.suit);

    }



    // Calcula los tantos de la Flor con los dos valores más altos y 20 puntos.

    public static calculate(cards: readonly Card[]): number {

        if (!this.hasFlor(cards)) {

            throw new Error("The player does not have flor");

        }



        const values = cards.map(card => EnvidoRules.getCardValue(card)).sort((first, second) => second - first);

        return 20 + values[0]! + values[1]!;

    }



    // Compara los tantos de Flor de dos jugadores.

    public static compare(cardsA: readonly Card[], cardsB: readonly Card[]): number {

        return Math.sign(this.calculate(cardsA) - this.calculate(cardsB));

    }



    // Devuelve los jugadores que tienen Flor usando las cartas originales del reparto.

    public static getPlayersWithFlor(players: readonly Player[]): Player[] {

        return players.filter(player => this.hasFlor(player.getOriginalHand()));

    }



    // Determina si un equipo tiene al menos un jugador con Flor.

    public static teamHasFlor(team: Team): boolean {

        return team.getPlayers().some(player => this.hasFlor(player.getOriginalHand()));

    }



    // Determina el jugador con más tantos y conserva la prioridad del mano en empates.

    public static getWinningPlayer(players: readonly Player[]): Player {

        const playersWithFlor = this.getPlayersWithFlor(players);

        if (playersWithFlor.length === 0) {

            throw new Error("There are no players with flor");

        }



        return playersWithFlor.slice(1).reduce((winner, player) =>

            this.calculate(player.getOriginalHand()) > this.calculate(winner.getOriginalHand()) ? player : winner,

        playersWithFlor[0]!);

    }



    // Devuelve el equipo del jugador ganador de la Flor.

    public static getWinningTeam(players: readonly Player[], teamA: Team, teamB: Team): Team {

        const winningPlayer = this.getWinningPlayer(players);

        if (teamA.hasPlayer(winningPlayer.id)) return teamA;

        if (teamB.hasPlayer(winningPlayer.id)) return teamB;

        throw new Error("The player does not belong to any team");

    }

}