import { FlorCall } from "../enums/flor-call.enum.js";

// Define los puntos correspondientes a una Flor simple.
export const FLOR_INITIAL_POINTS = 3;

// Define los puntos de los cantos con valor fijo.
export const FLOR_POINTS = {
    [FlorCall.FLOR]: 3,
    [FlorCall.CONTRAFLOR]: 6
} as const;

// Define los puntos correspondientes a los cantos rechazados.
export const FLOR_REJECTED_POINTS = {
    [FlorCall.CONTRAFLOR]: 4,
    [FlorCall.CONTRAFLOR_AL_RESTO]: 4
} as const;

// Define los posibles aumentos de apuesta de cada canto.
export const FLOR_ALLOWED_RAISES = {
    [FlorCall.FLOR]: [
        FlorCall.CONTRAFLOR,
        FlorCall.CONTRAFLOR_AL_RESTO
    ],
    [FlorCall.CONTRAFLOR]: [
        FlorCall.CONTRAFLOR_AL_RESTO
    ],
    [FlorCall.CONTRAFLOR_AL_RESTO]: []
} as const;