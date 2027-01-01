# Auth0: integración local y activación controlada

La integración utiliza formularios propios, Authorization Code con PKCE y un backend confidencial. **El código no equivale a una validación del tenant:** no activar Auth0 hasta completar las comprobaciones reales de esta guía. No se modifican las reglas del motor ni las claves primarias de los jugadores.

## Estado local actual

### Activación local y validación posterior

- Confirmado mediante consulta real a PostgreSQL: `auth0_identities.user_id` tiene clave foránea a `users(id)`; ambas tablas tienen clave primaria y `auth0_sessions.token_hash` es único. Los índices de `(issuer, subject)` y vencimiento corresponden a los modelos. Se registraron además las asociaciones Sequelize `User.auth0Identities` y `Auth0Identity.user`.
- `DB_SYNC_ALTER=false` y el arranque usa `force:false`. El proceso local de backend inició y sincronizó sin recrear tablas. `AUTH_PROVIDER=auth0` y `VITE_AUTH_PROVIDER=auth0` están activos en los `.env` locales (no versionados); backend y frontend se reiniciaron.
- Pruebas reales locales: `/auth0/config` respondió 200, `/auth0/transaction` respondió 200 con cookie opaca y desafío PKCE S256; `/auth0/session` sin cookie y un endpoint de partida sin Bearer respondieron 401. Dos conexiones WebSocket sin token o con token inválido fueron rechazadas. No son pruebas de login positivo.
- Auth0 OpenID Discovery respondió 200; la autorización sin sesión previa redirigió con `login_required` (ya no con error de callback ni de acceso a la API). Management API emitió token con `read:users update:users` y su lectura de usuarios respondió 200. No se imprimieron secretos.
- El proveedor de correo integrado de Auth0 **sí permite pruebas reales de desarrollo** y no bloquea continuar. El usuario reportó recepción previa de un correo de verificación. En esta validación todavía no se disparó ni observó la entrega de un nuevo correo; eso requiere un buzón de prueba controlado y abrir el enlace. SMTP externo, remitente personalizado y plantillas en español quedan para producción, no como requisito local.
- El navegador automatizado no estuvo disponible en esta ejecución; no se atribuyen resultados visuales desktop/tablet/mobile ni login/Google/recarga a pruebas que no ocurrieron. Mantener Auth0 local activado para las pruebas manuales; rollback inmediato: volver ambos `AUTH_PROVIDER`/`VITE_AUTH_PROVIDER` a `legacy` y reiniciar. No usar ambos modos a la vez.
- Tras activar el proveedor, las pruebas antiguas de rutas `/auth` fallaron porque heredaban el `.env` local. Se fijó `legacy` como proveedor por defecto del entorno de test; las pruebas Auth0 lo activan explícitamente. Resultado final: 216/216 pruebas backend, 18/18 frontend, typecheck/lint/build frontend aprobados. No demuestra por sí mismo los flujos externos.
- Para la siguiente prueba real: registrar desde `http://localhost:5173` una cuenta de prueba con un buzón controlado, abrir el correo de Auth0 y el enlace de verificación, y comunicar sólo el resultado y los mensajes visibles. **No compartir contraseña, enlace ni token**. Después se podrán probar sesión, reenvío, recuperación y Google con intervención puntual del usuario.

**Atención a datos previos:** antes de esta corrección, el archivo local de arranque contenía `force:true` aunque `DB_SYNC_ALTER=false`. Eso podía recrear tablas al iniciar. Se corrigió a `force:false` antes del reinicio realizado aquí. La lectura actual arrojó 1 usuario, 0 salas y 0 partidas; sin una copia anterior no se puede determinar si había otros registros ni afirmar que se preservaron. No ejecutar más arranques con una versión que tenga `force:true`.

## Configuración del tenant: desarrollo

Realizar estos cambios únicamente en **Truco Web Backend**, tipo Regular Web Application, no en otras aplicaciones:

1. En URLs, configurar:
   - Allowed Callback URLs: `http://localhost:3000/auth0/callback`.
   - Allowed Logout URLs: `http://localhost:5173`.
   - Allowed Web Origins y Allowed Origins (CORS): `http://localhost:5173`.
2. Habilitar la conexión de base de datos usada por `AUTH0_DATABASE_CONNECTION` y la conexión Google usada por `AUTH0_GOOGLE_CONNECTION` para ese cliente. Habilitar Cross-Origin Authentication para los formularios Embedded, cuando el panel lo exponga.
3. Habilitar Authorization Code y Refresh Token en Grant Types. No habilitar Password/ROPG ni Implicit para esta integración. Mantener autenticación confidencial del token endpoint; el secreto permanece en Express.
4. En **Truco API**, autorizar User-Delegated Access del nuevo cliente para `https://api.truco.app`. Habilitar Allow Offline Access. Configurar access tokens de **900 segundos**, no 30 días. La sesión de 30 días se mantiene mediante renovación, no mediante tokens infinitos. El backend rechaza tokens de acceso cuya duración supere `AUTH0_MAX_ACCESS_TOKEN_TTL_SECONDS` (por defecto 3600, con límite superior de 3600); esta política no se aplica a ID tokens.
5. En el cliente, habilitar Refresh Token Rotation, expiración absoluta de 30 días y expiración por inactividad de 30 días. No desactivar detección de reutilización para ocultar errores.
6. Usar verificación de email por enlace. Revisar plantilla, envío y URL de retorno. El código de la aplicación ya no debe solicitar un OTP inexistente en modo Auth0. La caducidad o invalidez del enlace se resuelve en Auth0; la aplicación vuelve a consultar el estado real y permite reenviar.
7. Crear una aplicación backend dedicada Machine to Machine autorizada **sólo** para Auth0 Management API con `read:users` y `update:users`. Copiar sus credenciales únicamente a `AUTH0_MANAGEMENT_CLIENT_ID` y `AUTH0_MANAGEMENT_CLIENT_SECRET` del backend. Son necesarias para consultar verificaciones y solicitar reenvíos. No colocarlas en `VITE_*`, repositorio ni chat.

Google requiere credenciales propias adecuadas antes de producción. Las claves de desarrollo de Auth0 tienen limitaciones: verificar el flujo y configuración de la conexión, no suponer que crear el cliente habilita Google automáticamente.

## Variables y tablas

Usar los `.env.example` de cada aplicación como referencia. Backend requiere dominio, issuer HTTPS con barra final, audience, Client ID confidencial, Client Secret y una clave aleatoria base64 de 32 bytes en `AUTH0_SESSION_ENCRYPTION_KEY`. Se generó una clave local si faltaba, sin imprimirla. Respaldarla de forma segura: cambiarla invalida las sesiones cifradas existentes.

El frontend obtiene la configuración pública desde `/auth0/config`; no necesita el secreto del cliente. No utilizar el Client ID SPA antiguo para el intercambio confidencial del backend.

Con respaldo previo y configuración revisada:

```powershell
npm run db:auth0 --workspace=@truco/backend
```

Este comando crea exclusivamente `auth0_identities` y `auth0_sessions` con `force:false, alter:false`. No borra ni migra usuarios existentes. No usar `db:reset` ni `sync({force:true})`. La aplicación debe tener sus tablas anteriores creadas; la nueva identidad referencia `users.id`.

En local, AUTH_PROVIDER=auth0 y VITE_AUTH_PROVIDER=auth0 ya estan activos; ambos procesos se reiniciaron. No mezclar modos. Antes de produccion se requieren los flujos positivos y las pruebas de correo y UX descritas abajo.

## Arquitectura y seguridad

- El navegador envía las credenciales a Auth0 mediante Auth0.js Embedded. Google usa autorización del proveedor desde el botón existente, sin popup propio.
- El backend crea una transacción con state, nonce y PKCE. El callback valida y consume la transacción, intercambia el código y valida firma RS256, issuer, audience, expiración, subject y nonce.
- Cookies opacas HttpOnly/SameSite=Lax; tokens y secretos cifrados en servidor. El frontend conserva solamente el access token en memoria. No se guardan refresh tokens Auth0 en localStorage/sessionStorage.
- Renovación serializada con bloqueo SQL por sesión. La respuesta debe incluir un refresh token nuevo y diferente: no se admite degradación silenciosa a tokens no rotativos. Un fallo después de intentar rotación invalida la sesión antes de permitir reutilizar credenciales antiguas. Una caída de DB puede exigir iniciar sesión nuevamente: no hay transacción distribuida con Auth0.
- Origen exacto y CSRF protegen operaciones de sesión. La API del juego sigue usando Bearer y el identificador PostgreSQL interno.
- Identidad única por `(issuer, subject)`. No se vinculan usuarios por email solamente. Las cuentas anteriores con contraseña requieren prueba de esa contraseña; Google anterior se reconoce por el subject estable del proveedor verificado, no por el correo.
- Nuevos perfiles y vinculaciones son transaccionales y protegidos por índices únicos. Los roles provienen del usuario interno; un registro público no concede administración.
- WebSockets validan el mismo token y usuario interno; vencimiento o cuenta no disponible desconectan. La reconexión recupera el estado mediante los endpoints autorizados existentes, no repite acciones ni reinicia la partida.
- Cerrar sesión revoca la sesión y refresh token, limpia estado y notifica otras pestañas. Un access token ya emitido puede seguir válido hasta expirar; por eso debe ser corto. Esto no constituye revocación instantánea global de todos los dispositivos.
- Los cambios de disponibilidad en PostgreSQL se comprueban en cada solicitud y periódicamente en sockets. Una eliminación o suspensión realizada sólo en Auth0 no invalida mágicamente JWT ya emitidos: su vigencia residual es la misma limitación anterior.
- El retorno del callback acepta únicamente rutas internas permitidas, incluida `/partida/:id`; no acepta URLs externas, rutas de autenticación ni parámetros de redirección arbitrarios.

## Limitaciones que no deben ocultarse

**Localhost y el dominio `*.auth0.com` son sitios diferentes.** La autenticación inicial Embedded con contraseña depende de las restricciones de cookies de terceros del navegador. Navegación privada, Safari/Firefox y configuraciones restrictivas pueden impedirla. Las cookies del backend resuelven persistencia/renovación después del login; no eliminan esta restricción inicial. No desactivar protecciones ni introducir ROPG como fallback.

Para producción fiable, aplicación y dominio personalizado Auth0 deben compartir dominio registrable, por ejemplo `app.example.com` y `login.example.com`. La configuración por variables permite cambiar endpoint/issuer; identidades existentes necesitan una migración explícita y segura si cambia el issuer, no un vínculo automático por email. No prometer que cambiar únicamente una variable migra identidades ya persistidas.

Las cuentas anteriores email/contraseña no se importan automáticamente a Auth0. El vínculo seguro conserva ID e historial una vez que se demuestra acceso a ambas identidades. No se ejecutó una migración destructiva ni se eliminaron columnas o endpoints anteriores: se conservan para rollback hasta validar todos los flujos.

## Evidencia y pruebas pendientes

Las pruebas automatizadas locales no utilizan credenciales reales ni envían correos. Las pruebas con mocks verifican contratos, no el servicio externo. Registrar los resultados finales de ejecución por separado.

### Resultados automatizados y preflight (30 de diciembre de 2026)

| Comando | Resultado real |
| --- | --- |
| `npm test` | 13 pruebas del motor, 216 backend y 16 frontend aprobadas. Las 11 pruebas DB se omiten aquí y se ejecutan aparte. |
| `npm run test:db-integration` | 11 aprobadas: 7 de persistencia de partidas y 4 de sesiones/identidades Auth0 con PostgreSQL real en esquema exclusivo. El proveedor Auth0 sigue simulado en estas pruebas. |
| `npm run build` | Aprobado; advertencia de tamaño de bundle. |
| `npm run lint` | Aprobado. |
| `npm run typecheck` | Aprobado para los tres workspaces TypeScript. |
| `git diff --check` | Sin errores de whitespace; advertencias informativas de conversión LF/CRLF de Git en Windows. |
| Preflight HTTP real del nuevo cliente | Acepta callback y audiencia; sin sesión devuelve `login_required`. No demuestra login, Google, correo ni refresh reales. |
| Backend local activado | `/auth0/config` y `/auth0/transaction`: 200; sesión y partida sin credencial: 401. |
| WebSocket local | Rechazó conexión sin token y con token inválido. |
| PostgreSQL local | FK `auth0_identities.user_id → users.id`, claves primarias, unicidad de `token_hash`, índices y asociaciones Sequelize comprobados. |
| Frontend tras modal | 18/18 pruebas, typecheck, lint y build aprobados. No hubo navegador automatizado disponible para QA visual. |

Se probaron firmas RS256 reales contra JWKS local, issuer/audience/expiración/nonce inválidos, ID token rechazado como credencial API, límites de duración, rotación obligatoria, revocación por fallo ambiguo, CSRF/origen, retorno seguro, aislamiento del proveedor anterior, sockets reales con autenticación simulada, errores de formularios y carreras de refresh/logout. El usuario sincronizó los modelos Sequelize sin migraciones; Auth0 quedó activado **sólo en los `.env` locales**. Estas pruebas no sustituyen los flujos positivos con personas reales.

`npm run test:db-integration` valida el esquema base configurado y genera un esquema exclusivo por ejecución. Rechaza esquemas principales o de sistema. Las pruebas Auth0 no reutilizan esquemas existentes y su limpieza sólo puede eliminar un esquema creado por esa ejecución; un fallo en la validación inicial no activa el borrado.

Antes de declarar la migración terminada, comprobar con cuentas de prueba y datos aislados:

- Registro, rechazo por política de contraseña, duplicados concurrentes y recuperación sin enumeración de emails.
- Email recibido, enlace válido/vencido, reenvío real y actualización de estado sin aceptar claims antiguos.
- Login por contraseña y Google sin pantalla Universal Login; cancelación y errores recuperables.
- Access token real destinado a la API, refresh rotativo, recarga, logout y múltiples pestañas.
- Firma/audience/issuer/expiración inválidos rechazados; usuario suspendido y partida ajena rechazados.
- Dos jugadores, canto pendiente, renovación durante la mano, pérdida de red y reconexión sin duplicar jugadas.
- Navegador normal y privado con cookies permitidas/bloqueadas; documentar resultado real, no inferirlo.
- Comparación visual desktop/tablet/mobile de formularios, lobby y partida.
- Integración PostgreSQL aislada: creación/vínculo concurrente, rotación y recuperación ante fallos, preservación de ID, estadísticas y relaciones.

## Dependencias y riesgos de mantenimiento

Se incorporaron `auth0-js` (formularios Embedded oficiales), `jose` (validación JWT/JWKS), `cookie` (cookies de sesión), tipos de Auth0.js y herramientas de pruebas Vitest/Testing Library/jsdom. No se eliminaron todavía las dependencias de autenticación anterior: el retiro depende de validar los circuitos reales y la migración de usuarios.

El build advierte un bundle mayor a 500 kB; no impide compilar, pero debe considerarse antes de producción. `npm audit --omit=dev` informó dos entradas moderadas relacionadas con `uuid` transitivo de Sequelize. Las versiones `sequelize@6.37.8` y `uuid@8.3.2` ya existían antes de esta integración. No se aplicó el downgrade mayor sugerido automáticamente por npm; requiere evaluación independiente. También debe programarse mantenimiento de filas de sesión/transacciones expiradas para evitar crecimiento indefinido.

## Rollback

Antes de activar, respaldar DB y conservar configuración anterior. Para volver al proveedor anterior, establecer ambos selectores en `legacy` y reiniciar; las credenciales y modelos anteriores permanecen. Los usuarios creados sólo en Auth0 no tendrán contraseña local: no fabricarles una ni vincular por email. No borrar las tablas nuevas ni usuarios durante rollback. Revocar sesiones Auth0 mediante procedimiento administrativo controlado si se abandona la migración.

## Referencias oficiales

- [Auth0.js](https://auth0.com/docs/libraries/auth0js)
- [Cross-Origin Authentication](https://auth0.com/docs/authenticate/login/cross-origin-authentication)
- [Refresh Token Rotation](https://auth0.com/docs/secure/tokens/refresh-tokens/configure-refresh-token-rotation)
- [Verificación de email](https://auth0.com/docs/manage-users/user-accounts/verify-emails)

## Inventario de archivos de esta entrega

No se eliminaron archivos. El directorio .atl/ no forma parte del cambio.

### Nuevos

- AUTH0.md
- apps/backend/src/config/auth0.js
- apps/backend/src/controllers/auth0-controller.js
- apps/backend/src/db/scripts/create-auth0-tables.js
- apps/backend/src/models/auth0-identity.js
- apps/backend/src/models/auth0-session.js
- apps/backend/src/routes/auth0-routes.js
- apps/backend/src/services/auth0-service.js
- apps/backend/src/services/auth0-token-service.js
- apps/backend/src/utils/auth0-session.js
- apps/backend/test/integration/auth0-provider.test.js
- apps/backend/test/integration/auth0-realtime.test.js
- apps/backend/test/integration/auth0-sessions.db.test.js
- apps/backend/test/unit/auth0-authenticate.test.js
- apps/backend/test/unit/auth0-service.test.js
- apps/backend/test/unit/auth0-token-service.test.js
- apps/frontend/src/constants/auth-provider.ts
- apps/frontend/src/hooks/use-auth0-authentication.ts
- apps/frontend/src/hooks/use-legacy-authentication.ts
- apps/frontend/src/pages/auth/auth0-page.tsx
- apps/frontend/src/services/auth0-client.ts
- apps/frontend/src/services/auth0-errors.ts
- apps/frontend/src/services/auth0-session.ts
- apps/frontend/tests/auth-provider.test.ts
- apps/frontend/tests/auth0-authentication.test.tsx
- apps/frontend/tests/auth0-protocol.test.ts
- apps/frontend/vitest.config.ts

### Modificados

- apps/backend/.env.example
- apps/backend/package.json
- apps/backend/src/app.js
- apps/backend/src/middlewares/authenticate.js
- apps/backend/src/models/index.js
- apps/backend/src/routes/index.js
- apps/backend/src/sockets/realtime.js
- apps/backend/test/run-db-integration-tests.js
- apps/frontend/.env.example
- apps/frontend/package.json
- apps/frontend/src/App.tsx
- apps/frontend/src/api/http-client.ts
- apps/frontend/src/components/auth/form-field.tsx
- apps/frontend/src/components/auth/register-form.tsx
- apps/frontend/src/hooks/use-auth-form.ts
- apps/frontend/src/hooks/use-authentication.ts
- apps/frontend/src/pages/auth/auth-page.tsx
- apps/frontend/src/realtime/socket-client.ts
- apps/frontend/src/services/session-storage.ts
- package-lock.json
- package.json
