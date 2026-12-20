import googleLogo from '../../assets/auth/logos/google-logo.png';
import useGoogleIdentity from '../../hooks/use-google-identity.js';

interface GoogleAuthButtonProps {
  isSubmitting: boolean;
  label: string;
  onCredential: (credential: string) => void;
}

export default function GoogleAuthButton({
  isSubmitting,
  label,
  onCredential,
}: GoogleAuthButtonProps) {
  const { buttonRef, isConfigured } = useGoogleIdentity(onCredential);

  if (!isConfigured) {
    return (
      <p className="rounded-xl border border-border bg-white px-3 py-2.5 text-center text-sm text-slate-600">
        El acceso con Google requiere configurar{' '}
        <code className="font-mono">VITE_GOOGLE_CLIENT_ID</code>.
      </p>
    );
  }

  return (
    <div
      className={`relative h-[52px] ${isSubmitting ? 'pointer-events-none opacity-60' : ''}`}
      aria-busy={isSubmitting}
    >
      <div className="flex h-[52px] items-center justify-center gap-3 rounded-[11px] border border-border bg-white px-4 text-sm font-semibold text-text shadow-[0_2px_4px_rgba(0,0,0,0.1)]">
        <img
          className="size-6 mix-blend-multiply"
          src={googleLogo}
          alt=""
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
      <div
        ref={buttonRef}
        className="absolute inset-0 opacity-0 [&_iframe]:h-full! [&_iframe]:w-full!"
        aria-label="Continuar con Google"
      />
    </div>
  );
}
