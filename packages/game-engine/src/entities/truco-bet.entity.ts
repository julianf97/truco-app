import { TrucoCall } from "../enums/truco-call-enum.js";
import { TrucoStatus } from "../enums/truco-status.enum.js";
import { CallResponse } from "../enums/call-response.enum.js";

import {
    TRUCO_INITIAL_POINTS,
    TRUCO_POINTS,
    TRUCO_REJECTED_POINTS,
    TRUCO_CALL_SEQUENCE
} from "../constants/truco.constants.js";

export class TrucoBet {

    private calls: TrucoCall[] = [];

    private status: TrucoStatus = TrucoStatus.NOT_STARTED;

    private lastCallerTeamId: string | null = null;

    private respondingTeamId: string | null = null;

    private raisingTeamId: string | null = null;

    private acceptedPoints: number = TRUCO_INITIAL_POINTS;

    // Inicializa la apuesta con los identificadores
    // de los dos equipos participantes.
    constructor(
        private readonly teamAId: string,
        private readonly teamBId: string
    ) {
        if (teamAId === teamBId) {
            throw new Error("Invalid teams");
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

        throw new Error("Invalid team");
    }

    // Devuelve el siguiente canto permitido.
    // Si ya se cantó Vale Cuatro, devuelve null.
    public getNextCall(): TrucoCall | null {

        return TRUCO_CALL_SEQUENCE[this.calls.length] ?? null;
    }

    // Valida que el canto respete la secuencia
    // y que el equipo tenga derecho a realizarlo.
    private validateCall(
        teamId: string,
        call: TrucoCall
    ): void {

        if (this.status === TrucoStatus.REJECTED) {
            throw new Error("The truco was rejected");
        }

        const nextCall = this.getNextCall();

        if (nextCall === null || call !== nextCall) {
            throw new Error("Invalid truco call");
        }

        if (
            this.status === TrucoStatus.PENDING &&
            this.respondingTeamId !== teamId
        ) {
            throw new Error("It is not your turn to respond");
        }

        if (
            this.status === TrucoStatus.ACCEPTED &&
            this.raisingTeamId !== teamId
        ) {
            throw new Error("The team cannot raise the bet");
        }
    }

    // Registra un nuevo canto de Truco.
    // Si aumenta una apuesta pendiente, acepta
    // implícitamente los puntos del canto anterior.
    public call(
        teamId: string,
        call: TrucoCall
    ): void {

        const opponentTeamId = this.getOpponentTeamId(teamId);

        this.validateCall(teamId, call);

        if (this.status === TrucoStatus.PENDING) {

            const previousCall = this.getLastCall();

            if (previousCall !== null) {
                this.acceptedPoints = TRUCO_POINTS[previousCall];
            }
        }

        this.calls.push(call);

        this.lastCallerTeamId = teamId;

        this.respondingTeamId = opponentTeamId;

        this.raisingTeamId = null;

        this.status = TrucoStatus.PENDING;
    }

    // Procesa la respuesta Quiero o No quiero.
    // Si acepta, conserva el derecho a aumentar la apuesta.
    // Si rechaza, finaliza el sistema de cantos.
    public respond(
        teamId: string,
        response: CallResponse
    ): void {

        if (this.status !== TrucoStatus.PENDING) {
            throw new Error("There is no pending truco");
        }

        if (this.respondingTeamId !== teamId) {
            throw new Error("Invalid responding team");
        }

        const lastCall = this.getLastCall();

        if (lastCall === null) {
            throw new Error("There is no truco call");
        }

        switch (response) {

            case CallResponse.QUIERO:

                this.acceptedPoints = TRUCO_POINTS[lastCall];

                this.status = TrucoStatus.ACCEPTED;

                this.raisingTeamId =
                    this.getNextCall() !== null
                        ? teamId
                        : null;

                break;

            case CallResponse.NO_QUIERO:

                this.status = TrucoStatus.REJECTED;

                this.raisingTeamId = null;

                break;

            default:
                throw new Error("Invalid response");
        }

        this.respondingTeamId = null;
    }

    // Devuelve el último canto realizado.
    public getLastCall(): TrucoCall | null {

        return this.calls[this.calls.length - 1] ?? null;
    }

    // Devuelve los puntos que fueron aceptados hasta el momento.
    public getAcceptedPoints(): number {

        return this.acceptedPoints;
    }

    // Devuelve los puntos correspondientes al canto pendiente.
    public getPendingPoints(): number {

        if (!this.isPending()) {
            throw new Error("There is no pending truco");
        }

        const lastCall = this.getLastCall();

        if (lastCall === null) {
            throw new Error("There is no truco call");
        }

        return TRUCO_POINTS[lastCall];
    }

    // Devuelve los puntos correspondientes
    // al rechazo del último canto.
    public getRejectedPoints(): number {

        if (this.status !== TrucoStatus.REJECTED) {
            throw new Error("The truco was not rejected");
        }

        const lastCall = this.getLastCall();

        if (lastCall === null) {
            throw new Error("There is no truco call");
        }

        return TRUCO_REJECTED_POINTS[lastCall];
    }

    // Indica si existe un canto pendiente de respuesta.
    public isPending(): boolean {

        return this.status === TrucoStatus.PENDING;
    }

    // Indica si el último canto fue rechazado.
    public isRejected(): boolean {

        return this.status === TrucoStatus.REJECTED;
    }

    // Devuelve el estado actual de la apuesta.
    public getStatus(): TrucoStatus {

        return this.status;
    }

    // Devuelve una copia del historial de cantos.
    public getCalls(): TrucoCall[] {

        return [...this.calls];
    }

    // Devuelve el equipo que realizó el último canto.
    public getLastCallerTeamId(): string | null {

        return this.lastCallerTeamId;
    }

    // Devuelve el equipo que debe responder.
    public getRespondingTeamId(): string | null {

        return this.respondingTeamId;
    }

    // Devuelve el equipo que tiene derecho a aumentar
    // una apuesta previamente aceptada.
    public getRaisingTeamId(): string | null {

        return this.raisingTeamId;
    }
}