import { RoundMode } from "../enums/round-mode.enum.js";

export class PuntaYHachaRules {
    // Determina el puntaje a partir del cual empiezan a alternarse las manos individuales.
    public static getStartScore(targetScore: 15 | 30): number {
        return Math.ceil(targetScore / 3);
    }

    // Determina el puntaje a partir del cual se vuelve definitivamente a la redonda.
    public static getStopScore(targetScore: 15 | 30): number {
        return Math.ceil((targetScore * 2) / 3);
    }

    // Verifica si la modalidad puede comenzar o continuar según el tanteador general.
    public static isEligible(
        scores: readonly number[],
        targetScore: 15 | 30
    ): boolean {
        const highestScore = Math.max(...scores);
        return highestScore >= this.getStartScore(targetScore) &&
            highestScore < this.getStopScore(targetScore);
    }

    // Determina la modalidad siguiente respetando la alternancia reglamentaria adoptada.
    public static getNextMode(
        enabled: boolean,
        playerCount: number,
        scores: readonly number[],
        targetScore: 15 | 30,
        previousMode: RoundMode | null
    ): RoundMode {
        if (!enabled || playerCount !== 6 || !this.isEligible(scores, targetScore)) {
            return RoundMode.REDONDA;
        }

        return previousMode === RoundMode.PUNTA_Y_HACHA
            ? RoundMode.REDONDA
            : RoundMode.PUNTA_Y_HACHA;
    }
}