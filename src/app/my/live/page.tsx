'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, type ApiError } from '@/lib/api';
import type { LiveClass } from '@/lib/types';
import { formatDateTime } from '@/lib/format';
import Empty from '@/components/Empty';

export default function LivePage() {
  const r = useRouter();
  const [live, setLive] = useState<LiveClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fired, setFired] = useState<Record<string, boolean>>({});
  const [msg, setMsg] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    setError('');
    try {
      const { live } = await api.upcoming();
      setLive(live ?? []);
    } catch (e: unknown) {
      const err = e as ApiError;
      if (err?.status === 401) {
        r.push('/login');
        return;
      }
      setError(e instanceof Error ? e.message : 'Failed to load live classes');
    } finally {
      setLoading(false);
    }
  }, [r]);

  useEffect(() => {
    load();
  }, [load]);

  const isSafeHttpUrl = (raw?: string | null): raw is string => {
    if (!raw) return false;
    try {
      const u = new URL(raw);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const join = async (c: LiveClass) => {
    if (!isSafeHttpUrl(c.meetingUrl)) return;
    window.open(c.meetingUrl, '_blank', 'noopener,noreferrer');
    if (fired[c.id]) return;
    setFired((f) => ({ ...f, [c.id]: true }));
    try {
      await api.attendance(c.id);
      setMsg((m) => ({ ...m, [c.id]: 'Attendance recorded ✅' }));
    } catch (e: unknown) {
      setMsg((m) => ({
        ...m,
        [c.id]: e instanceof Error ? e.message : 'Attendance failed',
      }));
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-100 mb-1">Live classes</h1>
          <p className="text-stone-600 dark:text-stone-400">Upcoming sessions for your batches.</p>
        </div>
        <div className="flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-1">
          <Link
            href="/my/live"
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-stone-950"
          >
            Upcoming Live
          </Link>
          <Link
            href="/my/recordings"
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5"
          >
            1080p Recordings
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-400" role="alert">
          <p>{error}</p>
          <button onClick={load} className="mt-2 text-sm underline hover:no-underline">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className="animate-pulse card-calm rounded-2xl p-5">
              <div className="h-5 bg-stone-200 dark:bg-white/10 rounded w-1/2 mb-2" />
              <div className="h-4 bg-stone-200 dark:bg-white/10 rounded w-1/3" />
            </div>
          ))}
        </div>
      ) : live.length === 0 ? (
        <Empty title="No upcoming classes" hint="New live sessions will appear here." />
      ) : (
        <ul className="space-y-4">
          {live.map((c) => (
            <li
              key={c.id}
              className="card-calm rounded-2xl p-5"
            >
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="font-medium text-stone-900 dark:text-stone-100">{c.title}</p>
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    {c.courseTitle} · {c.batchName} · {c.status}
                  </p>
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    {formatDateTime(c.scheduledAt)} → {formatDateTime(c.endsAt)}
                  </p>
                </div>
                <button
                  onClick={() => join(c)}
                  disabled={!isSafeHttpUrl(c.meetingUrl)}
                  className="h-10 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold text-sm disabled:opacity-50 transition-colors"
                >
                  {fired[c.id] ? 'Joined' : 'Join'}
                </button>
              </div>
              {!isSafeHttpUrl(c.meetingUrl) && (
                <p className="mt-2 text-xs text-stone-500">Meeting link not published yet.</p>
              )}
              {msg[c.id] && (
                <p className="mt-2 text-sm text-stone-600 dark:text-stone-400" role="status">
                  {msg[c.id]}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
