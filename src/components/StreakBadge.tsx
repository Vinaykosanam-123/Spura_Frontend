'use client';

import { useEffect, useState } from 'react';

function computeServerStreak(dates: string[]): number {
  if (!dates.length) return 0;
  const uniqueDays = new Set(dates.map((d) => d.slice(0, 10)));
  let count = 0;
  const cursor = new Date();
  for (let i = 0; i < 365; i += 1) {
    const iso = cursor.toISOString().slice(0, 10);
    if (uniqueDays.has(iso)) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      // Allow yesterday's streak to remain active until today's solve
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return count;
}

/**
 * Cross-device streak badge: derives streak from server submission dates when available,
 * and falls back gracefully to local visit streak for brand-new accounts.
 */
export default function StreakBadge({ submissionDates = [] }: { submissionDates?: string[] }) {
  const serverStreak = computeServerStreak(submissionDates);
  const [streak, setStreak] = useState<number | null>(serverStreak > 0 ? serverStreak : null);

  useEffect(() => {
    if (serverStreak > 0) {
      setStreak(serverStreak);
      return;
    }
    let nextValue = 1;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const last = localStorage.getItem('ll_last_visit');
      const raw = localStorage.getItem('ll_streak');
      let s = raw ? parseInt(raw, 10) || 0 : 0;

      if (last === today) {
        s = Math.max(s, 1);
      } else {
        const y = new Date();
        y.setDate(y.getDate() - 1);
        const yesterday = y.toISOString().slice(0, 10);
        s = last === yesterday ? s + 1 : 1;
        localStorage.setItem('ll_last_visit', today);
        localStorage.setItem('ll_streak', String(s));
      }
      nextValue = s;
    } catch {
      nextValue = 1;
    }
    const rafId = window.requestAnimationFrame(() => setStreak(nextValue));
    return () => window.cancelAnimationFrame(rafId);
  }, [serverStreak]);

  if (streak === null) return null;

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400"
      aria-label={`${streak} day streak`}
      title={serverStreak > 0 ? 'Synced from your coding submissions across devices' : 'Daily visit streak'}
    >
      <span aria-hidden="true">🔥</span> {streak}-day streak
    </span>
  );
}
