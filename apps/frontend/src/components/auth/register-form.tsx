import useAuthForm from '../../hooks/use-auth-form.js';
import type { FormErrors, RegisterCredentials } from '../../types/auth.js';
import AuthFormLayout from './auth-form-layout.js';
import PasswordField from './password-field.js';
import PrimaryButton from './primary-button.js';
import TextField from './text-field.js';

interface RegisterFormProps {
  isSubmitting: boolean;
  fieldErrors?: FormErrors;
  passwordMinLength?: number | null;
  onFieldChange?: (field: keyof FormErrors) => void;
  onValidationError?: (errors: FormErrors) => void;
  onSubmit: (credentials: RegisterCredentials) => Promise<boolean>;
}

export default function RegisterForm({
  isSubmitting,
  onSubmit,
  fieldErrors = {},
  passwordMinLength = 12,
  onFieldChange,
  onValidationError,
}: RegisterFormProps) {
  const { errors, handleChange: change, handleSubmit, values } = useAuthForm(
    'register',
    (credentials) => onSubmit(credentials as RegisterCredentials),
    passwordMinLength ?? 1,
    onValidationError,
  );

  const handleChange: typeof change = (event) => {
    change(event);
    onFieldChange?.(event.target.name as keyof FormErrors);
  };
  const getError = (field: keyof FormErrors) => onValidationError ? undefined : errors[field] ?? fieldErrors[field];
  return (
    <AuthFormLayout twoColumns onSubmit={handleSubmit}>
      <TextField
        autoComplete="username"
        error={getError('username')}
        id="username"
        label="Nombre de usuario"
        name="username"
        onChange={handleChange}
        placeholder="Tu apodo"
        value={values.username}
      />
      <TextField
        autoComplete="email"
        error={getError('email')}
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
        error={getError('password')}
        id="register-password"
        label="Contraseña"
        name="password"
        onChange={handleChange}
        value={values.password}
      />
      <PasswordField
        autoComplete="new-password"
        error={getError('confirmPassword')}
        id="confirm-password"
        label="Confirmá tu contraseña"
        name="confirmPassword"
        onChange={handleChange}
        value={values.confirmPassword}
      />
      <PrimaryButton
        className="mt-3 md:col-span-2"
        type="submit"
        disabled={isSubmitting || passwordMinLength === null}
      >
        {isSubmitting ? 'Registrando…' : 'Registrarse'}
      </PrimaryButton>
    </AuthFormLayout>
  );
}
