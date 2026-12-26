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
  isStrongPassword,
  PasswordRulesHint,
  PasswordVisibilityToggle,
  SixDigitOtpField,
  useCooldownTimer,
} from '@/components/AuthPrimitives';

function formatRegisterError(e: unknown): string {
  const err = e as ApiError;
  if (err?.status === 409) {
    return 'An account already exists with this email. Log in or use a 6-digit Email OTP.';
  }
  if (err?.status === 400) {
    return err.message || 'Please check your details and try again.';
  }
  return e instanceof Error ? e.message : 'Could not create account right now.';
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<'otp' | 'password'>('otp');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // OTP signup step
  const [otpStep, setOtpStep] = useState<'details' | 'code'>('details');
  const [otpCode, setOtpCode] = useState('');
  const [otpInfoMsg, setOtpInfoMsg] = useState('');
  const { secondsLeft, startCooldown } = useCooldownTimer(0);

  const [err, setErr] = useState('');
  const [verifiedMsg, setVerifiedMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const rawNext = searchParams.get('next');
  const nextQuerySuffix =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') && !rawNext.startsWith('/\\')
      ? `?next=${encodeURIComponent(rawNext)}`
      : '';
  const isAutoEnroll = nextQuerySuffix.includes('autoEnroll');

  const completeSignupRedirect = async () => {
    const verified = await api.me();
    if (!verified?.user?.id) {
      throw new Error('Account created, but session validation failed. Please sign in.');
    }
    emitAuthChanged(verified.user);
    setVerifiedMsg(`Welcome ${verified.user.fullName}! Your account is ready — redirecting…`);
    router.push(getSafeNextDestination('/my'));
    router.refresh();
  };

  const handleRequestOtpSignup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr('');
    setOtpInfoMsg('');
    setVerifiedMsg('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErr('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Please enter a valid email address (for example, you@example.com).');
      return;
    }

    setBusy(true);
    try {
      const res = await api.requestAccessOtp(cleanEmail, 'register');
      setEmail(cleanEmail);
      setOtpStep('code');
      setOtpCode('');
      setOtpInfoMsg(res.message || `We sent a 6-digit verification code to ${cleanEmail}.`);
      startCooldown(res.cooldownSeconds ?? 30);
    } catch (e: unknown) {
      setErr(formatRegisterError(e));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtpSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setVerifiedMsg('');

    if (!/^\d{6}$/.test(otpCode)) {
      setErr('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setBusy(true);
    try {
      await api.verifyAccessOtp({
        email: email.trim().toLowerCase(),
        code: otpCode,
        fullName: fullName.trim(),
      });
      await completeSignupRedirect();
    } catch (e: unknown) {
      setErr(formatRegisterError(e));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setVerifiedMsg('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setErr('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setErr('Please enter a valid email address.');
      return;
    }
    if (!isStrongPassword(password)) {
      setErr(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      );
      return;
    }

    setBusy(true);
    try {
      await api.register(cleanName, cleanEmail, password);
      await completeSignupRedirect();
    } catch (e: unknown) {
      setErr(formatRegisterError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-md rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-xl shadow-stone-900/[0.04] dark:shadow-black/40 p-6 sm:p-8">
        <div className="mb-5 flex items-center justify-between">
          <Link href="/" aria-label="SPURA home">
            <SpuraLogo size="lg" />
          </Link>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
            Join Batch 2.0
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-stone-950 dark:text-white">
          Create your SPURA account
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link
            href={`/login${nextQuerySuffix}`}
            className="text-amber-600 dark:text-amber-400 hover:text-amber-500 font-semibold underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>

        {isAutoEnroll && (
          <div
            className="mt-4 p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-xs text-emerald-900 dark:text-emerald-200 font-medium leading-relaxed"
            role="status"
          >
            Step 1 of 2 · Verify your email in seconds to continue straight to secure Razorpay
            checkout (₹2,399/- or ₹750/-).
          </div>
        )}

        {/* 1-Click Sign up with Google (auto-shown when GOOGLE_CLIENT_ID is configured) */}
        <GoogleSignInButton
          mode="signup"
          onSuccess={completeSignupRedirect}
          onError={(msg) => setErr(msg)}
        />

        {/* Segmented signup mode: Instant OTP vs Password */}
        <div
          role="tablist"
          aria-label="Account setup method"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-stone-100 dark:bg-[#070A0E] p-1 border border-stone-200/80 dark:border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'otp'}
            onClick={() => {
              setMode('otp');
              setErr('');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
              mode === 'otp'
                ? 'bg-white dark:bg-[#161C26] text-stone-950 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-200'
            }`}
          >
            6-Digit Email OTP
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'password'}
            onClick={() => {
              setMode('password');
              setErr('');
            }}
            className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all ${
              mode === 'password'
                ? 'bg-white dark:bg-[#161C26] text-stone-950 dark:text-white shadow-sm'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-slate-200'
            }`}
          >
            Set a Password
          </button>
        </div>

        {mode === 'otp' ? (
          otpStep === 'details' ? (
            <form className="mt-5 space-y-4" method="POST" onSubmit={handleRequestOtpSignup}>
              <p className="text-xs text-stone-500 dark:text-slate-400 leading-relaxed">
                Start immediately with a 6-digit verification code. You can bind an optional
                password anytime from Account Settings.
              </p>
              <div>
                <label
                  htmlFor="otp-signup-name"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Full name
                </label>
                <input
                  id="otp-signup-name"
                  name="full-name"
                  type="text"
                  required
                  minLength={2}
                  autoComplete="name"
                  enterKeyHint="next"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Your full name"
                  className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
                />
              </div>
              <div>
                <label
                  htmlFor="otp-signup-email"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Email address
                </label>
                <input
                  id="otp-signup-email"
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
                className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold shadow-md shadow-amber-500/15 transition-colors disabled:opacity-50"
              >
                {busy ? 'Sending 6-digit code…' : 'Send 6-Digit Verification Code →'}
              </button>
            </form>
          ) : (
            <form className="mt-5 space-y-4" method="POST" onSubmit={handleVerifyOtpSignup}>
              <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] text-stone-500 dark:text-slate-400">
                    {fullName} · Code sent to
                  </p>
                  <p className="text-xs font-semibold text-stone-900 dark:text-white truncate">
                    {email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep('details');
                    setOtpCode('');
                    setErr('');
                    setOtpInfoMsg('');
                  }}
                  className="shrink-0 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  Edit
                </button>
              </div>

              {otpInfoMsg && (
                <p
                  className="text-xs text-emerald-700 dark:text-emerald-400 font-medium"
                  role="status"
                >
                  ✓ {otpInfoMsg}
                </p>
              )}

              <SixDigitOtpField
                id="register-otp-code"
                value={otpCode}
                onChange={setOtpCode}
                hint="Enter the 6-digit code sent to your email to verify & activate your account."
                disabled={busy}
                autoFocus
              />

              <button
                type="submit"
                disabled={busy || otpCode.length !== 6}
                className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold shadow-md shadow-amber-500/15 transition-colors disabled:opacity-50"
              >
                {busy ? 'Creating your account…' : 'Verify & Continue →'}
              </button>

              <div className="flex items-center justify-between text-xs pt-1">
                <span className="text-stone-500 dark:text-slate-400">Didn&apos;t get the code?</span>
                <button
                  type="button"
                  disabled={busy || secondsLeft > 0}
                  onClick={() => void handleRequestOtpSignup()}
                  className="font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-500 disabled:text-stone-400 dark:disabled:text-slate-600 transition-colors"
                >
                  {secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend 6-digit code'}
                </button>
              </div>
            </form>
          )
        ) : (
          <form className="mt-5 space-y-4" method="POST" onSubmit={handlePasswordRegister}>
            <div>
              <label
                htmlFor="full-name"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Full name
              </label>
              <input
                id="full-name"
                name="full-name"
                type="text"
                required
                minLength={2}
                autoComplete="name"
                enterKeyHint="next"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
              />
            </div>

            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
              >
                Email address
              </label>
              <input
                id="signup-email"
                name="email"
                type="email"
                required
                spellCheck={false}
                autoComplete="username"
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="new-password"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Create password
                </label>
                <PasswordVisibilityToggle visible={showPw} onToggle={() => setShowPw((v) => !v)} />
              </div>
              <PasswordRulesHint id="signup-password-rules" password={password} />
              <input
                id="new-password"
                name="new-password"
                type={showPw ? 'text' : 'password'}
                required
                minLength={8}
                pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}"
                autoComplete="new-password"
                aria-describedby="signup-password-rules"
                enterKeyHint="done"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a strong password"
                className="w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#070A0E] text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-sm font-bold shadow-md shadow-amber-500/15 transition-colors disabled:opacity-50"
            >
              {busy ? 'Creating your account…' : 'Create Account'}
            </button>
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
            className="mt-4 p-3.5 text-xs sm:text-sm rounded-xl bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300"
            role="alert"
          >
            {err}
          </div>
        )}
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<main className="flex-1 flex items-center justify-center px-4 py-12" />}>
      <RegisterForm />
    </Suspense>
  );
}
