import { TrucoCall } from "../enums/truco-call-enum.js";

// Define los puntos de una mano cuando nadie canta Truco.
export const TRUCO_INITIAL_POINTS = 1;

// Define los puntos correspondientes a cada canto aceptado.
export const TRUCO_POINTS = {
    [TrucoCall.TRUCO]: 2,
    [TrucoCall.RETRUCO]: 3,
    [TrucoCall.VALE_CUATRO]: 4
} as const;

// Define los puntos correspondientes a cada canto rechazado.
export const TRUCO_REJECTED_POINTS = {
    [TrucoCall.TRUCO]: 1,
    [TrucoCall.RETRUCO]: 2,
    [TrucoCall.VALE_CUATRO]: 3
} as const;

// Define el orden obligatorio de los cantos del Truco.
export const TRUCO_CALL_SEQUENCE = [
    TrucoCall.TRUCO,
    TrucoCall.RETRUCO,
    TrucoCall.VALE_CUATRO
] as const;