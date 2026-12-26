import { Router } from 'express';
import {
  getCurrentUser,
  login,
  loginWithGoogle,
  logout,
  refresh,
  resendEmailVerificationCode,
  register,
  registerWithGoogle,
  setPassword,
  verifyEmail,
} from '../controllers/auth-controller.js';
import authenticate from '../middlewares/authenticate.js';
import handleValidation from '../middlewares/handle-validation.js';
import {
  googleLoginValidation,
  googleRegisterValidation,
  loginValidation,
  logoutValidation,
  refreshValidation,
  registerValidation,
  resendEmailVerificationValidation,
  setPasswordValidation,
  verifyEmailValidation,
} from '../validators/auth-validator.js';

const router = Router();

router.post('/register', registerValidation, handleValidation, register);
router.post('/login', loginValidation, handleValidation, login);
router.post(
  '/google/login',
  googleLoginValidation,
  handleValidation,
  loginWithGoogle,
);
router.post(
  '/google/register',
  googleRegisterValidation,
  handleValidation,
  registerWithGoogle,
);
router.post(
  '/email-verification/verify',
  verifyEmailValidation,
  handleValidation,
  verifyEmail,
);
router.post(
  '/email-verification/resend',
  resendEmailVerificationValidation,
  handleValidation,
  resendEmailVerificationCode,
);
router.post(
  '/password',
  authenticate,
  setPasswordValidation,
  handleValidation,
  setPassword,
);
router.post('/refresh', refreshValidation, handleValidation, refresh);
router.post('/logout', logoutValidation, handleValidation, logout);
router.get('/me', authenticate, getCurrentUser);

export default router;
