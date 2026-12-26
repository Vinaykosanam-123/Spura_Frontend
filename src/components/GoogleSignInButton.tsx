'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
            use_fedcm_for_prompt?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
              logo_alignment?: 'left' | 'center';
            },
          ) => void;
          prompt: () => void;
          cancel: () => void;
        };
      };
    };
  }
}

let cachedClientId: string | null | undefined = undefined;
let clientIdPromise: Promise<string | null> | null = null;

export async function resolveGoogleClientId(): Promise<string | null> {
  const envId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();
  if (envId) return envId;
  if (cachedClientId !== undefined) return cachedClientId;
  if (!clientIdPromise) {
    clientIdPromise = api
      .authProviders()
      .then((res) => {
        cachedClientId = res.googleEnabled && res.googleClientId ? res.googleClientId : null;
        return cachedClientId;
      })
      .catch(() => {
        cachedClientId = null;
        return null;
      });
  }
  return clientIdPromise;
}

let gsiLoadPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google Sign-In'));
    document.head.appendChild(script);
  });
  return gsiLoadPromise;
}

export function GoogleSignInButton({
  mode = 'signin',
  onSuccess,
  onError,
}: {
  mode?: 'signin' | 'signup';
  onSuccess: () => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    let cancelled = false;

    async function init() {
      const clientId = await resolveGoogleClientId();
      if (cancelled || !clientId) return;

      try {
        await loadGoogleIdentityScript();
      } catch {
        return;
      }
      if (cancelled || !window.google?.accounts?.id || !buttonContainerRef.current) return;

      const isDark = document.documentElement.classList.contains('dark');
      window.google.accounts.id.initialize({
        client_id: clientId,
        context: mode,
        use_fedcm_for_prompt: true,
        callback: async (response) => {
          if (!response.credential) {
            onErrorRef.current('Google sign-in was cancelled.');
            return;
          }
          setBusy(true);
          try {
            await api.loginWithGoogle(response.credential);
            await onSuccessRef.current();
          } catch (err: unknown) {
            onErrorRef.current(
              err instanceof Error ? err.message : 'Unable to complete Google sign-in.',
            );
          } finally {
            setBusy(false);
          }
        },
      });

      buttonContainerRef.current.innerHTML = '';
      const containerWidth = Math.min(380, Math.max(260, buttonContainerRef.current.clientWidth || 360));
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        type: 'standard',
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'continue_with',
        shape: 'rectangular',
        width: containerWidth,
        logo_alignment: 'center',
      });
      setReady(true);
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [mode]);

  return (
    <div className={ready ? 'mt-5' : 'hidden'}>
      <div
        className={`relative flex justify-center transition-opacity ${busy ? 'opacity-60 pointer-events-none' : ''}`}
      >
        <div ref={buttonContainerRef} className="w-full flex justify-center min-h-[44px]" />
      </div>
      {busy && (
        <p className="mt-2 text-center text-xs font-medium text-amber-600 dark:text-amber-400">
          Signing you in with Google…
        </p>
      )}
      <div className="mt-4 flex items-center gap-3 text-[11px] font-medium text-stone-400 dark:text-slate-500">
        <span className="h-px flex-1 bg-stone-200 dark:bg-white/10" />
        <span>or continue with email</span>
        <span className="h-px flex-1 bg-stone-200 dark:bg-white/10" />
      </div>
    </div>
  );
}
