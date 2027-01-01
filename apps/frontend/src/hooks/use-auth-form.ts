import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AUTH_MODES } from '../constants/auth.js';
import { IS_AUTH0 } from '../constants/auth-provider.js';
import type {
  AuthFormValues,
  AuthMode,
  FormErrors,
  LoginCredentials,
  RegisterCredentials,
} from '../types/auth.js';

const INITIAL_VALUES: AuthFormValues = {
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export function validateAuthForm(values: AuthFormValues, mode: AuthMode, passwordMinLength = 12): FormErrors {
  const errors: FormErrors = {};

  if (
    mode === AUTH_MODES.REGISTER &&
    !(IS_AUTH0 ? /^[a-zA-Z0-9_]{3,30}$/ : /^[a-zA-Z0-9_]{3,255}$/).test(values.username)
  ) {
    errors.username = IS_AUTH0 ? 'Usá entre 3 y 30 caracteres: letras, números o _.' : 'Mínimo 3 caracteres: letras, números o _.';
  }

  if (!/^\S+@\S+\.\S+$/.test(values.email)) {
    errors.email = 'Ingresá un email válido.';
  }

  if (!values.password) {
    errors.password = 'Ingresá tu contraseña.';
  } else if (mode === AUTH_MODES.REGISTER && values.password.length < passwordMinLength) {
    errors.password = `Usá al menos ${passwordMinLength} caracteres.`;
  } else if (IS_AUTH0 && mode === AUTH_MODES.REGISTER && new TextEncoder().encode(values.password).length > 72) {
    errors.password = 'Usá una contraseña de hasta 72 bytes.';
  }

  if (
    mode === AUTH_MODES.REGISTER &&
    values.password !== values.confirmPassword
  ) {
    errors.confirmPassword = 'Las contraseñas no coinciden.';
  }

  return errors;
}

export default function useAuthForm(
  mode: AuthMode,
  onSubmit: (
    credentials: LoginCredentials | RegisterCredentials,
  ) => Promise<boolean>,
  passwordMinLength = 12,
  onValidationError?: (errors: FormErrors) => void,
) {
  const submitting = useRef(false);
  const [values, setValues] = useState<AuthFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<FormErrors>({});

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    const key = name as keyof AuthFormValues;
    setValues((currentValues) => ({ ...currentValues, [key]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [key]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const nextErrors = validateAuthForm(values, mode, passwordMinLength);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      onValidationError?.(nextErrors);
      return;
    }

    const baseCredentials: LoginCredentials = {
      email: values.email.trim(),
      password: values.password,
    };
    const credentials =
      mode === AUTH_MODES.REGISTER
        ? { ...baseCredentials, username: values.username.trim() }
        : baseCredentials;
    submitting.current = true;
    try {
      const wasSuccessful = await onSubmit(credentials);
      if (wasSuccessful) setValues(INITIAL_VALUES);
    } finally { submitting.current = false; }
  }

  return { errors, handleChange, handleSubmit, values };
}
