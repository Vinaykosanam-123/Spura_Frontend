'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/api';
import type { Batch, Enrollment, User } from '@/lib/types';
import { formatDate } from '@/lib/format';
import Guard from '@/components/Guard';
import { AdminForm, Field, apiErr, inputCls } from '@/components/AdminForm';

function toDateInputValue(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addMonthsDateInput(months: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return toDateInputValue(d.toISOString());
}

function dateInputToEndOfDayIso(dateStr: string): string {
  return new Date(`${dateStr}T23:59:59+05:30`).toISOString();
}

function EnrollInner() {
  const sp = useSearchParams();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [batchId, setBatchId] = useState(sp.get('batchId') ?? '');
  const [userId, setUserId] = useState('');
  const [durationMonths, setDurationMonths] = useState<'1' | '12' | 'custom'>('1');
  const [expiryDate, setExpiryDate] = useState(() => addMonthsDateInput(1));
  const [rowDates, setRowDates] = useState<Record<string, string>>({});
  const [stateFilter, setStateFilter] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const syncRowDates = (list: Enrollment[]) => {
    const next: Record<string, string> = {};
    for (const enr of list) {
      next[enr.id] = toDateInputValue(enr.accessExpiresAt);
    }
    setRowDates(next);
  };

  const load = useCallback(async () => {
    try {
      const [bRes, uRes, eRes] = await Promise.all([
        api.adminBatches().catch(() => ({ batches: [] as Batch[] })),
        api.adminUsers().catch(() => ({ users: [] as User[] })),
        api.adminEnrollments({
          ...(batchId ? { batchId } : {}),
          ...(stateFilter ? { state: stateFilter } : {}),
        }),
      ]);
      const list = eRes.enrollments ?? [];
      setBatches(bRes.batches ?? []);
      setUsers(uRes.users ?? []);
      setEnrollments(list);
      syncRowDates(list);
      if (!batchId && bRes.batches?.length) {
        setBatchId(bRes.batches[0].id);
      }
      if (!userId && uRes.users?.length) {
        setUserId(uRes.users[0].id);
      }
    } catch {
      // ignore
    }
  }, [batchId, stateFilter, userId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.adminBatches().catch(() => ({ batches: [] as Batch[] })),
      api.adminUsers().catch(() => ({ users: [] as User[] })),
      api.adminEnrollments({
        ...(batchId ? { batchId } : {}),
        ...(stateFilter ? { state: stateFilter } : {}),
      }),
    ])
      .then(([bRes, uRes, eRes]) => {
        if (!active) return;
        const list = eRes.enrollments ?? [];
        setBatches(bRes.batches ?? []);
        setUsers(uRes.users ?? []);
        setEnrollments(list);
        syncRowDates(list);
        if (!batchId && bRes.batches?.length) {
          setBatchId(bRes.batches[0].id);
        }
        if (uRes.users?.length) {
          setUserId((prev) => prev || uRes.users[0].id);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      active = false;
    };
  }, [batchId, stateFilter]);

  const handleDurationChange = (val: '1' | '12' | 'custom') => {
    setDurationMonths(val);
    if (val === '1') setExpiryDate(addMonthsDateInput(1));
    else if (val === '12') setExpiryDate(addMonthsDateInput(12));
  };

  const enroll = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setOk('');
    if (!expiryDate) {
      setError('Please select an access expiry date.');
      return;
    }
    setBusy(true);
    try {
      const accessExpiresAt = dateInputToEndOfDayIso(expiryDate);
      const { enrollment } = await api.enrollUser(batchId, {
        userId,
        state: 'active',
        accessExpiresAt,
      });
      const planLabel =
        durationMonths === '1'
          ? '1 Month — ₹750'
          : durationMonths === '12'
            ? '12 Months — ₹2,399'
            : 'Custom Expiry';
      setOk(
        `Enrolled (${planLabel}) · Access valid until ${formatDate(enrollment.accessExpiresAt)}`,
      );
      if (users.length === 0) setUserId('');
      await load();
    } catch (e: unknown) {
      setError(apiErr(e));
    } finally {
      setBusy(false);
    }
  };

  const saveExpiryDate = async (enrollmentId: string) => {
    const picked = rowDates[enrollmentId];
    if (!picked) {
      setError('Please pick a valid expiry date.');
      return;
    }
    setError('');
    setOk('');
    try {
      const accessExpiresAt = dateInputToEndOfDayIso(picked);
      await api.updateEnrollment(enrollmentId, { state: 'active', accessExpiresAt });
      setOk(`Updated access expiry to ${formatDate(accessExpiresAt)}`);
      await load();
    } catch (e: unknown) {
      setError(apiErr(e));
    }
  };

  const upgradeToOneYear = async (enrollmentId: string) => {
    setError('');
    setOk('');
    try {
      const accessExpiresAt = dateInputToEndOfDayIso(addMonthsDateInput(12));
      await api.updateEnrollment(enrollmentId, { state: 'active', accessExpiresAt });
      setOk(`Upgraded enrollment to 12-month access (expires ${formatDate(accessExpiresAt)})`);
      await load();
    } catch (e: unknown) {
      setError(apiErr(e));
    }
  };

  const updateState = async (
    enrollmentId: string,
    nextState: 'pending' | 'active' | 'cancelled' | 'completed',
  ) => {
    setError('');
    setOk('');
    try {
      await api.updateEnrollment(enrollmentId, { state: nextState });
      setOk(`Updated enrollment ${enrollmentId} to ${nextState}`);
      await load();
    } catch (e: unknown) {
      setError(apiErr(e));
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <Link href="/admin" className="text-sm text-stone-500 hover:text-stone-900 dark:hover:text-white">
        ← Admin Console
      </Link>
      <h1 className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-100 mb-6">
        Enrollments
      </h1>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminForm title="Enroll student (manual, no checkout)" error={error} ok={ok} busy={busy} submitLabel="Enroll" onSubmit={enroll}>
          <Field label="Batch ID" htmlFor="batch">
            {batches.length > 0 ? (
              <select id="batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} className={inputCls}>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name} ({b.id.slice(0, 8)}…)
                  </option>
                ))}
              </select>
            ) : (
              <input id="batch" required value={batchId} onChange={(e) => setBatchId(e.target.value)} className={inputCls} placeholder="batch uuid from Batches tab" />
            )}
          </Field>
          <Field label="Student User" htmlFor="user">
            {users.length > 0 ? (
              <select id="user" value={userId} onChange={(e) => setUserId(e.target.value)} className={inputCls}>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.fullName} — {u.email} ({u.id.slice(0, 8)}…)
                  </option>
                ))}
              </select>
            ) : (
              <input id="user" required value={userId} onChange={(e) => setUserId(e.target.value)} className={inputCls} placeholder="user uuid from Users tab or /auth/me" />
            )}
          </Field>
          <Field label="Access Duration Preset" htmlFor="duration">
            <select
              id="duration"
              value={durationMonths}
              onChange={(e) => handleDurationChange(e.target.value as '1' | '12' | 'custom')}
              className={inputCls}
            >
              <option value="1">1 Month (₹750 Monthly / Manual UPI)</option>
              <option value="12">12 Months / 1 Year (₹2,399 Full Cohort)</option>
              <option value="custom">Custom Expiry Date</option>
            </select>
          </Field>
          <Field label="Access Valid Until (Exact Date)" htmlFor="expiryDate">
            <input
              id="expiryDate"
              type="date"
              required
              value={expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value);
                setDurationMonths('custom');
              }}
              className={inputCls}
            />
          </Field>
          <p className="text-xs text-stone-500">
            State is set to <code>active</code> with full access through 11:59 PM IST on{' '}
            <strong>{expiryDate || 'selected date'}</strong>.
          </p>
        </AdminForm>

        <section className="card-calm rounded-2xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-semibold text-stone-900 dark:text-stone-100">
              Batch enrollments ({enrollments.length})
            </h2>
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              aria-label="Filter by state"
              className="px-2.5 py-1 rounded-lg border border-stone-300 dark:border-white/10 bg-white dark:bg-[#06080B] text-xs"
            >
              <option value="">All states</option>
              <option value="active">active</option>
              <option value="pending">pending</option>
              <option value="cancelled">cancelled</option>
              <option value="completed">completed</option>
            </select>
          </div>
          {enrollments.length === 0 ? (
            <p className="text-sm text-stone-500">No enrollments match the current filter.</p>
          ) : (
            <ul className="space-y-3 max-h-[560px] overflow-auto">
              {enrollments.map((enr) => {
                const currentDate = toDateInputValue(enr.accessExpiresAt);
                const editedDate = rowDates[enr.id] ?? currentDate;
                const dateChanged = Boolean(editedDate && editedDate !== currentDate);
                return (
                  <li
                    key={enr.id}
                    className="border border-stone-200 dark:border-stone-800 rounded-xl p-3.5 text-sm space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-stone-900 dark:text-stone-100 truncate">
                          {enr.fullName ?? enr.userId} {enr.email ? `(${enr.email})` : ''}
                        </p>
                        <p className="text-xs text-stone-500">
                          {enr.batchCode ?? enr.batchId} · Expires {formatDate(enr.accessExpiresAt)}
                        </p>
                        <p className="text-[11px] text-stone-400 font-mono">{enr.id}</p>
                      </div>
                      <select
                        value={enr.state}
                        onChange={(e) =>
                          updateState(
                            enr.id,
                            e.target.value as 'pending' | 'active' | 'cancelled' | 'completed',
                          )
                        }
                        aria-label={`State for enrollment ${enr.id}`}
                        className="px-2.5 py-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-xs shrink-0"
                      >
                        <option value="active">active</option>
                        <option value="pending">pending</option>
                        <option value="cancelled">cancelled</option>
                        <option value="completed">completed</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-stone-200/70 dark:border-white/5">
                      <label className="text-[11px] font-medium text-stone-500">
                        Valid until:
                      </label>
                      <input
                        type="date"
                        value={editedDate}
                        onChange={(e) =>
                          setRowDates((prev) => ({ ...prev, [enr.id]: e.target.value }))
                        }
                        aria-label={`Expiry date for ${enr.fullName ?? enr.userId}`}
                        className="px-2 py-1 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 text-xs text-stone-900 dark:text-stone-100"
                      />
                      <button
                        type="button"
                        onClick={() => saveExpiryDate(enr.id)}
                        disabled={!dateChanged}
                        className="px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500 hover:text-stone-950 disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-emerald-700 dark:text-emerald-300 transition-colors"
                      >
                        Save Date
                      </button>
                      <button
                        type="button"
                        onClick={() => upgradeToOneYear(enr.id)}
                        className="ml-auto px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500 hover:text-stone-950 text-xs font-semibold text-amber-700 dark:text-amber-300 transition-colors"
                      >
                        Upgrade 1 Yr
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}

export default function AdminEnrollments() {
  return (
    <Guard requireAdmin allowInstructor={false}>
      <Suspense fallback={<main className="max-w-3xl mx-auto px-4 py-12">Loading…</main>}>
        <EnrollInner />
      </Suspense>
    </Guard>
  );
}
