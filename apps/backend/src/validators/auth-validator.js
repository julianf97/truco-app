import { body, checkExact } from 'express-validator';

const USERNAME_MINIMUM_LENGTH = 3;
const USERNAME_MAXIMUM_LENGTH = 255;
const PASSWORD_MINIMUM_LENGTH = 12;
const PASSWORD_MAXIMUM_LENGTH = 128;

const emailValidator = body('email')
  .exists()
  .withMessage('Email is required.')
  .bail()
  .isString()
  .withMessage('Email must be a string.')
  .bail()
  .trim()
  .isEmail()
  .withMessage('Email must be valid.')
  .normalizeEmail();

const passwordValidator = body('password')
  .exists()
  .withMessage('Password is required.')
  .bail()
  .isString()
  .withMessage('Password must be a string.')
  .bail()
  .isLength({ min: PASSWORD_MINIMUM_LENGTH, max: PASSWORD_MAXIMUM_LENGTH })
  .withMessage(
    `Password must be between ${PASSWORD_MINIMUM_LENGTH} and ${PASSWORD_MAXIMUM_LENGTH} characters.`,
  )
  .hide();

const refreshTokenValidator = body('refreshToken')
  .exists()
  .withMessage('Refresh token is required.')
  .bail()
  .isString()
  .withMessage('Refresh token must be a string.')
  .bail()
  .trim()
  .notEmpty()
  .withMessage('Refresh token is required.')
  .hide();

const googleCredentialValidator = body('credential')
  .exists()
  .withMessage('Google credential is required.')
  .bail()
  .isString()
  .withMessage('Google credential must be a string.')
  .bail()
  .trim()
  .notEmpty()
  .withMessage('Google credential is required.')
  .hide();

function createUsernameValidator() {
  return body('username')
    .exists()
    .withMessage('Username is required.')
    .bail()
    .isString()
    .withMessage('Username must be a string.')
    .bail()
    .trim()
    .isLength({ min: USERNAME_MINIMUM_LENGTH, max: USERNAME_MAXIMUM_LENGTH })
    .withMessage(
      `Username must be between ${USERNAME_MINIMUM_LENGTH} and ${USERNAME_MAXIMUM_LENGTH} characters.`,
    )
    .bail()
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage(
      'Username can only contain letters, numbers, and underscores.',
    );
}

export const registerValidation = [
  createUsernameValidator(),
  emailValidator,
  passwordValidator,
  checkExact([], { locations: ['body'] }),
];

export const loginValidation = [
  emailValidator,
  passwordValidator,
  checkExact([], { locations: ['body'] }),
];

export const setPasswordValidation = [
  passwordValidator,
  checkExact([], { locations: ['body'] }),
];

export const googleLoginValidation = [
  googleCredentialValidator,
  checkExact([], { locations: ['body'] }),
];

export const googleRegisterValidation = [
  googleCredentialValidator,
  createUsernameValidator(),
  checkExact([], { locations: ['body'] }),
];

export const verifyEmailValidation = [
  emailValidator,
  body('code')
    .exists()
    .withMessage('Verification code is required.')
    .bail()
    .isString()
    .withMessage('Verification code must be a string.')
    .bail()
    .matches(/^\d{6}$/)
    .withMessage('Verification code must contain exactly 6 digits.'),
  checkExact([], { locations: ['body'] }),
];

export const resendEmailVerificationValidation = [
  emailValidator,
  checkExact([], { locations: ['body'] }),
];

export const refreshValidation = [
  refreshTokenValidator,
  checkExact([], { locations: ['body'] }),
];

export const logoutValidation = [
  refreshTokenValidator,
  checkExact([], { locations: ['body'] }),
];
