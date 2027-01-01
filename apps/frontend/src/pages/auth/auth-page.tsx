import { useCallback, useEffect, useState } from 'react';
import AuthBackground from '../../components/auth/auth-background.js';
import AuthCard from '../../components/auth/auth-card.js';
import AuthDivider from '../../components/auth/auth-divider.js';
import AuthFeedback from '../../components/auth/auth-feedback.js';
import AuthHeader from '../../components/auth/auth-header.js';
import AuthTabs from '../../components/auth/auth-tabs.js';
import AuthenticatedView from '../../components/auth/authenticated-view.js';
import EmailVerificationView from '../../components/auth/email-verification-view.js';
import GoogleAuthButton from '../../components/auth/google-auth-button.js';
import GoogleUsernameForm from '../../components/auth/google-username-form.js';
import LoginForm from '../../components/auth/login-form.js';
import RegisterForm from '../../components/auth/register-form.js';
import { AUTH_MODES } from '../../constants/auth.js';
import useAuthentication from '../../hooks/use-legacy-authentication.js';
import type {
  AuthMode,
  AuthUser,
  LoginCredentials,
  RegisterCredentials,
} from '../../types/auth.js';

interface AuthPageProps {
  onAuthenticated?: (user: AuthUser) => void;
}

export default function AuthPage({ onAuthenticated }: AuthPageProps) {
  const [mode, setMode] = useState<AuthMode>(AUTH_MODES.LOGIN);
  const [googleRegistrationCredential, setGoogleRegistrationCredential] =
    useState<string | null>(null);
  const {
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
  } = useAuthentication();

  const handleModeChange = useCallback((nextMode: AuthMode) => {
    setGoogleRegistrationCredential(null);
    setMode(nextMode);
  }, []);
  const handleGoogleCredential = useCallback(
    (credential: string) => {
      if (mode === AUTH_MODES.LOGIN) {
        return authenticateWithGoogle(credential);
      }

      setGoogleRegistrationCredential(credential);
      return Promise.resolve(true);
    },
    [authenticateWithGoogle, mode],
  );
  const handleGoogleRegistration = useCallback(
    (username: string) => {
      if (!googleRegistrationCredential) {
        return Promise.resolve(false);
      }

      return registerWithGoogle({
        credential: googleRegistrationCredential,
        username,
      });
    },
    [googleRegistrationCredential, registerWithGoogle],
  );
  const alternateMode =
    mode === AUTH_MODES.LOGIN ? AUTH_MODES.REGISTER : AUTH_MODES.LOGIN;
  useEffect(() => {
    if (user && onAuthenticated) onAuthenticated(user);
  }, [onAuthenticated, user]);

  return (
    <main
      className="relative isolate flex min-h-dvh items-center justify-center overflow-x-hidden overflow-y-auto bg-background px-4 py-8 font-sans md:h-dvh md:overflow-hidden md:px-8 lg:px-12"
      aria-label="Autenticación de Truco Online"
    >
      <AuthBackground />
      <div className="relative z-10 flex w-full justify-center">
        <AuthCard>
          <AuthHeader />
          {user && !onAuthenticated ? (
            <AuthenticatedView
              error={error}
              isSubmitting={isSubmitting}
              onLogout={logout}
              onSetPassword={setPassword}
              user={user}
            />
          ) : verificationEmail ? (
            <EmailVerificationView
              email={verificationEmail}
              error={error}
              isSubmitting={isSubmitting}
              onResend={resendEmailVerificationCode}
              onSubmit={verifyEmail}
            />
          ) : googleRegistrationCredential ? (
            <GoogleUsernameForm
              error={error}
              isSubmitting={isSubmitting}
              onCancel={() => setGoogleRegistrationCredential(null)}
              onSubmit={handleGoogleRegistration}
            />
          ) : (
            <div className="mt-3 grid gap-3">
              <AuthTabs activeMode={mode} onChange={handleModeChange} />
              {mode === AUTH_MODES.LOGIN ? (
                <LoginForm
                  isSubmitting={isSubmitting}
                  onSubmit={(credentials: LoginCredentials) =>
                    login(credentials)
                  }
                />
              ) : (
                <RegisterForm
                  isSubmitting={isSubmitting}
                  onSubmit={(credentials: RegisterCredentials) =>
                    register(credentials)
                  }
                />
              )}
              <p className="text-center text-sm text-text">
                {mode === AUTH_MODES.LOGIN
                  ? '¿No tenés cuenta?'
                  : '¿Ya tenés cuenta?'}{' '}
                <button
                  className="rounded-sm border-0 bg-transparent p-0 font-bold text-primary transition hover:text-primary-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  type="button"
                  onClick={() => handleModeChange(alternateMode)}
                >
                  {mode === AUTH_MODES.LOGIN ? 'Registrate' : 'Iniciá sesión'}
                </button>
              </p>
              <AuthDivider />
              <GoogleAuthButton
                isSubmitting={isSubmitting}
                label={
                  mode === AUTH_MODES.LOGIN
                    ? 'Iniciar sesión con Google'
                    : 'Registrarse con Google'
                }
                onCredential={handleGoogleCredential}
              />
              <AuthFeedback message={error} />
            </div>
          )}
        </AuthCard>
      </div>
    </main>
  );
}
