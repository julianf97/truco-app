import type { ReactNode } from 'react';

interface FormFieldProps {
  children: ReactNode;
  error?: string;
  htmlFor: string;
  label: string;
}

export default function FormField({
  children,
  error,
  htmlFor,
  label,
}: FormFieldProps) {
  return (
    <div className="relative grid content-start gap-1 text-left">
      <label className="text-sm font-medium text-[#252521]" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {error ? (
        <p
          id={`${htmlFor}-error`}
          className="absolute left-0 top-full mt-1 max-w-full truncate text-xs leading-5 text-error"
          role="alert"
          title={error}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
