import { useCallback, useState } from 'react';
import { loginUser, loginWithGoogle, logoutUser, registerUser } from '../api/auth-api.js';
import { ApiError } from '../api/http-client.js';
import { clearSession, getRefreshToken, getStoredUser, saveSession } from '../services/session-storage.js';
import type { AuthResponse, LoginCredentials, RegisterCredentials } from '../types/auth.js';

function getFriendlyErrorMessage(error: unknown) {
  const messages: Record<string, string> = {
    INVALID_CREDENTIALS: 'El email o la contraseña son incorrectos.',
    GOOGLE_CREDENTIAL_INVALID: 'No se pudo validar tu cuenta de Google. Intentá nuevamente.',
    GOOGLE_EMAIL_UNVERIFIED: 'Tu cuenta de Google debe tener el email verificado.',
    GOOGLE_ACCOUNT_LINK_REQUIRED: 'Ya existe una cuenta con este email. Iniciá sesión con tu contraseña para vincular Google más adelante.',
  };

  if (error instanceof ApiError) {
    return error.code ? (messages[error.code] ?? error.message) : error.message;
  }

  return 'Ocurrió un error inesperado. Intentá nuevamente.';
}

export default function useAuthentication() {
  const [user, setUser] = useState(getStoredUser);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const completeAuthentication = useCallback((response: AuthResponse) => {
    saveSession(response);
    setUser(response.user);
    setError('');
  }, []);

  const execute = useCallback(async (operation: () => Promise<AuthResponse>) => {
    setIsSubmitting(true);
    setError('');

    try {
      const response = await operation();
      completeAuthentication(response);
      return true;
    } catch (requestError) {
      setError(getFriendlyErrorMessage(requestError));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [completeAuthentication]);

  const login = useCallback((credentials: LoginCredentials) => execute(() => loginUser(credentials)), [execute]);
  const register = useCallback((credentials: RegisterCredentials) => execute(() => registerUser(credentials)), [execute]);
  const authenticateWithGoogle = useCallback((credential: string) => execute(() => loginWithGoogle(credential)), [execute]);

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

  return { authenticateWithGoogle, error, isSubmitting, login, logout, register, user };
}
