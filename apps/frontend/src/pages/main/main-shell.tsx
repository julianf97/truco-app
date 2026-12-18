import { useEffect, useState } from 'react';
import greenFelt from '../../assets/auth/backgrounds/green-felt.png';
import { BottomNavigation, type MainRoute, TopNavigation } from '../../components/main/navigation.js';
import type { AuthUser } from '../../types/auth.js';
import MesasPage from './mesas-page.js';

const routes: MainRoute[] = ['/mesas', '/chat', '/torneos', '/ranking', '/amigos'];
const isMainRoute = (value: string): value is MainRoute => routes.includes(value as MainRoute);
function Placeholder({ title }: { title: string }) { return <main className="mx-auto grid min-h-[55dvh] max-w-[1440px] place-items-center px-4 pb-28 pt-7 md:pb-10"><section className="rounded-2xl border border-[#dcd7cd] bg-[#fffdfa] px-8 py-12 text-center shadow-sm"><h1 className="text-3xl font-bold text-[#032c23] [font-family:'Libre_Baskerville',Georgia,serif]">{title}</h1><p className="mt-3 text-[#64706a]">Esta sección estará disponible próximamente.</p></section></main>; }
interface MainShellProps { user: AuthUser; onLogout: () => void; }
export default function MainShell({ user, onLogout }: MainShellProps) {
  const [route, setRoute] = useState<MainRoute>(() => isMainRoute(window.location.pathname) ? window.location.pathname : '/mesas');
  useEffect(() => { if (!isMainRoute(window.location.pathname)) window.history.replaceState({}, '', '/mesas'); const listener = () => setRoute(isMainRoute(window.location.pathname) ? window.location.pathname : '/mesas'); window.addEventListener('popstate', listener); return () => window.removeEventListener('popstate', listener); }, []);
  const navigate = (next: MainRoute) => { if (next !== route) { window.history.pushState({}, '', next); setRoute(next); window.scrollTo({ top: 0, behavior: 'smooth' }); } };
  const body = route === '/mesas' ? <MesasPage /> : <Placeholder title={route.slice(1).replace(/^./, (letter) => letter.toUpperCase())} />;
  return <div className="min-h-dvh bg-[#f7f4ee] font-sans"><div className="bg-[#043b30]" style={{ backgroundImage: `url(${greenFelt})`, backgroundSize: '480px' }}><TopNavigation activeRoute={route} user={user} onNavigate={navigate} onLogout={onLogout} /></div><div className="bg-[#f7f4ee]">{body}</div><BottomNavigation activeRoute={route} user={user} onNavigate={navigate} /></div>;
}
