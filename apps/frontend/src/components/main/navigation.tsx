import {
  Bell,
  ChevronDown,
  LogOut,
  MessageCircle,
  Swords,
  Trophy,
  UsersRound,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import trucoLogo from '../../assets/auth/logos/truco-logo.png';
import type { AuthUser } from '../../types/auth.js';

export type MainRoute =
  '/mesas' | '/chat' | '/torneos' | '/ranking' | '/amigos';
export const navigationItems: {
  path: MainRoute;
  label: string;
  icon: typeof Swords;
}[] = [
  { path: '/mesas', label: 'Mesas', icon: Swords },
  { path: '/chat', label: 'Chat', icon: MessageCircle },
  { path: '/torneos', label: 'Torneos', icon: Trophy },
  { path: '/ranking', label: 'Ranking', icon: UsersRound },
  { path: '/amigos', label: 'Amigos', icon: UserRound },
];
interface NavigationProps {
  activeRoute: MainRoute;
  user: AuthUser;
  onNavigate: (route: MainRoute) => void;
  onLogout: () => void;
}

export function TopNavigation({
  activeRoute,
  user,
  onNavigate,
  onLogout,
}: NavigationProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  return (
    <header className="hidden min-h-[84px] bg-[#064235] text-white shadow-sm md:block">
      <div className="mx-auto flex min-h-[84px] w-full max-w-[1440px] items-center px-4 md:px-7 lg:px-10">
        <button
          className="mr-8 flex shrink-0 items-center gap-2 text-left"
          type="button"
          onClick={() => onNavigate('/mesas')}
        >
          <img className="h-12 w-14 object-contain" src={trucoLogo} alt="" />
          <span className="whitespace-nowrap text-xl font-bold [font-family:'Libre_Baskerville',Georgia,serif]">
            Truco Online
          </span>
        </button>
        <nav
          className="flex flex-1 items-center justify-center gap-1 lg:gap-2"
          aria-label="Navegación principal"
        >
          {navigationItems.map(({ path, label, icon: Icon }) => (
            <button
              key={path}
              type="button"
              onClick={() => onNavigate(path)}
              className={`flex min-w-[74px] flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold transition ${activeRoute === path ? 'bg-[#075344] text-[#e8c675]' : 'text-white/90 hover:bg-white/10'}`}
            >
              <Icon className="size-5" strokeWidth={1.9} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="ml-6 flex items-center gap-4 border-l border-white/20 pl-6">
          <button
            className="relative rounded-full p-2 hover:bg-white/10"
            aria-label="Notificaciones"
            type="button"
          >
            <Bell className="size-5" />
            <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[#e45547]" />
          </button>
          <div className="relative">
            <button
              className="flex items-center gap-2 rounded-full py-1 pr-1 hover:bg-white/10"
              type="button"
              onClick={() => setProfileOpen((value) => !value)}
              title="Perfil"
            >
              <span className="grid size-9 place-items-center rounded-full bg-[#c69a50] text-sm font-bold text-[#043b30]">
                {user.username.slice(0, 2).toUpperCase()}
              </span>
              <ChevronDown className="size-4" />
            </button>
            {profileOpen ? (
              <div className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-[#d6d1c6] bg-[#fffdfa] p-1.5 text-sm text-[#35413b] shadow-xl">
                <p className="px-2 py-1.5 text-xs text-[#69736c]">
                  {user.username}
                </p>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left hover:bg-[#edf1ed]"
                >
                  <UserRound className="size-4" />
                  Mi perfil
                </button>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[#a13f36] hover:bg-[#f9eeee]"
                  onClick={onLogout}
                >
                  <LogOut className="size-4" />
                  Cerrar sesión
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

export function BottomNavigation({
  activeRoute,
  user,
  onNavigate,
}: Omit<NavigationProps, 'onLogout'>) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 flex min-h-[78px] items-center justify-around bg-[#064235] px-1 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-2 text-white shadow-[0_-4px_18px_rgba(0,0,0,.18)] md:hidden"
      aria-label="Navegación principal"
    >
      {navigationItems.map(({ path, label, icon: Icon }) => (
        <button
          key={path}
          type="button"
          onClick={() => onNavigate(path)}
          className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-semibold ${activeRoute === path ? 'bg-[#075344] text-[#e8c675]' : 'text-white/85'}`}
        >
          <Icon className="size-5" strokeWidth={1.9} />
          <span>{label}</span>
        </button>
      ))}
      <button
        type="button"
        className="flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-1.5 text-[10px] font-semibold text-white/85"
        aria-label="Perfil"
      >
        <span className="grid size-5 place-items-center rounded-full bg-[#c69a50] text-[8px] font-bold text-[#043b30]">
          {user.username.slice(0, 2).toUpperCase()}
        </span>
        <span>Perfil</span>
      </button>
    </nav>
  );
}
