import { useCallback, useState } from 'react';
import {
  loginUser,
  loginWithGoogle,
  logoutUser,
  registerUser,
  registerWithGoogle as registerWithGoogleRequest,
  resendEmailVerificationCode as resendEmailVerificationCodeRequest,
  setPassword as setPasswordRequest,
  verifyEmail as verifyEmailRequest,
} from '../api/auth-api.js';
import { ApiError } from '../api/http-client.js';
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  saveSession,
  updateStoredUser,
} from '../services/session-storage.js';
import type {
  AuthOperationResponse,
  AuthResponse,
  GoogleRegistrationCredentials,
  LoginCredentials,
  RegisterCredentials,
} from '../types/auth.js';

function getFriendlyErrorMessage(error: unknown) {
  const messages: Record<string, string> = {
    INVALID_CREDENTIALS: 'El email o la contraseña son incorrectos.',
    GOOGLE_CREDENTIAL_INVALID:
      'No se pudo validar tu cuenta de Google. Intentá nuevamente.',
    GOOGLE_EMAIL_UNVERIFIED:
      'Tu cuenta de Google debe tener el email verificado.',
    GOOGLE_ACCOUNT_NOT_FOUND:
      'No existe una cuenta vinculada a este Google. Registrate primero.',
    GOOGLE_ACCOUNT_ALREADY_REGISTERED:
      'Esta cuenta de Google ya está registrada. Iniciá sesión.',
    EMAIL_ALREADY_REGISTERED:
      'Ya existe una cuenta registrada con este email. Iniciá sesión.',
    RESOURCE_CONFLICT: 'Ese nombre de usuario ya est\u00e1 en uso. Eleg\u00ed otro.',
    EMAIL_VERIFICATION_INVALID:
      'El código no es válido. Revisalo e intentá nuevamente.',
    EMAIL_VERIFICATION_EXPIRED: 'El código venció. Pedí uno nuevo.',
  };

  if (error instanceof ApiError) {
    return error.code ? (messages[error.code] ?? error.message) : error.message;
  }

  return 'Ocurrió un error inesperado. Intentá nuevamente.';
}

function isVerificationRequired(
  response: AuthOperationResponse,
): response is Extract<AuthOperationResponse, { verificationRequired: true }> {
  return 'verificationRequired' in response;
}

export default function useAuthentication() {
  const [user, setUser] = useState(getStoredUser);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(
    null,
  );
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const completeAuthentication = useCallback((response: AuthResponse) => {
    saveSession(response);
    setUser(response.user);
    setVerificationEmail(null);
    setError('');
  }, []);

  const execute = useCallback(
    async (operation: () => Promise<AuthOperationResponse>) => {
      setIsSubmitting(true);
      setError('');

      try {
        const response = await operation();

        if (isVerificationRequired(response)) {
          setVerificationEmail(response.email);
        } else {
          completeAuthentication(response);
        }

        return true;
      } catch (requestError) {
        setError(getFriendlyErrorMessage(requestError));
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [completeAuthentication],
  );

  const login = useCallback(
    (credentials: LoginCredentials) => execute(() => loginUser(credentials)),
    [execute],
  );
  const register = useCallback(
    (credentials: RegisterCredentials) =>
      execute(() => registerUser(credentials)),
    [execute],
  );
  const authenticateWithGoogle = useCallback(
    (credential: string) => execute(() => loginWithGoogle(credential)),
    [execute],
  );
  const registerWithGoogle = useCallback(
    (credentials: GoogleRegistrationCredentials) =>
      execute(() => registerWithGoogleRequest(credentials)),
    [execute],
  );

  const verifyEmail = useCallback(
    async (code: string) => {
      if (!verificationEmail) {
        return false;
      }

      setIsSubmitting(true);
      setError('');

      try {
        const response = await verifyEmailRequest(verificationEmail, code);
        completeAuthentication(response);
        return true;
      } catch (requestError) {
        setError(getFriendlyErrorMessage(requestError));
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [completeAuthentication, verificationEmail],
  );

  const resendEmailVerificationCode = useCallback(async () => {
    if (!verificationEmail) {
      return false;
    }

    setIsSubmitting(true);
    setError('');

    try {
      await resendEmailVerificationCodeRequest(verificationEmail);
      return true;
    } catch (requestError) {
      setError(getFriendlyErrorMessage(requestError));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [verificationEmail]);

  const setPassword = useCallback(async (password: string) => {
    const accessToken = getAccessToken();

    if (!accessToken) {
      setError('Tu sesión venció. Iniciá sesión nuevamente.');
      return false;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const { user: updatedUser } = await setPasswordRequest(
        accessToken,
        password,
      );
      updateStoredUser(updatedUser);
      setUser(updatedUser);
      return true;
    } catch (requestError) {
      setError(getFriendlyErrorMessage(requestError));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();

    try {
      if (refreshToken) {
        await logoutUser(refreshToken);
      }
    } finally {
      clearSession();
      setUser(null);
      setError('');
    }
  }, []);

  return {
    authenticateWithGoogle,
    error,
    isSubmitting,
    login,
    logout,
    register,
    registerWithGoogle,
    resendEmailVerificationCode,
    setPassword,
    user,
    verificationEmail,
    verifyEmail,
  };
}
