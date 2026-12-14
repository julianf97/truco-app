import { EnvidoCall } from "../enums/envido-call.enum.js";

// Define los puntos base de los cantos con valor fijo.
export const ENVIDO_POINTS = {
    [EnvidoCall.ENVIDO]: 2,
    [EnvidoCall.REAL_ENVIDO]: 3
} as const;

// Puntos otorgados cuando se rechaza el primer canto.
export const ENVIDO_INITIAL_REJECTED_POINTS = 1;

// Cantidad máxima de veces que se puede cantar Envido.
export const MAX_ENVIDO_CALLS = 2;

// Cantidad máxima de veces que se puede cantar Real Envido.
export const MAX_REAL_ENVIDO_CALLS = 1;

// Cantidad máxima de veces que se puede cantar Falta Envido.
export const MAX_FALTA_ENVIDO_CALLS = 1;