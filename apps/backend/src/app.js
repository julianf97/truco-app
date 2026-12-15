import express from 'express';
import errorHandler from './middlewares/error-handler.js';
import router from './routes/index.js';
import { swaggerServe, swaggerSetup } from './swagger/index.js';

export const app = express();

app.use(express.json({ limit: '16kb' }));
app.use('/api-docs', swaggerServe, swaggerSetup);
app.use(router);
app.use(errorHandler);
