import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Mail } from 'lucide-react';
import AuthBackground from '../../components/auth/auth-background.js';
import AuthCard from '../../components/auth/auth-card.js';
import AuthDivider from '../../components/auth/auth-divider.js';
import AuthValidationModal from '../../components/auth/auth-validation-modal.js';
import AuthHeader from '../../components/auth/auth-header.js';
import AuthTabs from '../../components/auth/auth-tabs.js';
import GoogleUsernameForm from '../../components/auth/google-username-form.js';
import LoginForm from '../../components/auth/login-form.js';
import RegisterForm from '../../components/auth/register-form.js';
import PasswordField from '../../components/auth/password-field.js';
import PrimaryButton from '../../components/auth/primary-button.js';
import TextField from '../../components/auth/text-field.js';
import googleLogo from '../../assets/auth/logos/google-logo.png';
import type useAuth0Authentication from '../../hooks/use-auth0-authentication.js';
import type { AuthMode, FormErrors } from '../../types/auth.js';

export default function Auth0Page({ auth }: { auth: ReturnType<typeof useAuth0Authentication> }) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [reset, setReset] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [modalMessages, setModalMessages] = useState<string[]>([]);
  const closeModal = useCallback(() => setModalMessages([]), []);
  const showValidation = (errors: FormErrors) => {
    auth.clearError();
    setModalMessages([...new Set(Object.values(errors).filter((message): message is string => Boolean(message)))]);
  };
  useEffect(() => {
    if (!auth.error) return;
    setModalMessages([...new Set([...Object.values(auth.fieldErrors), auth.error].filter((message): message is string => Boolean(message)))]);
  }, [auth.error, auth.fieldErrors]);
  const changeMode = (value: AuthMode) => { setMode(value); setReset(false); setNotice(''); closeModal(); auth.clearError(); };
  const loading = !auth.initialized;
  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-x-hidden overflow-y-auto bg-background px-4 py-8 font-sans md:min-h-dvh md:px-8 lg:px-12" aria-label="Autenticación de Truco Online">
      <AuthBackground />
      <div className="relative z-10 flex w-full justify-center">
        <AuthCard unifiedHeight={!loading && (auth.session.status === 'anonymous' || reset)}>
          <AuthHeader subtitle={reset ? 'Recuperá el acceso a tu cuenta' : undefined} />
          {loading ? <p className="pt-5 text-center text-sm text-text" role="status">Verificando sesión…</p> : auth.session.status === 'profile_required' ? (
            <GoogleUsernameForm error="" isSubmitting={auth.isSubmitting} onCancel={() => { void auth.logout(); }} onSubmit={auth.completeProfile} />
          ) : auth.session.status === 'link_required' ? (
            <form className="mt-3 grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); if (password) void auth.link(password); else setModalMessages(['Ingres? la contrase?a de tu cuenta anterior.']); }}>
              <p className="text-sm text-text">Para conservar tu perfil e historial, confirmá la contraseña de tu cuenta anterior. No vinculamos cuentas sólo por el email.</p>
              <PasswordField autoComplete="current-password" id="link-password" label="Contraseña de tu cuenta anterior" name="password" onChange={(event) => setPassword(event.target.value)} value={password} />
              <PrimaryButton disabled={auth.isSubmitting || !password} type="submit">Confirmar identidad</PrimaryButton>
              <button className="text-sm font-semibold text-primary underline" type="button" onClick={() => { void auth.logout(); }}>Volver</button>
            </form>
          ) : auth.verificationEmail ? (
            <section className="grid justify-items-center gap-4 pt-5 text-center" aria-live="polite">
              <h2 className="text-2xl font-bold text-background [font-family:Georgia,serif]">Verificá tu email</h2>
              <p className="max-w-sm text-sm leading-relaxed text-slate-600">Revisá la bandeja de entrada y spam de <strong>{auth.verificationEmail}</strong>. Abrí el enlace del correo de verificación para confirmar tu cuenta.</p>
              <p className="max-w-sm text-sm text-slate-600">Si el enlace venció o ya no es válido, solicitá uno nuevo. La verificación se confirma con Auth0, no desde esta pantalla.</p>
              <PrimaryButton disabled={auth.isSubmitting} type="button" onClick={async () => { if (await auth.checkVerification()) setNotice('Estado actualizado. Si ya verificaste el correo, iniciá sesión para continuar.'); }}>Ya abrí el enlace</PrimaryButton>
              <button className="text-sm font-semibold text-primary underline underline-offset-2 disabled:opacity-60" disabled={auth.isSubmitting || auth.session.status !== 'verification_required'} type="button" onClick={async () => { if (await auth.resend()) setNotice('Correo de verificación reenviado. Revisá también la carpeta de spam.'); }}>Reenviar correo</button>
              {auth.session.status !== 'verification_required' ? <p className="text-sm text-slate-600">Iniciá sesión para comprobar la verificación o solicitar otro correo.</p> : null}
              <button className="text-sm font-semibold text-primary underline" type="button" onClick={() => { auth.returnToLogin(); setNotice(''); }}>Volver a iniciar sesión</button>
              {notice ? <p className="text-sm text-primary" role="status">{notice}</p> : null}
            </section>
          ) : reset ? (
            <form className="mt-3 flex flex-1 flex-col justify-between gap-2" noValidate onSubmit={async (event) => { event.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(email)) { setModalMessages(['Ingresá un email válido.']); return; } if (await auth.resetPassword(email)) setNotice('Si la cuenta permite recuperar la contraseña, recibirás un correo con las instrucciones.'); }}>
              <div className="relative mx-auto grid size-16 place-items-center rounded-full bg-[#DCE8D1] text-[#004535]" aria-hidden="true">
                <Mail className="size-9 stroke-[1.7]" />
                <KeyRound className="absolute bottom-2 right-1 size-6 rotate-[-30deg] rounded-full bg-[#DCE8D1] stroke-[2]" />
              </div>
              <div className="text-center">
                <h2 className="text-2xl font-bold text-[#2D2D2D]">Recuperar contraseña</h2>
                <p className="mx-auto mt-1 max-w-[28rem] text-sm leading-relaxed text-[#44443F]">Ingresá el email asociado a tu cuenta y te enviaremos un enlace para crear una nueva contraseña.</p>
              </div>
              <TextField autoComplete="email" id="reset-email" label="Email" name="email" onChange={(event) => { setEmail(event.target.value); setNotice(''); }} placeholder="Tu email" type="email" value={email} />
              <PrimaryButton disabled={auth.isSubmitting} type="submit">Enviar instrucciones</PrimaryButton>
              <button className="justify-self-center text-sm font-semibold text-primary underline underline-offset-2" type="button" onClick={() => changeMode('login')}>Volver a iniciar sesión</button>
              <div className="flex items-center gap-3 rounded-xl border border-[#A4BA8E] bg-[#EFF2E7] p-3 text-left">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#D6E5C9] text-[#004535]" aria-hidden="true"><Mail className="size-6" /></span>
                <div className="min-w-0 border-l border-[#A4BA8E] pl-3">
                  <h3 className="text-base font-bold text-[#004535]">¿No recibiste el correo?</h3>
                  <p className="text-xs leading-relaxed text-[#252521] sm:text-sm">Revisá la carpeta de spam o correo no deseado y verificá que el email sea correcto.</p>
                </div>
              </div>
              {notice ? <p className="text-center text-sm text-primary" role="status">{notice}</p> : null}
            </form>
          ) : (
            <div className={`mt-3 ${mode === 'login' ? 'flex flex-1 flex-col justify-between gap-2' : 'grid gap-3'}`}>
              <AuthTabs activeMode={mode} onChange={changeMode} />
              {auth.session.status === 'login_required' ? <p className="text-center text-sm text-primary" role="status">Tu correo ya está verificado. Iniciá sesión para continuar.</p> : null}
              {mode === 'login' ? (
                <LoginForm isSubmitting={auth.isSubmitting} onSubmit={auth.login} onForgotPassword={() => { setReset(true); auth.clearError(); }} />
              ) : (
                <RegisterForm isSubmitting={auth.isSubmitting} passwordMinLength={auth.passwordMinLength} onValidationError={showValidation} onSubmit={auth.register} />
              )}
              <p className="text-center text-sm text-text">{mode === 'login' ? '¿No tenés cuenta?' : '¿Ya tenés cuenta?'}{' '}<button className="rounded-sm border-0 bg-transparent p-0 font-bold text-primary transition hover:text-primary-hover focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary" type="button" onClick={() => changeMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Registrate' : 'Iniciá sesión'}</button></p>
              <AuthDivider />
              <button className="flex h-[52px] items-center justify-center gap-3 rounded-[11px] border border-border bg-white px-4 text-sm font-semibold text-text shadow-[0_2px_4px_rgba(0,0,0,0.1)] disabled:opacity-60" disabled={auth.isSubmitting} type="button" onClick={() => { void auth.google(); }}><img className="size-6 mix-blend-multiply" src={googleLogo} alt="" aria-hidden="true" />{mode === 'login' ? 'Iniciar sesión con Google' : 'Registrarse con Google'}</button>
            </div>
          )}
        </AuthCard>
      </div>
      {modalMessages.length > 0 ? <AuthValidationModal messages={modalMessages} onClose={closeModal} /> : null}
    </main>
  );
}
