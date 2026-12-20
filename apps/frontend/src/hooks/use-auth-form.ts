import { useState, type ChangeEvent, type FormEvent } from 'react';
import { AUTH_MODES } from '../constants/auth.js';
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

function validate(values: AuthFormValues, mode: AuthMode): FormErrors {
  const errors: FormErrors = {};

  if (
    mode === AUTH_MODES.REGISTER &&
    !/^[a-zA-Z0-9_]{3,255}$/.test(values.username)
  ) {
    errors.username = 'Mínimo 3 caracteres: letras, números o _.';
  }

  if (!/^\S+@\S+\.\S+$/.test(values.email)) {
    errors.email = 'Ingresá un email válido.';
  }

  if (values.password.length < 12) {
    errors.password = 'Mínimo 12 caracteres.';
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
) {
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
    const nextErrors = validate(values, mode);
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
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
    const wasSuccessful = await onSubmit(credentials);

    if (wasSuccessful) {
      setValues(INITIAL_VALUES);
    }
  }

  return { errors, handleChange, handleSubmit, values };
}
