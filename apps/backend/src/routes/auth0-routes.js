import { Router } from 'express';
import * as controller from '../controllers/auth0-controller.js';

const router = Router();
router.use(controller.auth0Only);
router.get('/config', controller.config);
router.get('/callback', controller.callback);
router.get('/session', controller.trustedRead, controller.session);
router.get(
  '/verification/status',
  controller.trustedRead,
  controller.verification,
);
router.use(controller.trustedMutation);
router.post('/transaction', controller.transaction);
router.post('/register', controller.register);
router.post('/refresh', controller.refresh);
router.post('/profile', controller.profile);
router.post('/link', controller.link);
router.post('/verification/resend', controller.resend);
router.post('/password-reset', controller.passwordReset);
router.post('/logout', controller.logout);
export default router;
