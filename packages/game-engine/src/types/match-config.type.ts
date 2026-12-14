export interface MatchConfig {
    readonly targetScore: 15 | 30;
    readonly florEnabled: boolean;
    readonly puntaYHachaEnabled: boolean;
    readonly random?: () => number;
}