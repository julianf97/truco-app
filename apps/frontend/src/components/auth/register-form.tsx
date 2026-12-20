import useAuthForm from '../../hooks/use-auth-form.js';
import type { RegisterCredentials } from '../../types/auth.js';
import AuthFormLayout from './auth-form-layout.js';
import PasswordField from './password-field.js';
import PrimaryButton from './primary-button.js';
import TextField from './text-field.js';

interface RegisterFormProps {
  isSubmitting: boolean;
  onSubmit: (credentials: RegisterCredentials) => Promise<boolean>;
}

export default function RegisterForm({
  isSubmitting,
  onSubmit,
}: RegisterFormProps) {
  const { errors, handleChange, handleSubmit, values } = useAuthForm(
    'register',
    (credentials) => onSubmit(credentials as RegisterCredentials),
  );

  return (
    <AuthFormLayout twoColumns onSubmit={handleSubmit}>
      <TextField
        autoComplete="username"
        error={errors.username}
        id="username"
        label="Nombre de usuario"
        name="username"
        onChange={handleChange}
        placeholder="Tu apodo"
        value={values.username}
      />
      <TextField
        autoComplete="email"
        error={errors.email}
        id="register-email"
        label="Email"
        name="email"
        onChange={handleChange}
        placeholder="Tu email"
        type="email"
        value={values.email}
      />
      <PasswordField
        autoComplete="new-password"
        error={errors.password}
        id="register-password"
        label="Contraseña"
        name="password"
        onChange={handleChange}
        value={values.password}
      />
      <PasswordField
        autoComplete="new-password"
        error={errors.confirmPassword}
        id="confirm-password"
        label="Confirmá tu contraseña"
        name="confirmPassword"
        onChange={handleChange}
        value={values.confirmPassword}
      />
      <PrimaryButton
        className="mt-3 md:col-span-2"
        type="submit"
        disabled={isSubmitting}
      >
        {isSubmitting ? 'Registrando…' : 'Registrarse'}
      </PrimaryButton>
    </AuthFormLayout>
  );
}
