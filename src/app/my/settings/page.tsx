'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, emitAuthChanged, type ApiError } from '@/lib/api';
import type { User } from '@/lib/types';
import { formatDateTime } from '@/lib/format';
import {
  isStrongPassword,
  PasswordRulesHint,
  PasswordVisibilityToggle,
  SixDigitOtpField,
  useCooldownTimer,
} from '@/components/AuthPrimitives';

export default function AccountSettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [fullName, setFullName] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [phone, setPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Email verification (6-digit OTP)
  const [verifyCodeRequested, setVerifyCodeRequested] = useState(false);
  const [verifyOtp, setVerifyOtp] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');
  const [verifyErr, setVerifyErr] = useState('');
  const [sendingVerify, setSendingVerify] = useState(false);
  const [confirmingVerify, setConfirmingVerify] = useState(false);
  const verifyCooldown = useCooldownTimer(0);

  // Password management (supports direct bind for OTP accounts, current password, OR 6-digit email OTP)
  const [pwMethod, setPwMethod] = useState<'current' | 'otp'>('current');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [pwOtpCode, setPwOtpCode] = useState('');
  const [sendingPwOtp, setSendingPwOtp] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const pwCooldown = useCooldownTimer(0);

  const load = useCallback(async () => {
    try {
      const { user: fetched } = await api.profile();
      setUser(fetched);
      setFullName(fetched.fullName ?? '');
      setEmailInput(fetched.email ?? '');
      setPhone(fetched.phone ?? '');
      emitAuthChanged(fetched);
    } catch (e: unknown) {
      if ((e as ApiError)?.status === 401) {
        router.push('/login');
      }
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    api
      .profile()
      .then(({ user: fetched }) => {
        if (!active) return;
        setUser(fetched);
        setFullName(fetched.fullName ?? '');
        setPhone(fetched.phone ?? '');
      })
      .catch((e: unknown) => {
        if (active && (e as ApiError)?.status === 401) {
          router.push('/login');
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      const cleanEmail = emailInput.trim().toLowerCase();
      const { user: updated } = await api.updateProfile({
        fullName: fullName.trim(),
        ...(cleanEmail && cleanEmail !== user?.email ? { email: cleanEmail } : {}),
        phone: phone.trim() ? phone.trim() : null,
      });
      setUser((prev) => {
        const merged = prev ? { ...prev, ...updated } : updated;
        emitAuthChanged(merged);
        return merged;
      });
      setProfileMsg('Profile updated.');
    } catch (err: unknown) {
      setProfileErr(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestVerify = async () => {
    if (!user) return;
    setVerifyMsg('');
    setVerifyErr('');
    setSendingVerify(true);
    try {
      const res = await api.requestVerifyEmail(user.email);
      setVerifyCodeRequested(true);
      setVerifyMsg(res.message || `6-digit verification code sent to ${user.email}.`);
      verifyCooldown.startCooldown(res.cooldownSeconds ?? 30);
      if (res.alreadyVerified) {
        await load();
      }
    } catch (err: unknown) {
      setVerifyErr(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setSendingVerify(false);
    }
  };

  const handleConfirmVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !/^\d{6}$/.test(verifyOtp)) {
      setVerifyErr('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    setVerifyMsg('');
    setVerifyErr('');
    setConfirmingVerify(true);
    try {
      const res = await api.confirmVerifyEmail({
        email: user.email,
        token: verifyOtp,
      });
      setVerifyMsg(res.message || 'Email verified successfully.');
      setVerifyOtp('');
      await load();
    } catch (err: unknown) {
      setVerifyErr(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setConfirmingVerify(false);
    }
  };

  const handleSendPasswordOtp = async () => {
    if (!user) return;
    setPwMsg('');
    setPwErr('');
    setSendingPwOtp(true);
    try {
      const res = await api.requestPasswordReset(user.email);
      setPwMsg(res.message || `6-digit security code sent to ${user.email}.`);
      pwCooldown.startCooldown(res.cooldownSeconds ?? 30);
    } catch (err: unknown) {
      setPwErr(err instanceof Error ? err.message : 'Could not send 6-digit security code.');
    } finally {
      setSendingPwOtp(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPwMsg('');
    setPwErr('');

    if (!isStrongPassword(newPassword)) {
      setPwErr(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      );
      return;
    }

    const accountHasPassword = user.hasPassword !== false;
    setSavingPw(true);
    try {
      if (!accountHasPassword) {
        const res = await api.setPassword({ newPassword });
        setPwMsg(res.message || 'Password bound to your account.');
        setNewPassword('');
        await load();
      } else if (pwMethod === 'otp') {
        if (!/^\d{6}$/.test(pwOtpCode)) {
          setPwErr('Please enter the 6-digit security code sent to your email.');
          setSavingPw(false);
          return;
        }
        const res = await api.setPassword({ newPassword, otpCode: pwOtpCode });
        setPwMsg(
          `${res.message} (${res.revokedSessionsCount} other session${
            res.revokedSessionsCount === 1 ? '' : 's'
          } signed out).`,
        );
        setNewPassword('');
        setPwOtpCode('');
      } else {
        const res = await api.changePassword({ currentPassword, newPassword });
        setPwMsg(
          `${res.message} (${res.revokedSessionsCount} other session${
            res.revokedSessionsCount === 1 ? '' : 's'
          } signed out).`,
        );
        setCurrentPassword('');
        setNewPassword('');
      }
    } catch (err: unknown) {
      setPwErr(err instanceof Error ? err.message : 'Password update failed.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleLogoutAll = async () => {
    try {
      await api.logoutAll();
      router.push('/login');
      router.refresh();
    } catch {
      router.push('/login');
    }
  };

  if (!user) {
    return (
      <main className="mx-auto w-full max-w-2xl px-4 sm:px-6 py-10">
        <p className="text-sm text-stone-500">Loading settings…</p>
      </main>
    );
  }

  const accountHasPassword = user.hasPassword !== false;
  const inputCls =
    'mt-1.5 w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#06080B] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500';

  return (
    <main className="mx-auto w-full max-w-2xl px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Account settings
          </h1>
          <p className="mt-1 text-[15px] text-stone-600 dark:text-stone-400">
            {user.email} · Roles:{' '}
            {(user.roles ?? []).map((r) => (r === 'mentor' ? 'instructor' : r)).join(', ') ||
              'student'}
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-1">
          <Link
            href="/my/settings"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-stone-950"
          >
            Settings
          </Link>
          <Link
            href="/my/orders"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5"
          >
            Orders &amp; Billing
          </Link>
          <Link
            href="/my/feedback"
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5"
          >
            Feedback
          </Link>
        </div>
      </div>

      {/* Profile section */}
      <section className="card-calm rounded-2xl p-6" aria-label="Profile details">
        <h2 className="text-[17px] font-semibold text-stone-900 dark:text-stone-50">Profile</h2>
        <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="prof-name"
              className="block text-xs font-semibold text-stone-600 dark:text-stone-300"
            >
              Full name
            </label>
            <input
              id="prof-name"
              name="full-name"
              autoComplete="name"
              required
              minLength={2}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputCls}
            />
          </div>
          <div>
            <label
              htmlFor="prof-email"
              className="block text-xs font-semibold text-stone-600 dark:text-stone-300"
            >
              Email address
            </label>
            <input
              id="prof-email"
              name="email"
              type="email"
              spellCheck={false}
              autoComplete="email"
              required
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="noreply@spura.co.in"
              className={inputCls}
            />
          </div>
          <div>
            <label
              htmlFor="prof-phone"
              className="block text-xs font-semibold text-stone-600 dark:text-stone-300"
            >
              Phone (optional, 7–15 digits)
            </label>
            <input
              id="prof-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919876543210"
              className={inputCls}
            />
          </div>
          {profileErr && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {profileErr}
            </p>
          )}
          {profileMsg && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400" role="status">
              ✓ {profileMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex h-10 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-sm font-semibold text-stone-950 disabled:opacity-50 transition-colors"
          >
            {savingProfile ? 'Saving…' : 'Save profile'}
          </button>
        </form>
      </section>

      {/* Email Verification (6-digit OTP) */}
      <section className="card-calm rounded-2xl p-6" aria-label="Email verification">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[17px] font-semibold text-stone-900 dark:text-stone-50">
                Email verification
              </h2>
              {user.emailVerifiedAt ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  ✓ Verified
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Pending
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              {user.emailVerifiedAt
                ? `Verified on ${formatDateTime(user.emailVerifiedAt)}`
                : `Send a 6-digit verification code to ${user.email} to confirm your address.`}
            </p>
          </div>
          {!user.emailVerifiedAt && (
            <button
              type="button"
              disabled={sendingVerify || verifyCooldown.secondsLeft > 0}
              onClick={() => void handleRequestVerify()}
              className="px-4 py-2 rounded-xl border border-stone-300 dark:border-white/15 text-xs font-semibold text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-white/5 disabled:opacity-50 transition-colors"
            >
              {sendingVerify
                ? 'Sending…'
                : verifyCooldown.secondsLeft > 0
                  ? `Resend code in ${verifyCooldown.secondsLeft}s`
                  : 'Send 6-digit code'}
            </button>
          )}
        </div>

        {!user.emailVerifiedAt && verifyCodeRequested && (
          <form onSubmit={handleConfirmVerify} className="mt-5 space-y-3">
            <SixDigitOtpField
              id="settings-verify-otp"
              value={verifyOtp}
              onChange={setVerifyOtp}
              hint="Enter the 6-digit verification code sent to your email (or click the 1-click button inside the email)."
              disabled={confirmingVerify}
            />
            <button
              type="submit"
              disabled={confirmingVerify || verifyOtp.length !== 6}
              className="inline-flex h-10 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-sm font-semibold text-stone-950 disabled:opacity-50 transition-colors"
            >
              {confirmingVerify ? 'Verifying…' : 'Verify email'}
            </button>
          </form>
        )}
        {verifyErr && (
          <p className="mt-3 text-xs text-red-600 dark:text-red-400" role="alert">
            {verifyErr}
          </p>
        )}
        {verifyMsg && (
          <p className="mt-3 text-xs text-emerald-700 dark:text-emerald-400" role="status">
            ✓ {verifyMsg}
          </p>
        )}
      </section>

      {/* Password Setup / Binding & Change Password */}
      <section className="card-calm rounded-2xl p-6" aria-label="Password settings">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-stone-900 dark:text-stone-50">
              {accountHasPassword ? 'Password & recovery' : 'Bind a password to your account'}
            </h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
              {accountHasPassword
                ? 'Update your password using your current password or a 6-digit email OTP.'
                : 'You currently sign in with 6-digit Email OTPs. Bind a password below if you also want password sign-in.'}
            </p>
          </div>
        </div>

        {accountHasPassword && (
          <div className="mt-4 inline-grid grid-cols-2 gap-1 rounded-xl bg-stone-100 dark:bg-[#070A0E] p-1 border border-stone-200 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setPwMethod('current');
                setPwErr('');
                setPwMsg('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                pwMethod === 'current'
                  ? 'bg-white dark:bg-[#161C26] text-stone-950 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-slate-400'
              }`}
            >
              Current password
            </button>
            <button
              type="button"
              onClick={() => {
                setPwMethod('otp');
                setPwErr('');
                setPwMsg('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                pwMethod === 'otp'
                  ? 'bg-white dark:bg-[#161C26] text-stone-950 dark:text-white shadow-sm'
                  : 'text-stone-600 dark:text-slate-400'
              }`}
            >
              6-Digit Email OTP
            </button>
          </div>
        )}

        <form onSubmit={handleSavePassword} className="mt-4 space-y-4">
          {accountHasPassword && pwMethod === 'current' && (
            <div>
              <label
                htmlFor="cur-pw"
                className="block text-xs font-semibold text-stone-600 dark:text-stone-300"
              >
                Current password
              </label>
              <input
                id="cur-pw"
                name="current-password"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputCls}
              />
            </div>
          )}

          {accountHasPassword && pwMethod === 'otp' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10 px-3.5 py-2.5">
                <p className="text-xs text-stone-600 dark:text-slate-300">
                  Send a 6-digit code to <strong className="font-semibold">{user.email}</strong> to
                  replace your password without needing the old one.
                </p>
                <button
                  type="button"
                  disabled={sendingPwOtp || pwCooldown.secondsLeft > 0}
                  onClick={() => void handleSendPasswordOtp()}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold disabled:opacity-50 transition-colors"
                >
                  {sendingPwOtp
                    ? 'Sending…'
                    : pwCooldown.secondsLeft > 0
                      ? `Resend (${pwCooldown.secondsLeft}s)`
                      : 'Send 6-Digit Code'}
                </button>
              </div>

              <SixDigitOtpField
                id="settings-pw-otp"
                value={pwOtpCode}
                onChange={setPwOtpCode}
                hint="Enter the 6-digit security code sent to your email."
                disabled={savingPw}
              />
            </div>
          )}

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="new-pw"
                className="block text-xs font-semibold text-stone-600 dark:text-stone-300"
              >
                {accountHasPassword ? 'New password' : 'Set password'}
              </label>
              <PasswordVisibilityToggle visible={showPw} onToggle={() => setShowPw((v) => !v)} />
            </div>
            <PasswordRulesHint id="settings-password-rules" password={newPassword} />
            <input
              id="new-pw"
              name="new-password"
              type={showPw ? 'text' : 'password'}
              autoComplete="new-password"
              aria-describedby="settings-password-rules"
              required
              minLength={8}
              pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{8,}"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Choose a strong password"
              className="w-full h-11 px-3.5 border border-stone-300 dark:border-white/15 rounded-xl bg-white dark:bg-[#06080B] text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
            />
          </div>

          {pwErr && (
            <p className="text-xs text-red-600 dark:text-red-400" role="alert">
              {pwErr}
            </p>
          )}
          {pwMsg && (
            <p className="text-xs text-emerald-700 dark:text-emerald-400" role="status">
              ✓ {pwMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={savingPw || (accountHasPassword && pwMethod === 'otp' && pwOtpCode.length !== 6)}
            className="inline-flex h-10 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-sm font-semibold text-stone-950 disabled:opacity-50 transition-colors"
          >
            {savingPw
              ? 'Saving…'
              : accountHasPassword
                ? 'Update password'
                : 'Bind password'}
          </button>
        </form>
      </section>

      {/* Active Sessions */}
      <section
        className="card-calm rounded-2xl p-6 flex items-center justify-between gap-4"
        aria-label="Session security"
      >
        <div>
          <h2 className="text-[16px] font-semibold text-stone-900 dark:text-stone-50">
            Sign out of all devices
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Revokes all active sessions across browsers and devices.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogoutAll}
          className="shrink-0 px-4 py-2 rounded-xl border border-red-300 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/30"
        >
          Log out everywhere
        </button>
      </section>
    </main>
  );
}
