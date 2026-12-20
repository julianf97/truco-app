import useAuthForm from '../../hooks/use-auth-form.js';
import type { LoginCredentials } from '../../types/auth.js';
import AuthFormLayout from './auth-form-layout.js';
import PasswordField from './password-field.js';
import PrimaryButton from './primary-button.js';
import TextField from './text-field.js';

interface LoginFormProps {
  isSubmitting: boolean;
  onSubmit: (credentials: LoginCredentials) => Promise<boolean>;
}

export default function LoginForm({ isSubmitting, onSubmit }: LoginFormProps) {
  const { errors, handleChange, handleSubmit, values } = useAuthForm(
    'login',
    onSubmit,
  );

  return (
    <AuthFormLayout onSubmit={handleSubmit}>
      <TextField
        autoComplete="email"
        error={errors.email}
        id="email"
        label="Email"
        name="email"
        onChange={handleChange}
        placeholder="Tu email"
        type="email"
        value={values.email}
      />
      <PasswordField
        autoComplete="current-password"
        error={errors.password}
        id="password"
        label="Contraseña"
        name="password"
        onChange={handleChange}
        value={values.password}
      />
      <PrimaryButton className="mt-3" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Iniciando sesión…' : 'Iniciar sesión'}
      </PrimaryButton>
    </AuthFormLayout>
  );
}
