import { Team } from "../entities/team.entity.js";
import { Trick } from "../entities/trick.entity.js";

export class RoundRules {

    // Determina el equipo ganador de la mano
    // según los resultados de las bazas finalizadas.
    // Devuelve null si todavía no existe un ganador.
    public static getWinner(
        tricks: readonly Trick[],
        manoTeam: Team
    ): Team | null {

        const finishedTricks = tricks.filter(
            trick => trick.isFinished()
        );

        const winners = finishedTricks.map(
            trick => trick.getWinningTeam()
        );

        // Se necesitan al menos dos bazas para resolver la mano.
        if (winners.length < 2) {
            return null;
        }

        const first = winners[0];
        const second = winners[1];

        // Si la primera es parda, gana quien gane la segunda.
        if (first === null && second) {
            return second;
        }

        // Si la segunda es parda, gana quien ganó la primera.
        if (first && second === null) {
            return first;
        }

        // Si un equipo gana las primeras dos bazas,
        // gana automáticamente la mano.
        if (first && second && first.id === second.id) {
            return first;
        }

        // Si todavía no se jugó la tercera baza,
        // la mano continúa.
        if (winners.length < 3) {
            return null;
        }

        const third = winners[2];

        // Si existe un ganador en la tercera baza,
        // ese equipo gana la mano.
        if (third) {
            return third;
        }

        // Si la tercera es parda, gana quien ganó la primera.
        if (first) {
            return first;
        }

        // Si las tres bazas son pardas, gana el equipo mano.
        return manoTeam;
    }

    // Indica si la mano ya tiene un equipo ganador.
    public static isFinished(
        tricks: readonly Trick[],
        manoTeam: Team
    ): boolean {
        return this.getWinner(tricks, manoTeam) !== null;
    }
}