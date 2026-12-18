import { LogOut, Spade } from 'lucide-react';
import type { AuthUser } from '../../types/auth.js';
import PrimaryButton from './primary-button.js';

interface AuthenticatedViewProps {
  onLogout: () => Promise<void>;
  user: AuthUser;
}

export default function AuthenticatedView({ onLogout, user }: AuthenticatedViewProps) {
  return (
    <section className="grid justify-items-center gap-4 pt-5 text-center" aria-live="polite">
      <span className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary" aria-hidden="true"><Spade className="size-7" /></span>
      <h2 className="text-2xl font-bold text-background [font-family:Georgia,serif]">¡Qué bueno verte, {user.username}!</h2>
      <p className="max-w-sm text-sm leading-relaxed text-slate-600">Tu sesión está lista. Próximamente vas a poder entrar a una mesa.</p>
      <PrimaryButton type="button" onClick={onLogout}><span className="inline-flex items-center gap-2"><LogOut className="size-4" aria-hidden="true" />Cerrar sesión</span></PrimaryButton>
    </section>
  );
}
