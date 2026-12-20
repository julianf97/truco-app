import { useCallback, useState } from 'react';
import { logoutUser } from './api/auth-api.js';
import AuthPage from './pages/auth/auth-page.js';
import MainShell from './pages/main/main-shell.js';
import {
  clearSession,
  getRefreshToken,
  getStoredUser,
} from './services/session-storage.js';
import type { AuthUser } from './types/auth.js';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(() => getStoredUser());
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
