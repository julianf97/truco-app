import { useEffect, useState } from 'react';
import greenFelt from '../../assets/auth/backgrounds/green-felt.png';
import {
  BottomNavigation,
  type MainRoute,
  TopNavigation,
} from '../../components/main/navigation.js';
import type { GameState } from '../../api/game-api.js';
import type { AuthUser } from '../../types/auth.js';
import GameTestPage from './game-test-page.js';
import MesasPage from './mesas-page.js';

const routes: MainRoute[] = [
  '/mesas',
  '/chat',
  '/torneos',
  '/ranking',
  '/amigos',
];
const isMainRoute = (value: string): value is MainRoute =>
  routes.includes(value as MainRoute);
function getMatchId(pathname: string) {
  const match = /^\/partida\/(\d+)$/.exec(pathname);
  return match ? Number(match[1]) : null;
}
function Placeholder({ title }: { title: string }) {
  return (
    <main className="mx-auto grid min-h-[55dvh] max-w-[1440px] place-items-center px-4 pb-28 pt-7 md:pb-10">
      <section className="rounded-2xl border border-[#dcd7cd] bg-[#fffdfa] px-8 py-12 text-center shadow-sm">
        <h1 className="text-3xl font-bold text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif]">
          {title}
        </h1>
        <p className="mt-3 text-[#64706a]">
          Esta sección estará disponible próximamente.
        </p>
      </section>
    </main>
  );
}
interface MainShellProps {
  user: AuthUser;
  onLogout: () => void;
}
export default function MainShell({ user, onLogout }: MainShellProps) {
  const [pathname, setPathname] = useState(() => window.location.pathname);
  const matchId = getMatchId(pathname);
  const route: MainRoute = isMainRoute(pathname) ? pathname : '/mesas';
  useEffect(() => {
    if (
      !isMainRoute(window.location.pathname) &&
      getMatchId(window.location.pathname) === null
    )
      window.history.replaceState({}, '', '/mesas');
    const listener = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', listener);
    return () => window.removeEventListener('popstate', listener);
  }, []);
  const navigate = (next: MainRoute) => {
    if (next !== pathname) {
      window.history.pushState({}, '', next);
      setPathname(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };
  const openMatch = (nextMatchId: number, state?: GameState) => {
    const next = `/partida/${nextMatchId}`;
    window.history.pushState({ state }, '', next);
    setPathname(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const body =
    matchId !== null ? (
      <GameTestPage
        matchId={matchId}
        initialState={window.history.state?.state as GameState | undefined}
        onBack={() => navigate('/mesas')}
      />
    ) : route === '/mesas' ? (
      <MesasPage currentUserId={user.id} onMatchStarted={openMatch} />
    ) : (
      <Placeholder
        title={route.slice(1).replace(/^./, (letter) => letter.toUpperCase())}
      />
    );
  return (
    <div className="min-h-dvh bg-[#f7f4ee] font-sans">
      <div
        className="bg-[#043b30]"
        style={{
          backgroundImage: `url(${greenFelt})`,
          backgroundSize: '480px',
        }}
      >
        <TopNavigation
          activeRoute={route}
          user={user}
          onNavigate={navigate}
          onLogout={onLogout}
        />
      </div>
      <div className="bg-[#f7f4ee]">{body}</div>
      {matchId === null ? (
        <BottomNavigation
          activeRoute={route}
          user={user}
          onNavigate={navigate}
        />
      ) : null}
    </div>
  );
}
