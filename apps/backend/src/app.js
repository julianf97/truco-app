import cors from 'cors';
import express from 'express';
import errorHandler from './middlewares/error-handler.js';
import router from './routes/index.js';
import { swaggerServe, swaggerSetup } from './swagger/index.js';
import { getAuthProvider } from './config/auth0.js';
import AppError from './errors/app-error.js';

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

export const app = express();

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: '16kb' }));
app.use('/auth', (_request, _response, next) => {
  if (getAuthProvider() === 'auth0') {
    return next(new AppError('Legacy authentication is disabled.', 404, 'AUTH_PROVIDER_DISABLED'));
  }
  return next();
});
app.use('/api-docs', swaggerServe, swaggerSetup);
app.use(router);
app.use(errorHandler);
