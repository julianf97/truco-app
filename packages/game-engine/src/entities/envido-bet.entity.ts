import { EnvidoCall } from "../enums/envido-call.enum.js";
import { EnvidoStatus } from "../enums/envido-status.enum.js";
import { CallResponse } from "../enums/call-response.enum.js";
import { ENVIDO_POINTS,
    ENVIDO_INITIAL_REJECTED_POINTS,
    MAX_ENVIDO_CALLS,
    MAX_REAL_ENVIDO_CALLS,
    MAX_FALTA_ENVIDO_CALLS
} from "../constants/envido-constants.js";

export class EnvidoBet {

    private calls: EnvidoCall[] = [];

    private status: EnvidoStatus = EnvidoStatus.NOT_STARTED;

    private lastCallerTeamId: string | null = null;

    private respondingTeamId: string | null = null;

    private acceptedPoints: number = 0;

    private rejectedPoints: number = 0;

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

    // Verifica si la apuesta ya fue aceptada o rechazada.
    public isFinished(): boolean {

        return (
            this.status === EnvidoStatus.ACCEPTED ||
            this.status === EnvidoStatus.REJECTED
        );
    }

    // Cuenta cuántas veces se realizó un canto determinado.
    private countCalls(call: EnvidoCall): number {

        return this.calls.filter(
            currentCall => currentCall === call
        ).length;
    }

    // Valida que el nuevo canto respete las reglas
    // y el orden de las apuestas del Envido.
    private validateCall(call: EnvidoCall): void {

        if (this.isFinished()) {
            throw new Error("The envido is finished");
        }

        const lastCall = this.calls[this.calls.length - 1];

        if (lastCall === EnvidoCall.FALTA_ENVIDO) {
            throw new Error("Cannot raise falta envido");
        }

        switch (call) {

            case EnvidoCall.ENVIDO:

                if (
                    this.countCalls(call) >= MAX_ENVIDO_CALLS ||
                    lastCall === EnvidoCall.REAL_ENVIDO
                ) {
                    throw new Error("Invalid envido call");
                }

                break;

            case EnvidoCall.REAL_ENVIDO:

                if (
                    this.countCalls(call) >= MAX_REAL_ENVIDO_CALLS
                ) {
                    throw new Error("Invalid real envido call");
                }

                break;

            case EnvidoCall.FALTA_ENVIDO:

                if (
                    this.countCalls(call) >= MAX_FALTA_ENVIDO_CALLS
                ) {
                    throw new Error("Invalid falta envido call");
                }

                break;

            default:
                throw new Error("Unknown envido call");
        }
    }

    // Registra un nuevo canto, valida el equipo que lo realiza
    // y actualiza los puntos correspondientes a la apuesta.
    public call(teamId: string, call: EnvidoCall): void {

        const opponentTeamId = this.getOpponentTeamId(teamId);

        this.validateCall(call);

        if (
            this.status === EnvidoStatus.PENDING &&
            this.respondingTeamId !== teamId
        ) {
            throw new Error("It is not your turn to respond");
        }

        this.rejectedPoints =
            this.calls.length === 0
                ? ENVIDO_INITIAL_REJECTED_POINTS
                : this.acceptedPoints;

        if (call !== EnvidoCall.FALTA_ENVIDO) {
            this.acceptedPoints += ENVIDO_POINTS[call];
        }

        this.calls.push(call);

        this.lastCallerTeamId = teamId;

        this.respondingTeamId = opponentTeamId;

        this.status = EnvidoStatus.PENDING;
    }

    // Procesa la respuesta del equipo contrario.
    // Finaliza la apuesta como aceptada o rechazada.
    public respond(
        teamId: string,
        response: CallResponse
    ): void {

        if (this.status !== EnvidoStatus.PENDING) {
            throw new Error("There is no pending envido");
        }

        if (this.respondingTeamId !== teamId) {
            throw new Error("Invalid responding team");
        }

        switch (response) {

            case CallResponse.QUIERO:
                this.status = EnvidoStatus.ACCEPTED;
                break;

            case CallResponse.NO_QUIERO:
                this.status = EnvidoStatus.REJECTED;
                break;

            default:
                throw new Error("Invalid response");
        }

        this.respondingTeamId = null;
    }

    // Indica si se cantó Falta Envido durante la apuesta.
    public hasFaltaEnvido(): boolean {

        return this.calls.includes(EnvidoCall.FALTA_ENVIDO);
    }

    // Devuelve los puntos correspondientes al Envido aceptado.
    // Si existe Falta Envido, recibe su valor calculado externamente.
    public getAcceptedPoints(faltaEnvidoPoints?: number): number {

        if (this.status !== EnvidoStatus.ACCEPTED) {
            throw new Error("The envido was not accepted");
        }

        if (this.hasFaltaEnvido()) {

            if (
                faltaEnvidoPoints === undefined ||
                !Number.isInteger(faltaEnvidoPoints) ||
                faltaEnvidoPoints <= 0
            ) {
                throw new Error("Invalid falta envido points");
            }

            return faltaEnvidoPoints;
        }

        return this.acceptedPoints;
    }

    // Devuelve los puntos correspondientes al Envido rechazado.
    public getRejectedPoints(): number {

        if (this.status !== EnvidoStatus.REJECTED) {
            throw new Error("The envido was not rejected");
        }

        return this.rejectedPoints;
    }

    // Devuelve una copia del historial de cantos realizados.
    public getCalls(): EnvidoCall[] {
        return [...this.calls];
    }

    // Devuelve el estado actual de la apuesta.
    public getStatus(): EnvidoStatus {
        return this.status;
    }

    // Devuelve el equipo que realizó el último canto.
    public getLastCallerTeamId(): string | null {
        return this.lastCallerTeamId;
    }

    // Devuelve el equipo que debe responder al canto.
    public getRespondingTeamId(): string | null {
        return this.respondingTeamId;
    }
}