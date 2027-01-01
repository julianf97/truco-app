import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getAuth0Config, registerAuth0, startEmbeddedLogin } from '../services/auth0-client.js';
import { getAuth0ErrorMessage, getAuth0FieldErrors, getAuth0RegistrationErrorMessage } from '../services/auth0-errors.js';
import { acceptSession, auth0Request, bootstrapAuth0Session, getAuth0Session, isAuth0Initialized, logoutAuth0, refreshAuth0Session, resetAuth0Session, subscribeToAuth0Session, updateAuth0Session, validateAuth0Session } from '../services/auth0-session.js';
import type { FormErrors, LoginCredentials, RegisterCredentials } from '../types/auth.js';

export default function useAuth0Authentication() {
  const session = useSyncExternalStore(subscribeToAuth0Session, getAuth0Session);
  const initialized = useSyncExternalStore(subscribeToAuth0Session, isAuth0Initialized);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [passwordMinLength, setPasswordMinLength] = useState<number | null>(null);
  const pending = useRef(false);
  const execute = useCallback(async (operation: () => Promise<unknown>, errorMessage = getAuth0ErrorMessage) => {
    if (pending.current) return false;
    pending.current = true;
    setIsSubmitting(true); setError(''); setFieldErrors({});
    try { await operation(); return true; }
    catch (cause) { setError(errorMessage(cause)); setFieldErrors(getAuth0FieldErrors(cause)); return false; }
    finally { pending.current = false; setIsSubmitting(false); }
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has('auth0')) {
      if (url.searchParams.get('auth0') === 'failed') setError('No pudimos completar la autorización. Volvé a intentarlo. Si tu navegador restringe cookies entre sitios, este entorno local puede impedir el acceso.');
      url.searchParams.delete('auth0');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
    void bootstrapAuth0Session().catch((cause: unknown) => setError(getAuth0ErrorMessage(cause)));
    void getAuth0Config().then((config) => setPasswordMinLength(config.passwordMinLength)).catch((cause: unknown) => setError(getAuth0ErrorMessage(cause)));
  }, []);
  const checkVerification = useCallback(() => execute(async () => {
    await updateAuth0Session('/verification/status');
    setRegisteredEmail(null);
  }), [execute]);
  useEffect(() => {
    if (session.status !== 'verification_required') return;
    const onFocus = () => { void checkVerification(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [session.status, checkVerification]);
  useEffect(() => {
    const retry = () => {
      const latest = getAuth0Session();
      if (latest.status === 'authenticated' && latest.expiresAt && latest.expiresAt - Date.now() < 60000) void refreshAuth0Session().catch((cause: unknown) => setError(getAuth0ErrorMessage(cause)));
    };
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    return () => { window.removeEventListener('online', retry); window.removeEventListener('focus', retry); };
  }, []);
  return {
    session, initialized, error, fieldErrors, isSubmitting, passwordMinLength,
    verificationEmail: session.status === 'verification_required' ? session.email ?? registeredEmail : registeredEmail,
    login: (credentials: LoginCredentials) => execute(() => startEmbeddedLogin(credentials)),
    google: () => execute(() => startEmbeddedLogin()),
    register: (credentials: RegisterCredentials) => execute(async () => { const result = validateAuth0Session(await registerAuth0(credentials)); acceptSession(result); setRegisteredEmail(result.email ?? null); }, getAuth0RegistrationErrorMessage),
    checkVerification,
    resend: () => execute(async () => { const result = await auth0Request<{ sent: boolean }>('/verification/resend', 'POST', {}); if (!result.sent) throw new Error('Verification unavailable'); }),
    resetPassword: (email: string) => execute(() => auth0Request('/password-reset', 'POST', { email })),
    completeProfile: (username: string) => execute(() => updateAuth0Session('/profile', 'POST', { username })),
    link: (password: string) => execute(() => updateAuth0Session('/link', 'POST', { password })),
    logout: () => execute(logoutAuth0),
    returnToLogin: () => { void execute(async () => { await auth0Request('/logout', 'POST', {}); setRegisteredEmail(null); resetAuth0Session(); }); },
    clearError: (field?: keyof FormErrors) => { setError(''); setFieldErrors((previous) => field ? { ...previous, [field]: undefined } : {}); },
  };
}
