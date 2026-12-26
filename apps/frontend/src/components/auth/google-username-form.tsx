import { useState, type ChangeEvent, type FormEvent } from 'react';
import AuthFeedback from './auth-feedback.js';
import AuthFormLayout from './auth-form-layout.js';
import PrimaryButton from './primary-button.js';
import TextField from './text-field.js';

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,255}$/;

interface GoogleUsernameFormProps {
  error: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (username: string) => Promise<boolean>;
}

export default function GoogleUsernameForm({
  error,
  isSubmitting,
  onCancel,
  onSubmit,
}: GoogleUsernameFormProps) {
  const [username, setUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    setUsername(event.target.value);
    setUsernameError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedUsername = username.trim();

    if (!USERNAME_PATTERN.test(trimmedUsername)) {
      setUsernameError('M\u00ednimo 3 caracteres: letras, n\u00fameros o _.');
      return;
    }

    await onSubmit(trimmedUsername);
  }

  return (
    <div className="mt-3 grid gap-4">
      <div className="grid gap-1 text-center">
        <h2 className="text-xl font-bold text-text">{'Eleg\u00ed tu nombre de usuario'}</h2>
        <p className="text-sm text-text">
          {'Ser\u00e1 el nombre con el que te van a ver en las mesas.'}
        </p>
      </div>
      <AuthFormLayout onSubmit={handleSubmit}>
        <TextField
          autoComplete="username"
          error={usernameError}
          id="google-username"
          label="Nombre de usuario"
          name="username"
          onChange={handleChange}
          placeholder="Tu apodo"
          value={username}
        />
        <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            className="rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-semibold text-text transition hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Volver
          </button>
          <PrimaryButton type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Registrando\u2026' : 'Confirmar registro'}
          </PrimaryButton>
        </div>
      </AuthFormLayout>
      <AuthFeedback message={error} />
    </div>
  );
}
