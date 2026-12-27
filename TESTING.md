# Testing Truco Online

## Fast deterministic baseline

```powershell
npm test
```

This runs the game-engine suite and backend unit/API/protocol suites without a database.

- `npm run test:engine` builds the TypeScript engine and runs deterministic rules/invariant tests.
- `npm run test:backend` runs Jest tests for HTTP contracts, persistence orchestration mocks, idempotency, recovery, room lifecycle and Socket.IO protocol delivery.

## Isolated PostgreSQL integration suite

Database integration tests are intentionally separate. They create and drop only the schema named by `DB_TEST_SCHEMA`; the runner refuses to execute if it matches `DB_SCHEMA`, `public`, a system schema, or an invalid identifier.

Configure a disposable local database in `apps/backend/.env` (or your shell):

```env
DB_TEST_SCHEMA=testing
DB_SCHEMA=public
```

Then run:

```powershell
npm run test:db-integration
```

The suite verifies committed action/snapshot/event state, idempotency, concurrent command behavior, runtime recovery, round history, room closing, and persisted turn deadlines.

## Checks before a local commit

```powershell
npm test
npm run typecheck
npm run lint
npm run build
```

## Deliberate current boundary

There is no browser E2E suite yet. Google sign-in requires real OAuth credentials and a redirect-capable browser environment; it must not be faked as a deterministic game test. Manual two-account testing remains appropriate for the OAuth screen and final visual flow. The authoritative game, HTTP, persistence and Socket.IO protocol paths are covered by automated tests.
