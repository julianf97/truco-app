# Persistencia del backend

La API persiste usuarios, salas e historial de partidas en PostgreSQL mediante Sequelize y migraciones de Umzug. El motor (`@truco/game-engine`) sigue siendo la ï¿½nica autoridad de reglas, turnos, cartas y puntajes.

## Inicio rï¿½pido en Windows / PowerShell

1. Instalï¿½ PostgreSQL y verificï¿½ que el servicio estï¿½ iniciado.
2. Copiï¿½ `apps/backend/.env.example` como `apps/backend/.env`.
3. Completï¿½ `DB_USER` y `DB_PASSWORD` con las credenciales locales de PostgreSQL. Ajustï¿½ host, puerto o nombres sï¿½lo si tu instalaciï¿½n lo requiere.
4. Desde la raï¿½z del monorepo ejecutï¿½:

```powershell
npm run db:setup --workspace=apps/backend
```

El usuario configurado debe contar con permiso `CREATEDB`. El comando crea la base sï¿½lo si no existe, crea el schema seleccionado y aplica ï¿½nicamente las migraciones pendientes. No recrea ni borra ninguna estructura existente.

## Comandos de base de datos

```powershell
npm run db:create --workspace=apps/backend
npm run db:schema --workspace=apps/backend
npm run db:migrate --workspace=apps/backend
npm run db:status --workspace=apps/backend
```

`DB_USE_TEST_SCHEMA=true` selecciona `DB_TEST_SCHEMA`; por defecto se usa `DB_SCHEMA`. Las migraciones se registran en `<schema>.sequelize_meta`.

## Variables de entorno

| Variable                                            | Propï¿½sito                                                   |
| --------------------------------------------------- | ------------------------------------------------------------- |
| `PORT`                                              | Puerto de Express.                                            |
| `DB_HOST`, `DB_PORT`                                | Conexiï¿½n de PostgreSQL.                                     |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD`                 | Base y credenciales de la aplicaciï¿½n.                       |
| `DB_ADMIN_NAME`                                     | Base administrativa para `db:create`, normalmente `postgres`. |
| `DB_SCHEMA`, `DB_TEST_SCHEMA`, `DB_USE_TEST_SCHEMA` | Schema activo.                                                |
| `DB_LOGGING`                                        | Activa logging de Sequelize sï¿½lo con `true`.                |
| `DB_POOL_*`                                         | Lï¿½mites y tiempos del pool de conexiones.                   |

Nunca agregues `.env` al repositorio ni uses credenciales reales en `.env.example`.

## Modelo de datos

| Tabla             | Finalidad                                                    |
| ----------------- | ------------------------------------------------------------ |
| `users`           | Cuentas, roles y estado de acceso.                           |
| `rooms`           | Salas pï¿½blicas o privadas y su configuraciï¿½n.            |
| `room_players`    | Asientos y equipos temporales dentro de una sala.            |
| `matches`         | Partida persistida y configuraciï¿½n originada por el motor. |
| `match_teams`     | Los dos equipos y sus marcadores resultantes.                |
| `match_players`   | Correspondencia entre usuario y jugador del motor.           |
| `match_rounds`    | Historial de manos, mano y repartidor.                       |
| `match_actions`   | Acciones aceptadas, ordenadas e idempotentes.                |
| `match_snapshots` | Estados JSONB versionados para recuperaciï¿½n futura.        |
| `refresh_tokens`  | Hashes de tokens de renovaciï¿½n revocables.                 |

```mermaid
erDiagram
  USERS ||--o{ ROOMS : owns
  USERS ||--o{ ROOM_PLAYERS : joins
  ROOMS ||--o{ ROOM_PLAYERS : contains
  ROOMS o|--o{ MATCHES : originates
  MATCHES ||--|{ MATCH_TEAMS : has
  MATCHES ||--|{ MATCH_PLAYERS : has
  USERS ||--o{ MATCH_PLAYERS : participates
  MATCH_TEAMS ||--o{ MATCH_PLAYERS : groups
  MATCHES ||--o{ MATCH_ROUNDS : records
  MATCHES ||--o{ MATCH_ACTIONS : records
  MATCH_ROUNDS ||--o{ MATCH_ACTIONS : contains
  MATCH_PLAYERS ||--o{ MATCH_ACTIONS : performs
  MATCHES ||--o{ MATCH_SNAPSHOTS : snapshots
  USERS ||--o{ REFRESH_TOKENS : owns
```

## Integridad y seguridad

- ï¿½ndices ï¿½nicos impiden duplicar usuario en sala/partida, asiento, equipo, secuencia, versiï¿½n de snapshot y acciï¿½n de cliente.
- Claves forï¿½neas compuestas garantizan que equipo, jugador, ronda y acciï¿½n pertenezcan a la misma partida.
- Checks limitan jugadores a 2/4/6, objetivo a 15/30, puntajes no negativos, asientos y secuencias vï¿½lidas, y punta y hacha a seis jugadores.
- `passwordHash`, `tokenHash` y snapshots privados se excluyen de scopes pï¿½blicos. Sï¿½lo se persisten hashes; no hay autenticaciï¿½n implementada en esta etapa.
- Las relaciones histï¿½ricas usan `RESTRICT`; borrar una cuenta no elimina partidas. Los refresh tokens sï¿½ pueden borrarse con su usuario.

## Alcance y limitaciï¿½n conocida

No se implementan rutas, controladores, autenticaciï¿½n, WebSockets ni reglas de Truco. Los enums de persistencia reflejan la API pï¿½blica compilada del motor, sin importar TypeScript desde el backend.

El motor expone proyecciones de estado pï¿½blicas/privadas, pero actualmente no ofrece una API pï¿½blica para exportar y restaurar una partida desde un snapshot. `match_snapshots` queda preparado para esa evoluciï¿½n; no debe asumirse todavï¿½a recuperaciï¿½n automï¿½tica.
