import { Mail, UserRound } from 'lucide-react';
import type { ChangeEvent, HTMLInputTypeAttribute } from 'react';
import FormField from './form-field.js';

interface TextFieldProps {
  autoComplete: string;
  error?: string;
  id: string;
  label: string;
  name: string;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  type?: HTMLInputTypeAttribute;
  value: string;
}

export default function TextField({
  autoComplete,
  error,
  id,
  label,
  name,
  onChange,
  placeholder,
  type = 'text',
  value,
}: TextFieldProps) {
  const Icon = type === 'email' ? Mail : UserRound;

  return (
    <FormField error={error} htmlFor={id} label={label}>
      <div
        className={`flex h-11 items-center rounded-lg border bg-white px-3 shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15 ${error ? 'border-error' : 'border-border'}`}
      >
        <Icon
          className="mr-2.5 size-5 shrink-0 text-[#4A4A46]"
          aria-hidden="true"
        />
        <input
          className="min-w-0 w-full border-0 bg-transparent text-sm text-[#252521] outline-none placeholder:text-[#777772]"
          id={id}
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={placeholder}
          required
        />
      </div>
    </FormField>
  );
}
