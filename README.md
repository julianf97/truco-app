# Truco App

Monorepo inicial para una aplicación web y móvil de Truco argentino. Esta etapa prepara los proyectos y paquetes compartidos; no incluye reglas del juego ni funcionalidades de negocio.

## Stack

- npm Workspaces
- TypeScript con modo estricto para el frontend y los paquetes compartidos
- JavaScript moderno (ESM) para el backend
- ESLint y Prettier
- Frontend: React, Vite y TypeScript
- Backend: Node.js y Express

## Estructura

```text
apps/
  frontend/             Aplicación React + Vite para navegadores.
  backend/              API JavaScript con Express.
packages/
  game-engine/          Futuro motor de reglas puro e independiente de frameworks.
  shared-types/         Futuros contratos y tipos compartidos.
```

Los paquetes internos publican sus futuras API mediante `@truco/game-engine` y `@truco/shared-types`. Ambos son independientes de infraestructura y no tienen dependencias circulares.

## Instalación

```bash
npm install
```

## Comandos

```bash
npm run dev             # inicia frontend (5173) y backend (3000)
npm run dev:frontend    # inicia Vite en http://localhost:5173
npm run dev:backend     # inicia Express en http://localhost:3000
npm run build           # compila paquetes y frontend; el backend JavaScript no requiere compilación
npm run lint            # ejecuta ESLint
npm test                # ejecuta los tests deterministas del motor y backend
npm run test:engine      # reglas e invariantes del motor de Truco
npm run test:backend     # API, persistencia simulada y protocolo Socket.IO
npm run test:db-integration # integracion PostgreSQL en DB_TEST_SCHEMA aislado
npm run typecheck       # verifica TypeScript del frontend y los paquetes compartidos
```

El backend conserva un endpoint inicial: `GET /` responde `Hello World!`.
