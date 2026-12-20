import type { FormEventHandler, ReactNode } from 'react';

interface AuthFormLayoutProps {
  children: ReactNode;
  onSubmit: FormEventHandler<HTMLFormElement>;
  twoColumns?: boolean;
}

export default function AuthFormLayout({
  children,
  onSubmit,
  twoColumns = false,
}: AuthFormLayoutProps) {
  return (
    <form
      className={`grid gap-y-5 ${twoColumns ? 'md:grid-cols-2 md:gap-x-3' : ''}`}
      onSubmit={onSubmit}
      noValidate
    >
      {children}
    </form>
  );
}
