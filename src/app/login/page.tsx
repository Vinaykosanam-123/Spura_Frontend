'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, emitAuthChanged, type ApiError } from '@/lib/api';
import SpuraLogo from '@/components/SpuraLogo';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import {
  EMAIL_RE,
  getSafeNextDestination,
  PasswordVisibilityToggle,
  SixDigitOtpField,
  useCooldownTimer,
} from '@/components/AuthPrimitives';

function formatLoginError(e: unknown): string {
  const err = e as ApiError;
  if (err?.status === 401) {
    return err.message || 'Incorrect email or password.';
  }
  if (err?.status === 429) {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  return e instanceof Error ? e.message : 'Unable to sign in right now.';
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'otp' ? 'otp' : 'password';
  const initialEmail = searchParams.get('email') ?? '';

  const [mode, setMode] = useState<'password' | 'otp'>(initialMode);
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // OTP state
  const [otpStep, setOtpStep] = useState<'email' | 'code'>('email');
  const [otpCode, setOtpCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [isExistingUser, setIsExistingUser] = useState(true);
  const [otpInfoMsg, setOtpInfoMsg] = useState('');
  const { secondsLeft, startCooldown } = useCooldownTimer(0);

  const [err, setErr] = useState('');
  const [suggestOtp, setSuggestOtp] = useState(false);
  const [verifiedMsg, setVerifiedMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const rawNext = searchParams.get('next');
  const nextQuerySuffix =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')
      ? `?next=${encodeURIComponent(rawNext)}`
      : '';
  const isAutoEnroll = nextQuerySuffix.includes('autoEnroll');

  const completeSignInRedirect = async () => {
    const verified = await api.me();
    if (!verified?.user?.id) {
      throw new Error('Session validation failed. Please ensure browser cookies are enabled.');
    }
    emitAuthChanged(verified.user);
    const roleLabel = verified.user.roles?.includes('admin')
      ? 'Admin'
      : verified.user.roles?.includes('mentor') || verified.user.roles?.includes('instructor')
        ? 'Instructor'
        : 'Student';
    setVerifiedMsg(`Signed in as ${verified.user.fullName} (${roleLabel}) — redirecting…`);
    router.push(getSafeNextDestination('/my'));
    router.refresh();
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setSuggestOtp(false);
    setVerifiedMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Please enter a valid email address (for example, you@example.com).');
      return;
    }
    if (!password) {
      setErr('Please enter your password.');
      return;
    }

    setBusy(true);
    try {
      await api.login(cleanEmail, password);
      await completeSignInRedirect();
    } catch (e: unknown) {
      setErr(formatLoginError(e));
      if ((e as ApiError)?.status === 401) {
        setSuggestOtp(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr('');
    setOtpInfoMsg('');
    setVerifiedMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Please enter a valid email address to receive your 6-digit code.');
      return;
    }

    setBusy(true);
    try {
      const res = await api.requestAccessOtp(cleanEmail, 'login');
      setEmail(cleanEmail);
      setIsExistingUser(res.isExistingUser ?? true);
      setOtpStep('code');
      setOtpCode('');
      setOtpInfoMsg(res.message || `We sent a 6-digit code to ${cleanEmail}.`);
      startCooldown(res.cooldownSeconds ?? 30);
    } catch (e: unknown) {
      setErr(formatLoginError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setVerifiedMsg('');

    const cleanEmail = email.trim().toLowerCase();
    if (!/^\d{6}$/.test(otpCode)) {
      setErr('Please enter all 6 digits of the verification code from your email.');
      return;
    }
    if (!isExistingUser && fullName.trim().length > 0 && fullName.trim().length < 2) {
      setErr('Please enter at least 2 characters for your full name.');
      return;
    }

    setBusy(true);
    try {
      await api.verifyAccessOtp({
        email: cleanEmail,
        code: otpCode,
        ...(fullName.trim().length >= 2 ? { fullName: fullName.trim() } : {}),
      });
      await completeSignInRedirect();
    } catch (e: unknown) {
      setErr(formatLoginError(e));
    } finally {
      setBusy(false);
    }
  };

  const switchToOtp = () => {
    setMode('otp');
    setErr('');
    setSuggestOtp(false);
  };

  const resetLinkHref = `/auth/reset-password${
    EMAIL_RE.test(email.trim()) ? `?email=${encodeURIComponent(email.trim().toLowerCase())}` : ''
  }`;

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-xl shadow-stone-900/[0.04] dark:shadow-black/40 p-6 sm:p-8">
        <div className="mb-5 flex items-center justify-between">
          <Link href="/" aria-label="SPURA home">
            <SpuraLogo size="lg" />
          </Link>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Secure Access
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-stone-950 dark:text-white">
          Welcome back
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
          New to SPURA?{' '}
          <Link
            href={`/register${nextQuerySuffix}`}
            className="text-amber-600 dark:text-amber-400 hover:text-amber-500 font-semibold underline underline-offset-4"
          >
            Create an account
          </Link>
        </p>

        {isAutoEnroll && (
          <div
            className="mt-4 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-900 dark:text-emerald-200 font-medium leading-relaxed"
            role="status"
          >
            Sign in with your password or an instant 6-digit Email OTP to continue straight to
            Razorpay checkout (₹2,399/- or ₹750/-).
          </div>
        )}

        {/* 1-Click Continue with Google (auto-shown when GOOGLE_CLIENT_ID is configured) */}
        <GoogleSignInButton
          mode="signin"
          onSuccess={completeSignInRedirect}
          onError={(msg) => setErr(msg)}
        />

        {/* Clean segmented auth method switcher */}
        <div
          role="tablist"
          aria-label="Sign-in method"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 dark:bg-[#070A0E] p-1 border border-stone-200/80 dark:border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'password'}
            onClick={() => {
              setMode('password');
              setErr('');
              setSuggestOtp(false);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
              mode === 'password'
                ? 'bg-white dark:bg-[#161C26] text-stone-950 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-200'
            }`}
          >
            Password
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'otp'}
            onClick={switchToOtp}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
              mode === 'otp'
                ? 'bg-white dark:bg-[#161C26] text-stone-950 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-200'
            }`}
          >
            <span>6-Digit Email OTP</span>
          </button>
        </div>

        {mode === 'password' ? (
          <form className="mt-5 space-y-4" method="POST" onSubmit={handlePasswordSubmit}>
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                required
                spellCheck={false}
                autoComplete="username"
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="current-password"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Password
                </label>
                <PasswordVisibilityToggle visible={showPw} onToggle={() => setShowPw((v) => !v)} />
              </div>
              <input
                id="current-password"
                name="password"
                type={showPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                enterKeyHint="done"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-colors"
              />
              <div className="mt-2 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={switchToOtp}
                  className="text-stone-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 font-medium transition-colors"
                >
                  Use 6-digit OTP instead
                </button>
                <Link
                  href={resetLinkHref}
                  className="text-amber-600 dark:text-amber-400 hover:text-amber-500 font-semibold transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold shadow-md shadow-amber-500/15 transition-colors disabled:opacity-50"
            >
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        ) : otpStep === 'email' ? (
          <form className="mt-5 space-y-4" method="POST" onSubmit={handleSendOtp}>
            <p className="text-xs text-stone-500 dark:text-slate-400 leading-relaxed">
              We&apos;ll send a one-time 6-digit access code to your email so you can sign in
              instantly — no password needed.
            </p>
            <div>
              <label
                htmlFor="otp-email"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <input
                id="otp-email"
                name="email"
                type="email"
                required
                spellCheck={false}
                autoComplete="email"
                enterKeyHint="send"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold shadow-md shadow-amber-500/15 transition-colors disabled:opacity-50"
            >
              {busy ? 'Sending 6-digit code…' : 'Send 6-Digit Access Code →'}
            </button>
          </form>
        ) : (
          <form className="mt-5 space-y-4" method="POST" onSubmit={handleVerifyOtp}>
            <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] text-stone-500 dark:text-slate-400">Code sent to</p>
                <p className="text-xs font-semibold text-stone-900 dark:text-white truncate">
                  {email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setOtpStep('email');
                  setOtpCode('');
                  setErr('');
                  setOtpInfoMsg('');
                }}
                className="shrink-0 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
              >
                Change
              </button>
            </div>

            {otpInfoMsg && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium" role="status">
                ✓ {otpInfoMsg}
              </p>
            )}

            {!isExistingUser && (
              <div>
                <label
                  htmlFor="otp-fullname"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Your full name
                </label>
                <input
                  id="otp-fullname"
                  name="full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your name for your SPURA profile"
                  className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
                />
              </div>
            )}

            <SixDigitOtpField
              id="login-otp-code"
              value={otpCode}
              onChange={setOtpCode}
              hint="Enter the 6-digit code from your email (valid for 10 minutes)."
              disabled={busy}
              autoFocus
            />

            <button
              type="submit"
              disabled={busy || otpCode.length !== 6}
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold shadow-md shadow-amber-500/15 transition-colors disabled:opacity-50"
            >
              {busy ? 'Verifying & signing in…' : 'Verify & Sign In →'}
            </button>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-stone-500 dark:text-slate-400">Didn&apos;t get the email?</span>
              <button
                type="button"
                disabled={busy || secondsLeft > 0}
                onClick={() => void handleSendOtp()}
                className="font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-500 disabled:text-stone-400 dark:disabled:text-slate-600 transition-colors"
              >
                {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend 6-digit code'}
              </button>
            </div>
          </form>
        )}

        {verifiedMsg && (
          <div
            className="mt-4 p-3 text-xs sm:text-sm rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 font-medium"
            role="status"
          >
            ✓ {verifiedMsg}
          </div>
        )}

        {err && (
          <div
            className="mt-4 p-3.5 text-xs sm:text-sm rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300 space-y-2"
            role="alert"
          >
            <p>{err}</p>
            {suggestOtp && mode === 'password' && (
              <button
                type="button"
                onClick={switchToOtp}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300 underline underline-offset-4 hover:text-amber-600"
              >
                Sign in instantly with a 6-digit Email OTP instead →
              </button>
            )}
          </div>
        )}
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
