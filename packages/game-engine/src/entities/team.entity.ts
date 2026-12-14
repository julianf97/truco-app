import { Player } from "./player.entity.js";

export class Team {

    private players: Player[] = [];
    private score: number = 0;

    // Inicializa un equipo con su identificador y nombre.
    constructor(
        public readonly id: string,
        public readonly name: string
    ) {}

    // Agrega un jugador al equipo.
    // Valida que no esté repetido y que haya lugar disponible.
    public addPlayer(player: Player): void {

        if (this.players.length >= 3) {
            throw new Error("The team is full");
        }

        if (this.hasPlayer(player.id)) {
            throw new Error("The player already belongs to the team");
        }

        this.players.push(player);
    }

    // Devuelve una copia del array de jugadores del equipo.
    public getPlayers(): Player[] {
        return [...this.players];
    }

    // Devuelve la cantidad de jugadores del equipo.
    public getPlayerCount(): number {
        return this.players.length;
    }

    // Verifica si un jugador pertenece al equipo.
    public hasPlayer(playerId: string): boolean {
        return this.players.some(player => player.id === playerId);
    }

    // Agrega puntos a la puntuación del equipo.
    public addPoints(points: number): void {

        if (!Number.isInteger(points) || points <= 0) {
            throw new Error("Invalid points");
        }

        this.score += points;
    }

    // Devuelve la puntuación actual del equipo.
    public getScore(): number {
        return this.score;
    }

    // Reinicia la puntuación del equipo a cero.
    public resetScore(): void {
        this.score = 0;
    }
}