import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export default function PrimaryButton({
  children,
  className = '',
  ...props
}: PrimaryButtonProps) {
  return (
    <button
      className={`h-12 w-full rounded-[11px] bg-linear-to-b from-[#00513F] to-[#003B2D] px-4 text-sm font-semibold text-white shadow-[0_3px_6px_rgba(0,0,0,0.18)] transition hover:brightness-110 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-wait disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
