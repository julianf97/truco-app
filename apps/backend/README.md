# Backend de Truco

API Express con PostgreSQL, autenticación propia con JWT y acceso con Google Identity Services.

## Inicio rápido

1. Copiá `apps/backend/.env.example` como `apps/backend/.env`.
2. Completá las credenciales de PostgreSQL y `JWT_SECRET`.
3. Aplicá las migraciones pendientes:

```powershell
npm run db:migrate --workspace=@truco/backend
```

4. Iniciá el backend:

```powershell
npm run dev:backend
```

5. Abrí la documentación interactiva en `http://localhost:3000/api-docs/`.

## Google Sign-In

El flujo usa el botón oficial de Google en el frontend. Google entrega un ID token a React; React lo envía por HTTPS a `POST /auth/google`; el backend lo valida contra el `GOOGLE_CLIENT_ID` y emite los JWT propios de Truco.

### Configuración local

1. En Google Cloud Console, configurá la pantalla de consentimiento OAuth y creá un cliente OAuth de tipo **Web application**.
2. Agregá este origen JavaScript autorizado:

```text
http://localhost:5173
```

3. Copiá el Client ID en ambos archivos locales:

```dotenv
# apps/backend/.env
GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
CORS_ORIGIN=http://localhost:5173
```

```dotenv
# apps/frontend/.env
VITE_GOOGLE_CLIENT_ID=tu-client-id.apps.googleusercontent.com
VITE_API_BASE_URL=http://localhost:3000
```

4. Ejecutá la migración. Agrega `users.google_subject` y permite que las cuentas creadas sólo con Google no tengan contraseña local:

```powershell
npm run db:migrate --workspace=@truco/backend
```

El mismo Client ID debe usarse en frontend y backend. No existe ni debe existir un `GOOGLE_CLIENT_SECRET` en React.

### Rutas de autenticación

| Método | Ruta                | Propósito                                                             |
| ------ | ------------------- | --------------------------------------------------------------------- |
| `POST` | `/auth/register`    | Crea una cuenta con contraseña y emite tokens.                        |
| `POST` | `/auth/login`       | Inicia sesión con email y contraseña.                                 |
| `POST` | `/auth/google`      | Valida un ID token de Google y emite tokens de Truco.                 |
| `POST` | `/auth/google/link` | Vincula Google a una cuenta local autenticada. Requiere Bearer token. |
| `POST` | `/auth/refresh`     | Rota un refresh token.                                                |
| `POST` | `/auth/logout`      | Revoca un refresh token.                                              |
| `GET`  | `/auth/me`          | Recupera el usuario autenticado. Requiere Bearer token.               |

Las cuentas existentes no se vinculan por email automáticamente. El usuario debe iniciar sesión con su contraseña y llamar a `/auth/google/link`; así se evita tomar control de una cuenta local sólo con una coincidencia de email. Google `sub`, no el email, es el identificador persistido.

## Variables de entorno

| Variable                                                               | Propósito                                                              |
| ---------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `PORT`                                                                 | Puerto de Express.                                                     |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`              | Conexión PostgreSQL.                                                   |
| `DB_SCHEMA`, `DB_TEST_SCHEMA`, `DB_USE_TEST_SCHEMA`                    | Schema activo.                                                         |
| `JWT_SECRET`                                                           | Clave de al menos 32 caracteres para los JWT propios.                  |
| `JWT_ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL_DAYS`, `BCRYPT_SALT_ROUNDS` | Ajustes de autenticación local.                                        |
| `GOOGLE_CLIENT_ID`                                                     | Client ID OAuth web de Google que el backend usa como audiencia.       |
| `CORS_ORIGIN`                                                          | Origen permitido para el frontend; localmente `http://localhost:5173`. |

No subas `.env`, tokens, secretos ni Client Secrets al repositorio.

## Base de datos

Las migraciones se registran en `<schema>.sequelize_meta`.

```powershell
npm run db:create --workspace=@truco/backend
npm run db:schema --workspace=@truco/backend
npm run db:migrate --workspace=@truco/backend
npm run db:status --workspace=@truco/backend
```

## Verificación

```powershell
npm test --workspace=@truco/backend
npm run test:coverage --workspace=@truco/backend
npm run lint --workspace=@truco/backend
npm run typecheck --workspace=@truco/frontend
npm run build --workspace=@truco/frontend
```

Las pruebas de autenticación usan mocks para la persistencia: no modifican la base `truco_db` local.
