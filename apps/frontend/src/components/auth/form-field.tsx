import type { ReactNode } from 'react';

interface FormFieldProps {
  children: ReactNode;
  error?: string;
  htmlFor: string;
  label: string;
}

export default function FormField({ children, error, htmlFor, label }: FormFieldProps) {
  return (
    <div className="grid gap-1 text-left">
      <label className="text-sm font-medium text-[#252521]" htmlFor={htmlFor}>{label}</label>
      {children}
      {error ? <p id={`${htmlFor}-error`} className="text-sm text-error" role="alert">{error}</p> : null}
    </div>
  );
}

