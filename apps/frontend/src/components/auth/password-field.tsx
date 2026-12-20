import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import FormField from './form-field.js';

interface PasswordFieldProps {
  autoComplete: 'current-password' | 'new-password';
  error?: string;
  id: string;
  label: string;
  name: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  value: string;
}

export default function PasswordField({
  autoComplete,
  error,
  id,
  label,
  name,
  onChange,
  value,
}: PasswordFieldProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <FormField error={error} htmlFor={id} label={label}>
      <div
        className={`flex h-11 items-center rounded-lg border bg-white px-3 shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15 ${error ? 'border-error' : 'border-border'}`}
      >
        <LockKeyhole
          className="mr-2.5 size-5 shrink-0 text-[#4A4A46]"
          aria-hidden="true"
        />
        <input
          className="min-w-0 w-full border-0 bg-transparent text-sm text-[#252521] outline-none placeholder:text-[#777772]"
          id={id}
          name={name}
          type={isVisible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder="Tu contraseña"
          required
        />
        <button
          className="-mr-1 grid size-9 place-items-center rounded-lg text-[#4A4A46] outline-none transition hover:bg-slate-100 focus-visible:ring-3 focus-visible:ring-primary/25"
          type="button"
          aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => setIsVisible((currentValue) => !currentValue)}
        >
          {isVisible ? (
            <EyeOff className="size-5" aria-hidden="true" />
          ) : (
            <Eye className="size-5" aria-hidden="true" />
          )}
        </button>
      </div>
    </FormField>
  );
}
