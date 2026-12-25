'use client';

import { useEffect, useState } from 'react';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isStrongPassword(pw: string): boolean {
  return pw.length >= 8 && /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw);
}

export function getSafeNextDestination(fallback = '/my'): string {
  if (typeof window === 'undefined') return fallback;
  const nextParam = new URLSearchParams(window.location.search).get('next');
  if (
    !nextParam ||
    !nextParam.startsWith('/') ||
    nextParam.startsWith('//') ||
    nextParam.startsWith('/\\')
  ) {
    return fallback;
  }
  try {
    return new URL(nextParam, window.location.origin).origin === window.location.origin
      ? nextParam
      : fallback;
  } catch {
    return fallback;
  }
}

/**
 * Accessible single-element 6-digit OTP input following Modern Web Guidance:
 * - Single <input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6}>
 *   so mobile OS & browser autofill, copy-paste, leading zeros (e.g. 012345), and screen readers work seamlessly.
 * - Instructional hint placed ABOVE the input (linked via aria-describedby) so mobile keyboards & autofill bars never cover it.
 */
export function SixDigitOtpField({
  id,
  value,
  onChange,
  hint,
  disabled,
  autoFocus,
}: {
  id: string;
  value: string;
  onChange: (nextDigits: string) => void;
  hint: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const hintId = `${id}-hint`;
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-xs font-semibold uppercase tracking-wider text-stone-700 dark:text-stone-300"
      >
        6-Digit Verification Code
      </label>
      <p id={hintId} className="mt-1 mb-2 text-xs text-stone-500 dark:text-slate-400">
        {hint}
      </p>
      <input
        id={id}
        name="otp"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\d{6}"
        maxLength={6}
        required
        autoFocus={autoFocus}
        disabled={disabled}
        aria-describedby={hintId}
        enterKeyHint="done"
        value={value}
        onChange={(e) => {
          const digitsOnly = e.target.value.replace(/\D+/g, '').slice(0, 6);
          onChange(digitsOnly);
        }}
        placeholder="000000"
        className="w-full h-12 min-h-[50px] px-4 rounded-xl border border-stone-300 dark:border-white/15 bg-stone-50 dark:bg-[#06080C] text-center font-mono text-2xl font-bold tracking-[0.42em] text-stone-950 dark:text-amber-300 placeholder:text-stone-300 dark:placeholder:text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500 transition-colors"
      />
    </div>
  );
}

/**
 * Password complexity checklist placed ABOVE the password input so mobile keyboards
 * and password-manager popovers never cover the rules.
 */
export function PasswordRulesHint({
  id,
  password,
}: {
  id: string;
  password: string;
}) {
  const rules = [
    { key: 'len', label: '8+ chars', met: password.length >= 8 },
    { key: 'upper', label: 'Uppercase (A-Z)', met: /[A-Z]/.test(password) },
    { key: 'lower', label: 'Lowercase (a-z)', met: /[a-z]/.test(password) },
    { key: 'num', label: 'Number (0-9)', met: /[0-9]/.test(password) },
  ];

  return (
    <ul
      id={id}
      aria-label="Password requirements"
      className="mt-1.5 mb-2 flex flex-wrap gap-1.5"
    >
      {rules.map((r) => (
        <li
          key={r.key}
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors ${
            r.met
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
              : 'bg-stone-100 dark:bg-white/[0.04] border-stone-200 dark:border-white/10 text-stone-500 dark:text-slate-400'
          }`}
        >
          <span aria-hidden="true">{r.met ? '✓' : '•'}</span>
          {r.label}
        </li>
      ))}
    </ul>
  );
}

export function PasswordVisibilityToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? 'Hide password' : 'Show password'}
      className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
    >
      {visible ? 'Hide' : 'Show'}
    </button>
  );
}

export function useCooldownTimer(initialSeconds = 0) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  return {
    secondsLeft,
    startCooldown: (sec: number) => setSecondsLeft(Math.max(0, Math.ceil(sec))),
  };
}
