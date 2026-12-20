interface AuthTabsProps {
  activeMode: 'login' | 'register';
  onChange: (mode: 'login' | 'register') => void;
}

export default function AuthTabs({ activeMode, onChange }: AuthTabsProps) {
  return (
    <div
      className="relative grid grid-cols-2 overflow-hidden rounded-[11px] border border-border bg-stone-100 p-0.5"
      role="tablist"
      aria-label="Acceso a la cuenta"
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-[9px] bg-linear-to-b from-[#00513F] to-[#003B2D] shadow-[0_2px_4px_rgba(0,0,0,0.18)] motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-in-out ${activeMode === 'register' ? 'translate-x-full' : 'translate-x-0'}`}
      />
      <button
        className={`relative z-10 h-11 rounded-[9px] px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${activeMode === 'login' ? 'text-white' : 'text-text hover:bg-white/70'}`}
        type="button"
        role="tab"
        aria-selected={activeMode === 'login'}
        onClick={() => onChange('login')}
      >
        Iniciar sesión
      </button>
      <button
        className={`relative z-10 h-11 rounded-[9px] px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${activeMode === 'register' ? 'text-white' : 'text-text hover:bg-white/70'}`}
        type="button"
        role="tab"
        aria-selected={activeMode === 'register'}
        onClick={() => onChange('register')}
      >
        Registrarse
      </button>
    </div>
  );
}
