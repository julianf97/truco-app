import { Router } from 'express';
import {
  getCurrentUser,
  linkGoogleAccount,
  login,
  loginWithGoogle,
  logout,
  refresh,
  register,
} from '../controllers/auth-controller.js';
import authenticate from '../middlewares/authenticate.js';
import handleValidation from '../middlewares/handle-validation.js';
import {
  googleLoginValidation,
  loginValidation,
  logoutValidation,
  refreshValidation,
  registerValidation,
} from '../validators/auth-validator.js';

const router = Router();

router.post('/register', registerValidation, handleValidation, register);
router.post('/login', loginValidation, handleValidation, login);
router.post(
  '/google',
  googleLoginValidation,
  handleValidation,
  loginWithGoogle,
);
router.post(
  '/google/link',
  authenticate,
  googleLoginValidation,
  handleValidation,
  linkGoogleAccount,
);
router.post('/refresh', refreshValidation, handleValidation, refresh);
router.post('/logout', logoutValidation, handleValidation, logout);
router.get('/me', authenticate, getCurrentUser);

export default router;
