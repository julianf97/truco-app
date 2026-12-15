import { Router } from 'express';
import authRouter from './auth-routes.js';

const router = Router();

router.get('/', (_request, response) => {
  response.send('Hello World!');
});

router.use('/auth', authRouter);

export default router;
