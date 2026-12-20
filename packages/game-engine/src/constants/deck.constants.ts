import type { CardValue } from '../types/card-value.type.js';

/* 

¿Por qué necesitamos CARD_VALUES si ya tenemos CardValue?

Porque el type solamente existe durante la comprobación de tipos de TypeScript. No podemos recorrerlo durante la ejecución del programa.

En cambio, CARD_VALUES es un array que sí existe durante la ejecución y que podremos recorrer:


¿Por qué utilizamos readonly?

Porque no queremos que se puedan agregar, eliminar o modificar los valores del array a través de esta referencia.

*/

export const CARD_VALUES: readonly CardValue[] = [
  1, 2, 3, 4, 5, 6, 7, 10, 11, 12,
];

export const DECK_SIZE = 40;

export const CARDS_PER_PLAYER = 3;
