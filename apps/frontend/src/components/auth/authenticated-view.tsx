import { useState, type FormEvent } from 'react';
import { LogOut, Spade } from 'lucide-react';
import type { AuthUser } from '../../types/auth.js';
import PrimaryButton from './primary-button.js';

interface AuthenticatedViewProps {
  error: string;
  isSubmitting: boolean;
  onLogout: () => Promise<void>;
  onSetPassword: (password: string) => Promise<boolean>;
  user: AuthUser;
}

export default function AuthenticatedView({
  error,
  isSubmitting,
  onLogout,
  onSetPassword,
  user,
}: AuthenticatedViewProps) {
  const [password, setPassword] = useState('');
  const [isPasswordFormOpen, setIsPasswordFormOpen] = useState(false);
  const welcomeName = user.hasGoogleLogin
    ? user.email.split('@')[0]
    : user.username;

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (password.length < 12) {
      return;
    }

    const wasSaved = await onSetPassword(password);

    if (wasSaved) {
      setPassword('');
      setIsPasswordFormOpen(false);
    }
  };

  return (
    <section
      className="grid justify-items-center gap-4 pt-5 text-center"
      aria-live="polite"
    >
      <span
        className="grid size-14 place-items-center rounded-full bg-primary/10 text-primary"
        aria-hidden="true"
      >
        <Spade className="size-7" />
      </span>
      <h2 className="text-2xl font-bold text-background [font-family:Georgia,serif]">
        Bienvenido, {welcomeName}!
      </h2>
      <p className="max-w-sm text-sm leading-relaxed text-slate-600">
        Tu sesión está lista. Próximamente vas a poder unirte a una mesa.
      </p>
      {user.hasGoogleLogin && !user.hasPassword && isPasswordFormOpen ? (
        <form
          className="grid w-full gap-3 text-left"
          onSubmit={handlePasswordSubmit}
        >
          <p className="text-center text-sm leading-relaxed text-slate-600">
            Creá una contraseña para poder iniciar sesión también con el
            formulario.
          </p>
          <label
            className="grid gap-1 text-sm font-medium text-[#252521]"
            htmlFor="new-password"
          >
            Contraseña
            <input
              className="h-11 rounded-lg border border-border bg-white px-3 text-sm text-[#252521] outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
              id="new-password"
              minLength={12}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Al menos 12 caracteres"
              required
              type="password"
              value={password}
            />
          </label>
          {error ? (
            <p className="text-center text-sm text-error" role="alert">
              {error}
            </p>
          ) : null}
          <PrimaryButton disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Guardando...' : 'Crear contraseña'}
          </PrimaryButton>
        </form>
      ) : null}
      {user.hasGoogleLogin && !user.hasPassword && !isPasswordFormOpen ? (
        <button
          className="text-sm font-semibold text-primary underline underline-offset-2 transition hover:text-primary-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
          type="button"
          onClick={() => setIsPasswordFormOpen(true)}
        >
          Agregar una contraseña
        </button>
      ) : null}
      <PrimaryButton type="button" onClick={onLogout}>
        <span className="inline-flex items-center gap-2">
          <LogOut className="size-4" aria-hidden="true" />
          Cerrar sesión
        </span>
      </PrimaryButton>
    </section>
  );
}
