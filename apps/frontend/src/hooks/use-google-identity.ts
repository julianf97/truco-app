import { useEffect, useRef } from 'react';
import { GOOGLE_CLIENT_ID } from '../constants/auth.js';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

type CredentialHandler = (credential: string) => void | Promise<unknown>;

let scriptLoadPromise: Promise<void> | null = null;
let initializedClientId: string | null = null;
let activeCredentialHandler: CredentialHandler | null = null;
let isHandlingCredential = false;

function getGoogleIdentity() {
  return window.google?.accounts?.id;
}

function loadGoogleScript() {
  if (getGoogleIdentity()) return Promise.resolve();
  if (scriptLoadPromise) return scriptLoadPromise;

  const existingScript = document.querySelector<HTMLScriptElement>(
    `script[src="${GOOGLE_SCRIPT_URL}"]`,
  );
  const script = existingScript ?? document.createElement('script');

  if (!existingScript) {
    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    document.head.append(script);
  }

  scriptLoadPromise = new Promise((resolve, reject) => {
    const handleLoad = () => {
      cleanup();
      resolve();
    };
    const handleError = () => {
      cleanup();
      scriptLoadPromise = null;
      reject(new Error('No se pudo cargar Google Identity Services.'));
    };
    const cleanup = () => {
      script.removeEventListener('load', handleLoad);
      script.removeEventListener('error', handleError);
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });

    if (getGoogleIdentity()) handleLoad();
  });

  return scriptLoadPromise;
}

async function initializeGoogleIdentity(clientId: string) {
  await loadGoogleScript();

  const googleIdentity = getGoogleIdentity();
  if (!googleIdentity) {
    throw new Error('Google Identity Services no está disponible.');
  }

  if (initializedClientId === clientId) return googleIdentity;

  googleIdentity.initialize({
    client_id: clientId,
    callback: ({ credential }) => {
      if (!credential || isHandlingCredential || !activeCredentialHandler) return;

      isHandlingCredential = true;
      void Promise.resolve(activeCredentialHandler(credential)).finally(() => {
        isHandlingCredential = false;
      });
    },
  });
  initializedClientId = clientId;

  return googleIdentity;
}

export default function useGoogleIdentity(onCredential: CredentialHandler) {
  const buttonRef = useRef<HTMLDivElement>(null);
  const credentialHandlerRef = useRef(onCredential);

  useEffect(() => {
    credentialHandlerRef.current = onCredential;
    const credentialHandler = (credential: string) =>
      credentialHandlerRef.current(credential);
    activeCredentialHandler = credentialHandler;

    return () => {
      if (activeCredentialHandler === credentialHandler) {
        activeCredentialHandler = null;
      }
    };
  }, [onCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !buttonRef.current) return undefined;

    let isDisposed = false;
    const buttonElement = buttonRef.current;

    void initializeGoogleIdentity(GOOGLE_CLIENT_ID)
      .then((googleIdentity) => {
        if (isDisposed || !buttonElement.isConnected) return;

        buttonElement.replaceChildren();
        googleIdentity.renderButton(buttonElement, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: Math.floor(buttonElement.getBoundingClientRect().width || 400),
        });
      })
      .catch(() => {
        // The visible fallback is intentionally handled by the browser button.
      });

    return () => {
      isDisposed = true;
      buttonElement.replaceChildren();
    };
  }, []);

  return { buttonRef, isConfigured: Boolean(GOOGLE_CLIENT_ID) };
}
