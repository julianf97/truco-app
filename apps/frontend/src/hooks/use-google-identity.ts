import { useEffect, useRef } from 'react';
import { GOOGLE_CLIENT_ID } from '../constants/auth.js';

const GOOGLE_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

function getGoogleIdentity() {
  return window.google?.accounts?.id;
}

export default function useGoogleIdentity(
  onCredential: (credential: string) => void,
) {
  const buttonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || !buttonRef.current) {
      return undefined;
    }

    const renderButton = () => {
      const googleIdentity = getGoogleIdentity();

      if (!googleIdentity || !buttonRef.current) {
        return;
      }

      googleIdentity.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: ({ credential }) => onCredential(credential),
      });
      buttonRef.current.replaceChildren();
      googleIdentity.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: Math.floor(
          buttonRef.current.getBoundingClientRect().width || 400,
        ),
      });
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${GOOGLE_SCRIPT_URL}"]`,
    );

    if (existingScript) {
      existingScript.addEventListener('load', renderButton);
      renderButton();
      return () => existingScript.removeEventListener('load', renderButton);
    }

    const script = document.createElement('script');
    script.src = GOOGLE_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', renderButton);
    document.head.append(script);

    return () => script.removeEventListener('load', renderButton);
  }, [onCredential]);

  return { buttonRef, isConfigured: Boolean(GOOGLE_CLIENT_ID) };
}
