import cors from 'cors';
import express from 'express';
import errorHandler from './middlewares/error-handler.js';
import router from './routes/index.js';
import { swaggerServe, swaggerSetup } from './swagger/index.js';

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

export const app = express();

app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '16kb' }));
app.use('/api-docs', swaggerServe, swaggerSetup);
app.use(router);
app.use(errorHandler);
