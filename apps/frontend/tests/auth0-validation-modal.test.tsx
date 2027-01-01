// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import AuthValidationModal from '../src/components/auth/auth-validation-modal.js';
import RegisterForm from '../src/components/auth/register-form.js';
import LoginForm from '../src/components/auth/login-form.js';
import Auth0Page from '../src/pages/auth/auth0-page.js';
import type useAuth0Authentication from '../src/hooks/use-auth0-authentication.js';

afterEach(cleanup);

describe('Auth0 form validation presentation', () => {
  it('shows the recovery reference content and returns to the login card', () => {
    const auth = {
      initialized: true,
      session: { status: 'anonymous' },
      error: '',
      fieldErrors: {},
      isSubmitting: false,
      passwordMinLength: 15,
      verificationEmail: null,
      clearError: vi.fn(),
    } as unknown as ReturnType<typeof useAuth0Authentication>;
    render(<Auth0Page auth={auth} />);
    fireEvent.click(screen.getByRole('button', { name: 'Olvidé mi contraseña' }));
    expect(screen.getByText('Recuperá el acceso a tu cuenta')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Recuperar contraseña' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: '¿No recibiste el correo?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Volver a iniciar sesión' }));
    expect(screen.getByText('Ingresá para jugar')).toBeTruthy();
  });

  it('centers recovery below the password and reserves space for submit-only field errors', () => {
    const onForgotPassword = vi.fn();
    render(<LoginForm isSubmitting={false} onSubmit={vi.fn(async () => true)} onForgotPassword={onForgotPassword} />);
    const forgot = screen.getByRole('button', { name: 'Olvidé mi contraseña' });
    const form = forgot.closest('form')!;
    expect(form.children).toHaveLength(4);
    expect(form.children[1]?.querySelector('input[name="password"]')).toBeTruthy();
    expect(form.children[2]).toBe(forgot);
    expect(forgot.className).toContain('justify-self-center');
    expect(screen.queryAllByRole('alert')).toHaveLength(0);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'invalid@' } });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.getByLabelText('Email').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Contraseña').getAttribute('aria-invalid')).toBe('true');
    expect(form.children[0]?.className).toContain('pb-3');
    expect(form.children[1]?.className).toContain('pb-3');
    fireEvent.click(forgot);
    expect(onForgotPassword).toHaveBeenCalledOnce();
  });

  it('keeps the registration card unchanged while typing and reports all submit errors together', () => {
    const onValidationError = vi.fn();
    const onSubmit = vi.fn(async () => true);
    render(<RegisterForm isSubmitting={false} passwordMinLength={12} onValidationError={onValidationError} onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText('Nombre de usuario'), { target: { value: 'a' } });
    fireEvent.blur(screen.getByLabelText('Nombre de usuario'));
    expect(screen.queryByText(/Al menos 12 caracteres/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Registrarse' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onValidationError).toHaveBeenCalledOnce();
    expect(Object.keys(onValidationError.mock.calls[0][0]).length).toBeGreaterThan(1);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows a rejected registration request in the existing modal', () => {
    const auth = {
      initialized: true,
      session: { status: 'anonymous' },
      error: '',
      fieldErrors: {},
      isSubmitting: false,
      passwordMinLength: 15,
      verificationEmail: null,
      clearError: vi.fn(),
    } as unknown as ReturnType<typeof useAuth0Authentication>;
    const view = render(<Auth0Page auth={auth} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    view.rerender(<Auth0Page auth={{ ...auth, error: 'No pudimos completar el registro con esos datos. Si ya tenés una cuenta, iniciá sesión o recuperá tu contraseña.' }} />);
    expect(screen.getByRole('dialog').textContent).toContain('recuperá tu contraseña');
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes with Escape and restores focus', () => {
    const onClose = vi.fn();
    const previous = document.createElement('button');
    document.body.append(previous);
    previous.focus();
    const view = render(<AuthValidationModal messages={['Ingresá un email válido.', 'Usá al menos 12 caracteres.']} onClose={onClose} />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
    view.unmount();
    expect(document.activeElement).toBe(previous);
    previous.remove();
  });
});
