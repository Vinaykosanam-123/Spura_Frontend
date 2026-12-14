'use client';
import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import SpuraLogo from '@/components/SpuraLogo';

function errMsg(e: unknown): string {
  const err = e as ApiError;
  if (err?.status === 401) return 'Invalid email or password.';
  if (err?.status === 400) return `Validation failed: ${err.message}`;
  return e instanceof Error ? e.message : 'Login failed';
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function LoginForm() {
  const r = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [verifiedMsg, setVerifiedMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [resetNewPw, setResetNewPw] = useState('');
  const [resetMsg, setResetMsg] = useState('');
  const [resetErr, setResetErr] = useState('');
  const rawNext = searchParams.get('next');
  const nextQuerySuffix =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')
      ? `?next=${encodeURIComponent(rawNext)}`
      : '';
  const isAutoEnroll = nextQuerySuffix.includes('autoEnroll');

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setErr('');
    setVerifiedMsg('');
    const cleanEmail = targetEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Please enter a valid email address.');
      return;
    }
    if (targetPassword.length < 6) {
      setErr('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      await api.login(cleanEmail, targetPassword);
      // Validate session & user identity with /api/v1/auth/me after sign-in
      const verified = await api.me();
      if (!verified?.user?.id) {
        throw new Error('Session validation failed. Please ensure cookies are enabled.');
      }
      const roleLabel = verified.user.roles?.includes('admin')
        ? 'Admin'
        : verified.user.roles?.includes('mentor') || verified.user.roles?.includes('instructor')
          ? 'Instructor'
          : 'Student';
      setVerifiedMsg(`Verified as ${verified.user.fullName} (${roleLabel}) — redirecting...`);

      const nextParam =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('next')
          : null;
      const isSafeInternalPath = (p: string | null): p is string => {
        if (!p || !p.startsWith('/') || p.startsWith('//') || p.startsWith('/\\')) return false;
        try {
          return new URL(p, window.location.origin).origin === window.location.origin;
        } catch {
          return false;
        }
      };
      const destination = isSafeInternalPath(nextParam) ? nextParam : '/my';
      r.push(destination);
      r.refresh();
    } catch (e: unknown) {
      setErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg('');
    setResetErr('');
    const targetEmail = (resetEmail || email).trim().toLowerCase();
    if (!EMAIL_RE.test(targetEmail)) {
      setResetErr('Please enter a valid email address.');
      return;
    }
    try {
      const res = await api.requestPasswordReset(targetEmail);
      setResetMsg(res.message);
    } catch (e: unknown) {
      setResetErr(e instanceof Error ? e.message : 'Reset request failed.');
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetMsg('');
    setResetErr('');
    const targetEmail = (resetEmail || email).trim().toLowerCase();
    if (
      !EMAIL_RE.test(targetEmail) ||
      !resetToken.trim() ||
      resetNewPw.length < 8 ||
      !/[a-z]/.test(resetNewPw) ||
      !/[A-Z]/.test(resetNewPw) ||
      !/[0-9]/.test(resetNewPw)
    ) {
      setResetErr(
        'Enter your email, reset token, and a password (8+ chars with uppercase, lowercase, and number).'
      );
      return;
    }
    try {
      const res = await api.confirmPasswordReset({
        email: targetEmail,
        token: resetToken.trim(),
        password: resetNewPw,
      });
      setResetMsg(res.message);
      setResetToken('');
      setResetNewPw('');
    } catch (e: unknown) {
      setResetErr(e instanceof Error ? e.message : 'Password reset failed.');
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-12 sm:py-16">
      <div className="w-full max-w-md card-calm rounded-2xl p-6 sm:p-8 dark:border-white/10">
        <div className="mb-4 flex items-center justify-between">
          <Link href="/" aria-label="SPURA home">
            <SpuraLogo size="lg" />
          </Link>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/25">
            SPURA Portal
          </span>
        </div>
        <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-100">Log in to SPURA</h1>
        {isAutoEnroll && (
          <p
            className="mt-3 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-300 font-medium"
            role="status"
          >
            Log in to continue straight to your Batch 2.0 UPI / Bank checkout.
          </p>
        )}
        <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
          No account yet?{' '}
          <Link
            href={`/register${nextQuerySuffix}`}
            className="text-amber-500 hover:text-amber-400 font-semibold underline underline-offset-4"
          >
            Create a free account
          </Link>
        </p>

        <form
          className="mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            await performLogin(email, password);
          }}
        >
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full px-4 py-2.5 border border-stone-300 dark:border-white/10 rounded-xl bg-white dark:bg-[#090C10] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                Password
              </label>
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                className="text-xs text-stone-500 hover:text-amber-400 transition-colors"
              >
                {showPw ? 'Hide' : 'Show'}
              </button>
            </div>
            <input
              id="password"
              type={showPw ? 'text' : 'password'}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 w-full px-4 py-2.5 border border-stone-300 dark:border-white/10 rounded-xl bg-white dark:bg-[#090C10] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full h-11 rounded-xl bg-amber-500 text-stone-950 font-bold hover:bg-amber-400 transition-colors disabled:opacity-50"
          >
            {busy ? 'Signing in & verifying session…' : 'Log in'}
          </button>
        </form>

        {verifiedMsg && (
          <p
            className="mt-4 p-3 text-sm rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 font-medium"
            role="status"
          >
            ✓ {verifiedMsg}
          </p>
        )}

        {err && (
          <p
            className="mt-4 p-3 text-sm rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
            role="alert"
          >
            {err}
          </p>
        )}

        <div className="mt-6 pt-5 border-t border-stone-200 dark:border-white/10">
          <button
            type="button"
            onClick={() => setShowReset((v) => !v)}
            className="text-xs font-medium text-stone-500 dark:text-slate-400 hover:text-amber-500 dark:hover:text-amber-400"
          >
            {showReset ? 'Hide password recovery' : 'Forgot your password?'}
          </button>

          {showReset && (
            <div className="mt-4 space-y-5">
              <form onSubmit={handleRequestReset} className="space-y-3">
                <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
                  Step 1: Request a password reset token
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder={email || 'you@example.com'}
                    className="flex-1 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                  />
                  <button
                    type="submit"
                    className="h-9 rounded-xl bg-stone-900 dark:bg-stone-100 px-3 text-xs font-medium text-white dark:text-stone-900"
                  >
                    Send token
                  </button>
                </div>
              </form>

              <form onSubmit={handleConfirmReset} className="space-y-3">
                <p className="text-xs font-medium text-stone-600 dark:text-stone-400">
                  Step 2: Enter reset token and new password
                </p>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Reset token"
                  className="w-full rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={resetNewPw}
                  onChange={(e) => setResetNewPw(e.target.value)}
                  placeholder="New password (min 8 chars)"
                  className="w-full rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] px-3 py-2 text-xs text-stone-900 dark:text-stone-100"
                />
                <button
                  type="submit"
                  className="w-full h-9 rounded-xl bg-amber-500 text-stone-950 text-xs font-semibold hover:bg-amber-400"
                >
                  Confirm password reset
                </button>
              </form>

              {resetMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{resetMsg}</p>}
              {resetErr && <p className="text-xs text-red-600 dark:text-red-400">{resetErr}</p>}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="flex-1 flex items-center justify-center px-4 py-12" />}>
      <LoginForm />
    </Suspense>
  );
}
