import { CardRules } from "../rules/card.rules.js";
import { Card } from "./card.entity.js";
import { Player } from "./player.entity.js";
import { Team } from "./team.entity.js";

export interface TrickPlay {
    readonly player: Player;
    readonly card: Card;
}

export class Trick {
    private players: Player[];
    private plays: TrickPlay[] = [];

    // Inicializa una baza con los participantes que siguen activos en la mano.
    public constructor(
        players: readonly Player[],
        private readonly teamA: Team,
        private readonly teamB: Team
    ) {
        this.players = [...players];
    }

    // Retira de la baza al jugador que se fue al mazo si aún no había jugado.
    public removePlayer(playerId: string): void {
        if (this.hasPlayed(playerId)) {
            return;
        }
        this.players = this.players.filter(player => player.id !== playerId);
    }

    // Registra una carta sin permitir repeticiones ni jugadores ajenos a la baza.
    public addPlay(player: Player, card: Card): void {
        if (this.isFinished()) throw new Error("The trick is finished");
        if (!this.players.some(candidate => candidate.id === player.id)) throw new Error("Invalid player");
        if (this.hasPlayed(player.id)) throw new Error("The player has already played");
        this.plays.push({ player, card });
    }

    // Informa si un jugador ya dejó su carta en la mesa.
    public hasPlayed(playerId: string): boolean {
        return this.plays.some(play => play.player.id === playerId);
    }

    // Devuelve las jugadas como una colección nueva para evitar mutaciones externas.
    public getPlays(): TrickPlay[] {
        return this.plays.map(play => ({ ...play }));
    }

    // Indica si todos los jugadores que continúan en esta baza ya jugaron.
    public isFinished(): boolean {
        return this.players.length > 0 && this.plays.length === this.players.length;
    }

    // Devuelve los jugadores con la carta de mayor jerarquía de la baza.
    public getWinningPlayers(): Player[] {
        if (!this.isFinished()) throw new Error("The trick is not finished");
        const highestRank = Math.max(...this.plays.map(play => CardRules.getRank(play.card)));
        return this.plays.filter(play => CardRules.getRank(play.card) === highestRank).map(play => play.player);
    }

    // Determina el equipo ganador o una parda si ambos equipos empatan en jerarquía.
    public getWinningTeam(): Team | null {
        const winners = this.getWinningPlayers();
        const teamAWins = winners.some(player => this.teamA.hasPlayer(player.id));
        const teamBWins = winners.some(player => this.teamB.hasPlayer(player.id));
        if (teamAWins && teamBWins) return null;
        return teamAWins ? this.teamA : this.teamB;
    }

    // Informa si la baza terminó empatada entre los equipos.
    public isDraw(): boolean {
        return this.isFinished() && this.getWinningTeam() === null;
    }
}