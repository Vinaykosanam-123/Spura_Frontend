'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { loadGoogleIdentityScript, resolveGoogleClientId } from './GoogleSignInButton';

/**
 * Automatically surfaces Google One Tap in the top-right corner when an
 * unauthenticated visitor lands on SPURA, allowing 1-click sign-in without
 * typing email or password manually.
 */
export function GoogleOneTap({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const promptedRef = useRef(false);

  useEffect(() => {
    if (!enabled || promptedRef.current) return;
    // Skip One Tap on /login and /register since those pages render the full Google button
    if (pathname === '/login' || pathname === '/register') return;

    let cancelled = false;

    async function runOneTap() {
      const clientId = await resolveGoogleClientId();
      if (cancelled || !clientId) return;

      try {
        await loadGoogleIdentityScript();
      } catch {
        return;
      }
      if (cancelled || !window.google?.accounts?.id) return;

      promptedRef.current = true;
      window.google.accounts.id.initialize({
        client_id: clientId,
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
        callback: async (response) => {
          if (!response.credential) return;
          try {
            await api.loginWithGoogle(response.credential);
            router.refresh();
          } catch {
            // Silent ignore; user can use /login if needed
          }
        },
      });
      window.google.accounts.id.prompt();
    }

    void runOneTap();
    return () => {
      cancelled = true;
      if (window.google?.accounts?.id) {
        try {
          window.google.accounts.id.cancel();
        } catch {
          // Ignore
        }
      }
    };
  }, [enabled, pathname, router]);

  return null;
}
