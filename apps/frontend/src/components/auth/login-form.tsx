import useAuthForm from '../../hooks/use-auth-form.js';
import type { FormErrors, LoginCredentials } from '../../types/auth.js';
import AuthFormLayout from './auth-form-layout.js';
import PasswordField from './password-field.js';
import PrimaryButton from './primary-button.js';
import TextField from './text-field.js';

interface LoginFormProps {
  isSubmitting: boolean;
  onSubmit: (credentials: LoginCredentials) => Promise<boolean>;
  onValidationError?: (errors: FormErrors) => void;
  onForgotPassword?: () => void;
}

export default function LoginForm({ isSubmitting, onSubmit, onValidationError, onForgotPassword }: LoginFormProps) {
  const { errors, handleChange, handleSubmit, values } = useAuthForm(
    'login',
    onSubmit,
    12,
    onValidationError,
  );

  return (
    <AuthFormLayout className={onForgotPassword ? 'gap-y-1' : undefined} onSubmit={handleSubmit}>
      <div className={onForgotPassword ? 'pb-3' : ''}>
        <TextField
          autoComplete="email"
          error={onValidationError ? undefined : errors.email}
          id="email"
          label="Email"
          name="email"
          onChange={handleChange}
          placeholder="Tu email"
          type="email"
          value={values.email}
        />
      </div>
      <div className={onForgotPassword ? 'pb-3' : ''}>
        <PasswordField
          autoComplete="current-password"
          error={onValidationError ? undefined : errors.password}
          id="password"
          label="Contraseña"
          name="password"
          onChange={handleChange}
          value={values.password}
        />
      </div>
      {onForgotPassword ? (
        <button className="justify-self-center text-sm font-semibold text-primary underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary" type="button" onClick={onForgotPassword}>
          Olvidé mi contraseña
        </button>
      ) : null}
      <PrimaryButton className={onForgotPassword ? 'mt-1' : 'mt-3'} type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Iniciando sesión…' : 'Iniciar sesión'}
      </PrimaryButton>
    </AuthFormLayout>
  );
}
