# @truco/game-engine



Motor puro de TypeScript para Truco argentino. No depende de frameworks, Node.js, HTTP, persistencia ni comunicación en tiempo real.



## Arquitectura



- `Match`: ciclo de vida de la partida, equipos, marcador, rotación de repartidor/mano y coordinación de rondas.

- `Round`: reparto, bazas y resolución de Envido, Truco, Flor e irse al mazo.

- `Trick`, `Player`, `Team`, `Card` y `Deck`: entidades del dominio.

- `rules/`: reglas aisladas para cartas, puntaje, rondas, Flor y Punta y Hacha.

- `types/`: acciones discriminadas, estados serializables y eventos de dominio.



`Match` expone estados públicos y privados: el estado privado solo entrega la mano del jugador solicitado; nunca incluye cartas rivales ni el mazo.



## Inicio rápido



```ts

import { Match, Player, Team } from "@truco/game-engine";



const teamA = new Team("a", "Nosotros");

const teamB = new Team("b", "Ellos");

teamA.addPlayer(new Player("a1", "Ana"));

teamB.addPlayer(new Player("b1", "Beto"));



const match = new Match("match-1", teamA, teamB, {

  targetScore: 30,

  florEnabled: false,

  puntaYHachaEnabled: false

});

match.start();

const state = match.getPrivateState("a1");

```



Las acciones se ejecutan de forma tipada mediante `match.execute(...)`; antes se pueden consultar con `match.getAvailableActions(playerId)`.



## Decisiones reglamentarias



La base de Envido, Truco, Flor, mano, pardas e irse al mazo sigue el reglamento de Gran Truco Argentino. Punta y Hacha no está detallado por esa referencia: se adopta una alternancia para 3 vs. 3 entre `ceil(objetivo / 3)` y `ceil(2 × objetivo / 3)`. Cada enfrentamiento usa el mismo reparto de seis jugadores, pero mantiene bazas y cantos independientes. Esta política queda encapsulada en `PuntaYHachaRules` para poder reemplazarla si se acuerda otra mesa/reglamento.



## Integración



- Partidas offline: la UI conserva una instancia de `Match`.

- Partidas online: el servidor conserva `Match`, ejecuta acciones y proyecta `getPrivateState` por destinatario.

- Eventos: `drainEvents()` retorna objetos serializables, sin `EventEmitter` ni APIs de Node.



## Verificación pendiente



El motor aún requiere una etapa dedicada de pruebas unitarias e integración, especialmente para secuencias de apuestas, pardas, múltiples flores, abandonos y transiciones de Punta y Hacha.