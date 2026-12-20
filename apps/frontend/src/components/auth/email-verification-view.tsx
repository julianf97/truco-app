import { useState, type FormEvent } from 'react';
import AuthFeedback from './auth-feedback.js';
import PrimaryButton from './primary-button.js';

interface EmailVerificationViewProps {
  email: string;
  error: string;
  isSubmitting: boolean;
  onResend: () => Promise<boolean>;
  onSubmit: (code: string) => Promise<boolean>;
}

export default function EmailVerificationView({
  email,
  error,
  isSubmitting,
  onResend,
  onSubmit,
}: EmailVerificationViewProps) {
  const [code, setCode] = useState('');
  const [resent, setResent] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSubmit(code);
  };

  const handleResend = async () => {
    const wasResent = await onResend();
    setResent(wasResent);
  };

  return (
    <section
      className="grid justify-items-center gap-4 pt-5 text-center"
      aria-live="polite"
    >
      <h2 className="text-2xl font-bold text-background [font-family:Georgia,serif]">
        Verificá tu email
      </h2>
      <p className="max-w-sm text-sm leading-relaxed text-slate-600">
        Enviamos un código de 6 dígitos a <strong>{email}</strong>.
      </p>
      <form className="grid w-full gap-3" onSubmit={handleSubmit}>
        <label
          className="grid gap-1 text-left text-sm font-medium text-[#252521]"
          htmlFor="verification-code"
        >
          Código de verificación
          <input
            autoComplete="one-time-code"
            className="h-11 rounded-lg border border-border bg-white px-3 text-center text-lg tracking-[0.35em] text-[#252521] outline-none focus:border-primary focus:ring-3 focus:ring-primary/15"
            id="verification-code"
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            pattern="\d{6}"
            placeholder="000000"
            required
            value={code}
          />
        </label>
        <PrimaryButton
          disabled={isSubmitting || code.length !== 6}
          type="submit"
        >
          {isSubmitting ? 'Verificando...' : 'Verificar cuenta'}
        </PrimaryButton>
      </form>
      <button
        className="text-sm font-semibold text-primary underline underline-offset-2 transition hover:text-primary-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
        disabled={isSubmitting}
        type="button"
        onClick={handleResend}
      >
        Reenviar código
      </button>
      {resent ? (
        <p className="text-sm text-primary">Código reenviado.</p>
      ) : null}
      <AuthFeedback message={error} />
    </section>
  );
}
