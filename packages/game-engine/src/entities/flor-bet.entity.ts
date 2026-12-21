import { FlorCall } from '../enums/flor-call.enum.js';
import { FlorStatus } from '../enums/flor-status.enum.js';
import { CallResponse } from '../enums/call-response.enum.js';

import {
  FLOR_INITIAL_POINTS,
  FLOR_POINTS,
  FLOR_REJECTED_POINTS,
  FLOR_ALLOWED_RAISES,
} from '../constants/flor.constants.js';

export class FlorBet {
  private calls: FlorCall[] = [];

  private status: FlorStatus = FlorStatus.NOT_STARTED;

  private declaredPlayers: Map<string, string> = new Map();

  private lastCallerTeamId: string | null = null;

  private respondingTeamId: string | null = null;

  private acceptedPoints: number = 0;

  private rejectedPoints: number = 0;

  // Inicializa la apuesta con los identificadores
  // de los dos equipos participantes.
  constructor(
    private readonly teamAId: string,
    private readonly teamBId: string,
  ) {
    if (teamAId === teamBId) {
      throw new Error('Invalid teams');
    }
  }

  // Devuelve el identificador del equipo contrario.
  private getOpponentTeamId(teamId: string): string {
    if (teamId === this.teamAId) {
      return this.teamBId;
    }

    if (teamId === this.teamBId) {
      return this.teamAId;
    }

    throw new Error('Invalid team');
  }

  // Registra la declaración de Flor de un jugador.
  // Impide que un mismo jugador declare Flor dos veces.
  public declareFlor(playerId: string, teamId: string): void {
    this.getOpponentTeamId(teamId);

    if (this.isFinished()) {
      throw new Error('The flor is finished');
    }

    if (this.declaredPlayers.has(playerId)) {
      throw new Error('The player has already declared flor');
    }

    if (
      this.getLastCall() === FlorCall.CONTRAFLOR ||
      this.getLastCall() === FlorCall.CONTRAFLOR_AL_RESTO
    ) {
      throw new Error('Flor declarations are closed');
    }

    this.declaredPlayers.set(playerId, teamId);

    if (this.status === FlorStatus.NOT_STARTED) {
      this.calls.push(FlorCall.FLOR);

      this.lastCallerTeamId = teamId;

      this.status = FlorStatus.PENDING;
    }
  }

  // Devuelve la cantidad de flores declaradas por un equipo.
  public getTeamFlorCount(teamId: string): number {
    this.getOpponentTeamId(teamId);

    return [...this.declaredPlayers.values()].filter(
      (declaredTeamId) => declaredTeamId === teamId,
    ).length;
  }

  // Indica si ambos equipos tienen flores declaradas.
  public bothTeamsHaveFlor(): boolean {
    return (
      this.getTeamFlorCount(this.teamAId) > 0 &&
      this.getTeamFlorCount(this.teamBId) > 0
    );
  }

  // Valida que un equipo pueda aumentar la apuesta
  // respetando la secuencia de cantos permitidos.
  private validateRaise(teamId: string, call: FlorCall): void {
    this.getOpponentTeamId(teamId);

    if (this.status !== FlorStatus.PENDING) {
      throw new Error('There is no pending flor');
    }

    if (!this.bothTeamsHaveFlor()) {
      throw new Error('Both teams must have flor');
    }

    if (teamId === this.lastCallerTeamId) {
      throw new Error('The team cannot raise its own bet');
    }

    const lastCall = this.getLastCall();

    if (lastCall === null) {
      throw new Error('There is no flor call');
    }

    const allowedRaises: readonly FlorCall[] = FLOR_ALLOWED_RAISES[lastCall];

    if (!allowedRaises.includes(call)) {
      throw new Error('Invalid flor raise');
    }
  }

  // Registra un aumento de apuesta de Contraflor
  // o Contraflor al Resto.
  public raise(teamId: string, call: FlorCall): void {
    this.validateRaise(teamId, call);

    const previousCall = this.getLastCall();

    if (call === FlorCall.CONTRAFLOR) {
      this.acceptedPoints = FLOR_POINTS[FlorCall.CONTRAFLOR];

      this.rejectedPoints = FLOR_REJECTED_POINTS[FlorCall.CONTRAFLOR];
    } else if (call === FlorCall.CONTRAFLOR_AL_RESTO) {
      this.rejectedPoints =
        previousCall === FlorCall.CONTRAFLOR
          ? FLOR_POINTS[FlorCall.CONTRAFLOR]
          : FLOR_REJECTED_POINTS[FlorCall.CONTRAFLOR_AL_RESTO];
    }

    this.calls.push(call);

    this.lastCallerTeamId = teamId;

    this.respondingTeamId = this.getOpponentTeamId(teamId);
  }

  // Devuelve únicamente las subas de Flor válidas para el equipo actual.
  public getAvailableRaises(teamId: string): FlorCall[] {
    return Object.values(FlorCall).filter((call) => {
      try {
        this.validateRaise(teamId, call);

        return true;
      } catch {
        return false;
      }
    });
  }

  // Procesa la respuesta a una Contraflor
  // o Contraflor al Resto.
  public respond(teamId: string, response: CallResponse): void {
    if (this.status !== FlorStatus.PENDING) {
      throw new Error('There is no pending flor');
    }

    if (this.respondingTeamId !== teamId) {
      throw new Error('Invalid responding team');
    }

    switch (response) {
      case CallResponse.QUIERO:
        this.status = FlorStatus.ACCEPTED;

        break;

      case CallResponse.NO_QUIERO:
        this.status = FlorStatus.REJECTED;

        break;

      default:
        throw new Error('Invalid response');
    }

    this.respondingTeamId = null;
  }

  // Elimina una Flor declarada por un jugador que se fue al mazo.
  // Si no quedan declaraciones vigentes, la Flor vuelve a estar disponible
  // para los jugadores activos que todavía la tengan.
  public withdrawPlayer(playerId: string): void {
    if (!this.declaredPlayers.delete(playerId)) {
      return;
    }

    if (
      this.declaredPlayers.size === 0 &&
      this.status === FlorStatus.PENDING
    ) {
      this.calls = [];

      this.status = FlorStatus.NOT_STARTED;

      this.lastCallerTeamId = null;

      this.respondingTeamId = null;

      this.acceptedPoints = 0;

      this.rejectedPoints = 0;
    }
  }

  // Cierra la Flor pendiente cuando un equipo se queda sin jugadores activos.
  public rejectDueToFold(foldedTeamId: string): void {
    const winningTeamId = this.getOpponentTeamId(foldedTeamId);

    if (this.status !== FlorStatus.PENDING) {
      throw new Error('There is no pending flor');
    }

    if (this.getLastCall() === FlorCall.FLOR) {
      this.rejectedPoints =
        this.getTeamFlorCount(winningTeamId) * FLOR_INITIAL_POINTS;
    }

    this.status = FlorStatus.REJECTED;

    this.respondingTeamId = null;
  }

  // Resuelve una Flor simple sin aumentos de apuesta.
  // Calcula los puntos según las flores del equipo ganador.
  public resolveSimpleFlor(winningTeamId: string): void {
    if (this.status !== FlorStatus.PENDING) {
      throw new Error('There is no pending flor');
    }

    if (this.getLastCall() !== FlorCall.FLOR) {
      throw new Error('There is an active flor raise');
    }

    const florCount = this.getTeamFlorCount(winningTeamId);

    if (florCount === 0) {
      throw new Error('The winning team has no flor');
    }

    this.acceptedPoints = florCount * FLOR_INITIAL_POINTS;

    this.status = FlorStatus.ACCEPTED;

    this.respondingTeamId = null;
  }

  // Indica si se cantó Contraflor al Resto.
  public hasContraflorAlResto(): boolean {
    return this.calls.includes(FlorCall.CONTRAFLOR_AL_RESTO);
  }

  // Devuelve los puntos de una apuesta aceptada.
  // Recibe externamente el valor de Contraflor al Resto.
  public getAcceptedPoints(contraflorAlRestoPoints?: number): number {
    if (this.status !== FlorStatus.ACCEPTED) {
      throw new Error('The flor was not accepted');
    }

    if (this.hasContraflorAlResto()) {
      if (
        contraflorAlRestoPoints === undefined ||
        !Number.isInteger(contraflorAlRestoPoints) ||
        contraflorAlRestoPoints <= 0
      ) {
        throw new Error('Invalid contraflor al resto points');
      }

      return contraflorAlRestoPoints;
    }

    return this.acceptedPoints;
  }

  // Devuelve los puntos correspondientes
  // al rechazo de la última apuesta.
  public getRejectedPoints(): number {
    if (this.status !== FlorStatus.REJECTED) {
      throw new Error('The flor was not rejected');
    }

    return this.rejectedPoints;
  }

  // Marca la apuesta como resuelta después
  // de otorgar los puntos correspondientes.
  public markAsResolved(): void {
    if (
      this.status !== FlorStatus.ACCEPTED &&
      this.status !== FlorStatus.REJECTED
    ) {
      throw new Error('The flor cannot be resolved');
    }

    this.status = FlorStatus.RESOLVED;
  }

  // Indica si la apuesta ya no admite nuevos cantos.
  public isFinished(): boolean {
    return (
      this.status === FlorStatus.ACCEPTED ||
      this.status === FlorStatus.REJECTED ||
      this.status === FlorStatus.RESOLVED
    );
  }

  // Indica si la Flor se encuentra pendiente.
  public isPending(): boolean {
    return this.status === FlorStatus.PENDING;
  }

  // Devuelve el último canto realizado.
  public getLastCall(): FlorCall | null {
    return this.calls[this.calls.length - 1] ?? null;
  }

  // Devuelve una copia del historial de cantos.
  public getCalls(): FlorCall[] {
    return [...this.calls];
  }

  // Devuelve los identificadores de los jugadores
  // que declararon Flor.
  public getDeclaredPlayerIds(): string[] {
    return [...this.declaredPlayers.keys()];
  }

  // Devuelve el estado actual de la apuesta.
  public getStatus(): FlorStatus {
    return this.status;
  }

  // Devuelve el equipo que realizó el último canto.
  public getLastCallerTeamId(): string | null {
    return this.lastCallerTeamId;
  }

  // Devuelve el equipo que debe responder a la apuesta.
  public getRespondingTeamId(): string | null {
    return this.respondingTeamId;
  }
}
