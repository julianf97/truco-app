import { Auth0RequestError } from './auth0-session.js';
import type { FormErrors } from '../types/auth.js';

function codeOf(error: unknown) {
  if (error instanceof Auth0RequestError) return error.code;
  if (typeof error === 'object' && error !== null) {
    const record = error as Record<string, unknown>;
    if (typeof record.code === 'string') return record.code;
    if (typeof record.error === 'string') return record.error;
  }
  return '';
}
export function getAuth0ErrorMessage(error: unknown): string {
  const code = codeOf(error).toLowerCase();
  const messages: Record<string, string> = {
    invalid_user_password: 'El email o la contrase\u00f1a son incorrectos.',
    invalid_grant: 'No pudimos iniciar la sesi\u00f3n. Revis\u00e1 tus datos e intent\u00e1 nuevamente.',
    invalid_credentials: 'El email o la contrase\u00f1a son incorrectos.',
    invalid_password: 'Tu contrase\u00f1a todav\u00eda no cumple todos los requisitos de seguridad.',
    password_requirements: 'Tu contraseña todavía no cumple todos los requisitos de seguridad.',
    passwordstrengtherror: 'Tu contrase\u00f1a todav\u00eda no cumple todos los requisitos de seguridad.',
    password_dictionary_error: 'Eleg\u00ed una contrase\u00f1a menos com\u00fan y dif\u00edcil de adivinar.',
    password_no_user_info_error: 'La contrase\u00f1a no debe contener tus datos personales.',
    username_unavailable: 'Ese nombre de usuario no est\u00e1 disponible. Eleg\u00ed otro.',
    username_invalid: 'Usá entre 3 y 30 caracteres: letras, números o _.',
    resource_conflict: 'Ese nombre de usuario no est\u00e1 disponible. Eleg\u00ed otro.',
    too_many_requests: 'Realizaste demasiados intentos. Esper\u00e1 unos minutos y volv\u00e9 a intentarlo.',
    too_many_attempts: 'Realizaste demasiados intentos. Esper\u00e1 unos minutos y volv\u00e9 a intentarlo.',
    network_error: 'No pudimos conectarnos. Revis\u00e1 tu conexi\u00f3n e intent\u00e1 nuevamente.',
    request_error: 'No pudimos conectarnos. Revis\u00e1 tu conexi\u00f3n e intent\u00e1 nuevamente.',
    access_denied: 'No se complet\u00f3 la autorizaci\u00f3n. Pod\u00e9s volver a intentarlo.',
    login_required: 'Tu sesi\u00f3n venci\u00f3. Inici\u00e1 sesi\u00f3n nuevamente.',
    session_expired: 'Tu sesi\u00f3n venci\u00f3. Inici\u00e1 sesi\u00f3n nuevamente.',
    email_not_verified: 'Abr\u00ed el enlace de verificaci\u00f3n enviado a tu correo electr\u00f3nico.',
    verification_unavailable: 'No pudimos enviar el correo en este momento. Intentá más tarde.',
  };
  if (error instanceof Auth0RequestError && error.status === 429) return messages.too_many_requests;
  if (error instanceof Auth0RequestError && error.status >= 500) return 'El servicio no está disponible en este momento. Intentá nuevamente en unos minutos.';
  return messages[code] ?? 'No pudimos completar la solicitud. Revis\u00e1 tus datos e intent\u00e1 nuevamente.';
}
export function getAuth0RegistrationErrorMessage(error: unknown): string {
  const code = codeOf(error).toLowerCase();
  if (['auth0_request_rejected', 'invalid_signup', 'user_exists', 'username_exists'].includes(code)) {
    return 'No pudimos completar el registro con esos datos. Revisalos e intentá nuevamente. Si ya tenés una cuenta, iniciá sesión o recuperá tu contraseña.';
  }
  return getAuth0ErrorMessage(error);
}
export function getAuth0FieldErrors(error: unknown): FormErrors {
  const code = codeOf(error).toLowerCase();
  if (error instanceof Auth0RequestError && error.rules.length) {
    const requirements = error.rules.flatMap((rule) => {
      const length = rule.format[0];
      if (rule.code === 'lengthAtLeast' && Number.isInteger(length) && length > 0 && length < 1000) return [`Usá al menos ${length} caracteres.`];
      if (rule.code === 'maxLength' && Number.isInteger(length) && length > 0 && length < 1000) return [`La contraseña supera el máximo permitido de ${length} caracteres.`];
      if (['containsAtLeast', 'shouldContain'].includes(rule.code)) return ['Combiná los tipos de caracteres requeridos por la política de seguridad.'];
      if (rule.code === 'identicalChars') return ['Evitá repetir el mismo carácter consecutivamente.'];
      return [];
    });
    return { password: requirements.join(' ') || getAuth0ErrorMessage(error) };
  }
  if (['password_requirements', 'invalid_password', 'passwordstrengtherror', 'password_dictionary_error', 'password_no_user_info_error'].includes(code)) return { password: getAuth0ErrorMessage(error) };
  if (['username_invalid', 'username_unavailable', 'resource_conflict'].includes(code)) return { username: getAuth0ErrorMessage(error) };
  if (error instanceof Auth0RequestError) {
    const result: FormErrors = {};
    for (const key of Object.keys(error.fieldErrors) as (keyof FormErrors)[]) {
      result[key] = key === 'username' ? 'Revis\u00e1 el nombre de usuario.' : key === 'email' ? 'Ingres\u00e1 un email v\u00e1lido.' : 'Revis\u00e1 los requisitos de la contrase\u00f1a.';
    }
    return result;
  }
  return {};
}
