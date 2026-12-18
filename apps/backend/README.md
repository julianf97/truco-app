# Backend de Truco

API Express con PostgreSQL, JWT y Google Identity Services.

## Base de datos sincronizada por Sequelize

Este proyecto no usa migraciones ni `sequelize_meta`. La estructura se deriva de los modelos Sequelize.

```powershell
npm run db:create --workspace=@truco/backend
npm run db:schema --workspace=@truco/backend
npm run db:sync --workspace=@truco/backend
```

- `DB_SYNC_ALTER=false`: modo normal. Crea tablas faltantes sin alterar las existentes.
- `DB_SYNC_ALTER=true`: adapta un schema existente a los modelos. Usalo de forma puntual y luego volve a `false`; Sequelize puede generar constraints repetidas si se deja activo continuamente.
- `npm run db:reset --workspace=@truco/backend`: destruye y recrea todas las tablas del schema activo desde los modelos. Solo para desarrollo.

## Google Sign-In

1. Crear un cliente OAuth Web en Google Cloud.
2. Autorizar `http://localhost:5173` como origen JavaScript.
3. Configurar el mismo Client ID en ambos entornos:

```dotenv
# apps/backend/.env
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
CORS_ORIGIN=http://localhost:5173

# apps/frontend/.env
VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
VITE_API_BASE_URL=http://localhost:3000
```

El navegador entrega un ID token, el frontend lo envia a `POST /auth/google` y el backend lo valida contra `GOOGLE_CLIENT_ID`. React no usa ni debe contener `GOOGLE_CLIENT_SECRET`.

### Flujos soportados

- Registro con formulario -> inicio con Google: al verificar un ID token de Google con el mismo email, la identidad Google queda vinculada al usuario existente.
- Registro con Google -> inicio con formulario: luego del primer inicio con Google, el usuario autenticado crea su primera contraseña desde la pantalla de sesion. A partir de ahi puede usar email y contraseña.

Google `sub`, no el email, es la identidad persistida. El enlace automatico ocurre solo despues de validar un ID token cuyo email fue marcado como verificado por Google.

## Rutas de autenticacion

| Metodo | Ruta | Proposito |
| --- | --- | --- |
| `POST` | `/auth/register` | Crea una cuenta con email y contraseña. |
| `POST` | `/auth/login` | Inicia sesion con email y contraseña. |
| `POST` | `/auth/google` | Inicia sesion o registra/vincula mediante un Google ID token. |
| `POST` | `/auth/password` | Define la primera contraseña de una cuenta creada con Google. Requiere Bearer token. |
| `POST` | `/auth/refresh` | Rota el refresh token. |
| `POST` | `/auth/logout` | Revoca el refresh token. |
| `GET` | `/auth/me` | Devuelve el usuario autenticado. |

## Verificacion

```powershell
npm run test --workspace=@truco/backend
npm run lint --workspace=@truco/backend
npm run typecheck --workspace=@truco/frontend
npm run build --workspace=@truco/frontend
```