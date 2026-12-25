'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import SpuraLogo from '@/components/SpuraLogo';
import {
  EMAIL_RE,
  SixDigitOtpField,
  useCooldownTimer,
} from '@/components/AuthPrimitives';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get('email') ?? '';
  const initialToken = searchParams.get('token') ?? '';

  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState(/^\d{6}$/.test(initialToken) ? initialToken : '');
  const [status, setStatus] = useState<'idle' | 'verifying' | 'verified' | 'error'>(
    initialEmail && initialToken ? 'verifying' : 'idle',
  );
  const [message, setMessage] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const { secondsLeft, startCooldown } = useCooldownTimer(0);

  useEffect(() => {
    if (!initialEmail || !initialToken) return;
    let cancelled = false;
    api
      .confirmVerifyEmail({ email: initialEmail, token: initialToken })
      .then((res) => {
        if (cancelled) return;
        setStatus('verified');
        setMessage(res.message || 'Email verified successfully.');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatus('error');
        setMessage(
          err instanceof Error
            ? err.message
            : 'This link has expired. Request a 6-digit verification code below.',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [initialEmail, initialToken]);

  const handleSendCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    setInfoMsg('');
    if (!EMAIL_RE.test(cleanEmail)) {
      setStatus('error');
      setMessage('Please enter your email address first.');
      return;
    }

    setSendingCode(true);
    try {
      const res = await api.requestVerifyEmail(cleanEmail);
      if (res.alreadyVerified) {
        setStatus('verified');
        setMessage(res.message || 'Your email address is already verified.');
        return;
      }
      setStatus('idle');
      setMessage('');
      setInfoMsg(res.message || `We sent a 6-digit verification code to ${cleanEmail}.`);
      startCooldown(res.cooldownSeconds ?? 30);
    } catch (err: unknown) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setSendingCode(false);
    }
  };

  const handleConfirmCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setStatus('error');
      setMessage('Please enter a valid email address.');
      return;
    }
    if (!/^\d{6}$/.test(otpCode)) {
      setStatus('error');
      setMessage('Please enter the 6-digit verification code from your email.');
      return;
    }

    setStatus('verifying');
    setMessage('');
    try {
      const res = await api.confirmVerifyEmail({ email: cleanEmail, token: otpCode });
      setStatus('verified');
      setMessage(res.message || 'Email verified successfully.');
    } catch (err: unknown) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-xl shadow-stone-900/[0.04] dark:shadow-black/40 p-6 sm:p-8">
      <Link href="/" className="inline-block mb-5" aria-label="SPURA home">
        <SpuraLogo size="md" />
      </Link>
      <h1 className="text-2xl font-bold tracking-tight text-stone-950 dark:text-white">
        Verify your email
      </h1>
      <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
        Enter the 6-digit verification code sent to your inbox, or request a fresh code anytime.
      </p>

      {status === 'verifying' && (
        <div className="mt-6 rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-white/[0.03] p-4 text-sm text-stone-600 dark:text-stone-300">
          Verifying your email address…
        </div>
      )}

      {status === 'verified' && (
        <div className="mt-6 space-y-4">
          <div
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200 font-medium"
            role="status"
          >
            ✓ {message}
          </div>
          <div className="flex gap-3">
            <Link
              href="/my"
              className="flex-1 inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-sm font-bold text-stone-950 transition-colors"
            >
              Go to Dashboard →
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-300 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/5 px-5 text-sm font-semibold text-stone-700 dark:text-stone-200 transition-colors"
            >
              Sign in
            </Link>
          </div>
        </div>
      )}

      {(status === 'idle' || status === 'error') && (
        <form onSubmit={handleConfirmCode} method="POST" className="mt-5 space-y-4">
          {status === 'error' && message && (
            <div
              className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 p-3 text-xs sm:text-sm text-red-700 dark:text-red-300"
              role="alert"
            >
              {message}
            </div>
          )}

          {infoMsg && (
            <div
              className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs sm:text-sm text-emerald-800 dark:text-emerald-200 font-medium"
              role="status"
            >
              ✓ {infoMsg}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="ve-email"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <button
                type="button"
                disabled={sendingCode || secondsLeft > 0}
                onClick={() => void handleSendCode()}
                className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-500 disabled:text-stone-400 dark:disabled:text-slate-600 transition-colors"
              >
                {sendingCode
                  ? 'Sending…'
                  : secondsLeft > 0
                    ? `Resend in ${secondsLeft}s`
                    : 'Send / Resend 6-digit code'}
              </button>
            </div>
            <input
              id="ve-email"
              name="email"
              type="email"
              required
              spellCheck={false}
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
            />
          </div>

          <SixDigitOtpField
            id="verify-email-otp"
            value={otpCode}
            onChange={setOtpCode}
            hint="Enter the 6-digit code from your verification email."
          />

          <button
            type="submit"
            disabled={otpCode.length !== 6}
            className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold transition-colors disabled:opacity-50"
          >
            Verify Email Address
          </button>
        </form>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
      <Suspense fallback={<p className="text-sm text-stone-500">Loading verification…</p>}>
        <VerifyEmailContent />
      </Suspense>
    </main>
  );
}
