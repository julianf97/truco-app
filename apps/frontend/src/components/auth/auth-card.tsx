import type { ReactNode } from 'react';

interface AuthCardProps {
  children: ReactNode;
  unifiedHeight?: boolean;
}

export default function AuthCard({ children, unifiedHeight = false }: AuthCardProps) {
  return (
    <section
      className={`relative z-10 w-full max-w-[400px] overflow-visible rounded-[20px] border border-white/70 bg-surface px-6 pb-6 pt-[64px] shadow-[0_14px_30px_rgba(0,0,0,0.22)] md:max-w-[480px] md:rounded-3xl md:px-8 md:pb-7 md:pt-[72px] lg:max-w-[560px] lg:px-9 lg:pb-7 lg:pt-[72px] ${unifiedHeight ? 'flex min-h-[774px] flex-col md:min-h-[630px]' : ''}`}
      aria-live="polite"
    >
      {children}
    </section>
  );
}
