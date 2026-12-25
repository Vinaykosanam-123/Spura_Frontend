'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import SpuraLogo from '@/components/SpuraLogo';
import {
  EMAIL_RE,
  isStrongPassword,
  PasswordRulesHint,
  PasswordVisibilityToggle,
  SixDigitOtpField,
  useCooldownTimer,
} from '@/components/AuthPrimitives';

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const urlEmail = searchParams.get('email') ?? '';
  const urlToken = searchParams.get('token') ?? '';
  const hasMagicLinkToken = urlToken.trim().length > 6;

  const [step, setStep] = useState<'request' | 'confirm' | 'done'>(
    hasMagicLinkToken ? 'confirm' : 'request',
  );
  const [email, setEmail] = useState(urlEmail);
  const [otpCode, setOtpCode] = useState(/^\d{6}$/.test(urlToken) ? urlToken : '');
  const [useLinkToken, setUseLinkToken] = useState(hasMagicLinkToken);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  const [busy, setBusy] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');
  const { secondsLeft, startCooldown } = useCooldownTimer(0);

  const handleRequestCode = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setError('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.requestPasswordReset(cleanEmail);
      setEmail(cleanEmail);
      setUseLinkToken(false);
      setOtpCode('');
      setStep('confirm');
      setInfoMessage(res.message || `We sent a 6-digit password reset code to ${cleanEmail}.`);
      startCooldown(res.cooldownSeconds ?? 30);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to send reset code right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    const effectiveToken = useLinkToken ? urlToken.trim() : otpCode.trim();
    if (!useLinkToken && !/^\d{6}$/.test(effectiveToken)) {
      setError('Please enter the 6-digit reset code sent to your email.');
      return;
    }
    if (!isStrongPassword(password)) {
      setError(
        'New password must be at least 8 characters and include uppercase, lowercase, and a number.',
      );
      return;
    }

    setBusy(true);
    try {
      const res = await api.confirmPasswordReset({
        email: cleanEmail,
        token: effectiveToken,
        password,
      });
      setInfoMessage(res.message || 'Your password has been updated.');
      setPassword('');
      setStep('done');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-xl shadow-stone-900/[0.04] dark:shadow-black/40 p-6 sm:p-8">
      <div className="mb-5 flex items-center justify-between">
        <Link href="/" aria-label="SPURA home">
          <SpuraLogo size="md" />
        </Link>
        <Link
          href="/login"
          className="text-xs font-semibold text-stone-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400"
        >
          ← Back to sign in
        </Link>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-stone-950 dark:text-white">
        Reset your password
      </h1>

      {step === 'done' ? (
        <div className="mt-5 space-y-4">
          <div
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-900 dark:text-emerald-200 font-medium"
            role="status"
          >
            ✓ {infoMessage}
          </div>
          <Link
            href={`/login?email=${encodeURIComponent(email.trim().toLowerCase())}`}
            className="w-full inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-sm font-bold text-stone-950 transition-colors"
          >
            Sign in with new password →
          </Link>
        </div>
      ) : step === 'request' ? (
        <>
          <p className="mt-1.5 text-sm text-stone-500 dark:text-slate-400">
            Enter your account email and we&apos;ll send a 6-digit verification code to reset your
            password.
          </p>
          <form onSubmit={handleRequestCode} method="POST" className="mt-5 space-y-4">
            {error && (
              <div
                className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 p-3 text-xs sm:text-sm text-red-700 dark:text-red-300"
                role="alert"
              >
                {error}
              </div>
            )}
            <div>
              <label
                htmlFor="rp-email"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <input
                id="rp-email"
                name="email"
                type="email"
                required
                spellCheck={false}
                autoComplete="email"
                enterKeyHint="send"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold transition-colors disabled:opacity-50"
            >
              {busy ? 'Sending 6-digit code…' : 'Send 6-Digit Reset Code →'}
            </button>

            <p className="text-center text-xs text-stone-500 dark:text-slate-400 pt-1">
              Want to skip passwords right now?{' '}
              <Link
                href={`/login?mode=otp${
                  EMAIL_RE.test(email.trim())
                    ? `&email=${encodeURIComponent(email.trim().toLowerCase())}`
                    : ''
                }`}
                className="font-semibold text-amber-600 dark:text-amber-400 hover:underline"
              >
                Sign in with Email OTP
              </Link>
            </p>
          </form>
        </>
      ) : (
        <form onSubmit={handleConfirmReset} method="POST" className="mt-5 space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="text-[11px] text-stone-500 dark:text-slate-400">
                {useLinkToken ? 'Verified email link for' : '6-digit code sent to'}
              </p>
              <p className="text-xs font-semibold text-stone-900 dark:text-white truncate">
                {email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('request');
                setUseLinkToken(false);
                setError('');
              }}
              className="shrink-0 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
            >
              Change
            </button>
          </div>

          {infoMessage && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium" role="status">
              ✓ {infoMessage}
            </p>
          )}

          {error && (
            <div
              className="rounded-xl border border-red-200 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 p-3 text-xs sm:text-sm text-red-700 dark:text-red-300 space-y-1.5"
              role="alert"
            >
              <p>{error}</p>
              {useLinkToken && (
                <button
                  type="button"
                  onClick={() => void handleRequestCode()}
                  className="text-xs font-bold text-amber-700 dark:text-amber-300 underline"
                >
                  Send a fresh 6-digit code instead →
                </button>
              )}
            </div>
          )}

          {!useLinkToken && (
            <SixDigitOtpField
              id="reset-otp-code"
              value={otpCode}
              onChange={setOtpCode}
              hint="Enter the 6-digit reset code from your email (valid for 15 minutes)."
              disabled={busy}
              autoFocus
            />
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="rp-new-password"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                New password
              </label>
              <PasswordVisibilityToggle visible={showPw} onToggle={() => setShowPw((v) => !v)} />
            </div>
            <PasswordRulesHint id="rp-password-rules" password={password} />
            <input
              id="rp-new-password"
              name="new-password"
              type={showPw ? 'text' : 'password'}
              required
              minLength={8}
              pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}"
              autoComplete="new-password"
              aria-describedby="rp-password-rules"
              enterKeyHint="done"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Choose a strong new password"
              className="w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
            />
          </div>

          <button
            type="submit"
            disabled={busy || (!useLinkToken && otpCode.length !== 6)}
            className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold transition-colors disabled:opacity-50"
          >
            {busy ? 'Updating password…' : 'Save New Password'}
          </button>

          {!useLinkToken && (
            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-stone-500 dark:text-slate-400">Didn&apos;t receive it?</span>
              <button
                type="button"
                disabled={busy || secondsLeft > 0}
                onClick={() => void handleRequestCode()}
                className="font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-500 disabled:text-stone-400 dark:disabled:text-slate-600 transition-colors"
              >
                {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend 6-digit code'}
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
      <Suspense fallback={<p className="text-sm text-stone-500">Loading password reset…</p>}>
        <ResetPasswordContent />
      </Suspense>
    </main>
  );
}
