import { IS_AUTH0 } from './constants/auth-provider.js';
import Auth0Page from './pages/auth/auth0-page.js';
import useAuth0Authentication from './hooks/use-auth0-authentication.js';
import { subscribeToSession } from './services/session-storage.js';
import { useCallback, useEffect, useState } from 'react';
import { logoutUser } from './api/auth-api.js';
import AuthPage from './pages/auth/auth-page.js';
import MainShell from './pages/main/main-shell.js';
import {
  clearSession,
  getRefreshToken,
  getStoredUser,
} from './services/session-storage.js';
import type { AuthUser } from './types/auth.js';

function LegacyApp() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
  useEffect(() => subscribeToSession(() => setUser(getStoredUser())), []);
  const handleLogout = useCallback(() => {
    const refreshToken = getRefreshToken();
    clearSession();
    setUser(null);
    if (refreshToken) void logoutUser(refreshToken).catch(() => undefined);
  }, []);
  return user ? (
    <MainShell user={user} onLogout={handleLogout} />
  ) : (
    <AuthPage onAuthenticated={setUser} />
  );
}

function Auth0App() {
  const auth = useAuth0Authentication();
  return auth.initialized && auth.session.status === 'authenticated' && auth.session.user ? (
    <MainShell user={auth.session.user} onLogout={() => { void auth.logout(); }} />
  ) : <Auth0Page auth={auth} />;
}
export default function App() { return IS_AUTH0 ? <Auth0App /> : <LegacyApp />; }
