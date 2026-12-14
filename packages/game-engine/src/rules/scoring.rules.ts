import { Team } from "../entities/team.entity.js";

export class ScoringRules {

    // Valida que la partida sea a 15 o 30 puntos.
    public static validateTargetScore(targetScore: number): void {

        if (targetScore !== 15 && targetScore !== 30) {
            throw new Error("Invalid target score");
        }
    }

    // Devuelve los puntos que le faltan a un equipo
    // para ganar la partida.
    public static getRemainingPoints(
        team: Team,
        targetScore: number
    ): number {

        this.validateTargetScore(targetScore);

        return Math.max(0, targetScore - team.getScore());
    }

    // Calcula los puntos de la Falta Envido según
    // los puntos que le faltan al equipo que va ganando.
    public static calculateFaltaEnvido(
        teamA: Team,
        teamB: Team,
        targetScore: number
    ): number {

        this.validateTargetScore(targetScore);

        const highestScore = Math.max(
            teamA.getScore(),
            teamB.getScore()
        );

        if (highestScore >= targetScore) {
            throw new Error("The match is already finished");
        }

        return targetScore - highestScore;
    }

    // Indica si un equipo se encuentra en las malas
    // en una partida a 30 puntos.
    public static isInMalas(team: Team): boolean {

        return team.getScore() <= 15;
    }

    // Indica si un equipo se encuentra en las buenas
    // en una partida a 30 puntos.
    public static isInBuenas(team: Team): boolean {

        return team.getScore() > 15;
    }

    // Determina si un equipo alcanzó los puntos
    // necesarios para ganar la partida.
    public static hasWon(
        team: Team,
        targetScore: number
    ): boolean {

        this.validateTargetScore(targetScore);

        return team.getScore() >= targetScore;
    }

    // Determina el equipo ganador de la partida.
    // Devuelve null si ninguno alcanzó el puntaje objetivo.
    public static getWinningTeam(
        teamA: Team,
        teamB: Team,
        targetScore: number
    ): Team | null {

        const teamAWon = this.hasWon(teamA, targetScore);
        const teamBWon = this.hasWon(teamB, targetScore);

        if (teamAWon && teamBWon) {
            throw new Error("Invalid match score");
        }

        if (teamAWon) {
            return teamA;
        }

        if (teamBWon) {
            return teamB;
        }

        return null;
    }

    // Indica si la partida ya tiene un equipo ganador.
    public static isMatchFinished(
        teamA: Team,
        teamB: Team,
        targetScore: number
    ): boolean {

        return this.getWinningTeam(
            teamA,
            teamB,
            targetScore
        ) !== null;
    }
}