import auth0Router from './auth0-routes.js';
import { Router } from 'express';
import authRouter from './auth-routes.js';
import matchRouter from './match-routes.js';

const router = Router();

router.get('/', (_request, response) => {
  response.send('Hello World!');
});

router.use('/auth0', auth0Router);
router.use('/auth', authRouter);
router.use('/game', matchRouter);

export default router;
