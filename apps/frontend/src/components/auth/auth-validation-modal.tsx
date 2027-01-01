import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, X } from 'lucide-react';
import PrimaryButton from './primary-button.js';

interface AuthValidationModalProps {
  messages: string[];
  onClose: () => void;
}

export default function AuthValidationModal({ messages, onClose }: AuthValidationModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose(); }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const buttons = Array.from(dialogRef.current.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
      if (buttons.length === 0) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); previousFocus.current?.focus(); };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="auth-validation-title" aria-describedby="auth-validation-messages" className="w-full max-w-md rounded-[20px] border border-white/70 bg-surface p-6 shadow-[0_18px_50px_rgba(0,0,0,0.28)] md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-primary"><AlertCircle className="size-5 shrink-0" aria-hidden="true" /><h2 id="auth-validation-title" className="text-xl font-bold [font-family:Georgia,serif]">Revisá los datos ingresados</h2></div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1 text-text hover:bg-black/5 focus-visible:outline-3 focus-visible:outline-primary"><X className="size-5" aria-hidden="true" /></button>
        </div>
        <ul id="auth-validation-messages" className="my-5 grid gap-2 text-sm leading-relaxed text-text">{messages.map((message) => <li key={message}>• {message}</li>)}</ul>
        <PrimaryButton type="button" onClick={onClose}>Entendido</PrimaryButton>
      </div>
    </div>,
    document.body,
  );
}
