'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Guard from '@/components/Guard';
import { api } from '@/lib/api';
import type {
  AdminAnalyticsOverview,
  AdminDailyActivityPoint,
  AdminStudentProgressRow,
} from '@/lib/types';
import { formatDateTime, formatPrice } from '@/lib/format';

const TABS = [
  ['/studio', 'Course Studio', 'Visual drag-and-drop course, section & lecture builder'],
  ['/admin/users', 'Users & RBAC', 'Manage users, roles, and account status'],
  ['/admin/courses', 'Courses & Pricing', 'Create, publish, archive + pricing plans'],
  ['/admin/batches', 'Batches & Mentors', 'Create batches, manage status + instructors'],
  ['/admin/enrollments', 'Enrollments', 'Enroll students + manage enrollment state'],
  ['/admin/curriculum', 'Curriculum', 'Modules, lessons, resources, prerequisites'],
  ['/admin/live', 'Live & Recordings', 'Classes, quick-class, attendance, recordings'],
  ['/admin/questions', 'Questions', 'Author questions, versions, and testcases'],
  ['/admin/announcements', 'Announcements', 'Publish global, course, or batch updates'],
  ['/admin/contests', 'Contests', 'Create timed coding contests'],
  ['/admin/commerce', 'Commerce & Refunds', 'Invoices, order refunds, and notifications'],
  ['/admin/feedback', 'Feedback Inbox', 'Review and respond to student feedback'],
] as const;

type SortKey = 'recent' | 'progress_desc' | 'progress_asc' | 'solved_desc';

function shortDayLabel(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export default function AdminIndex() {
  const [data, setData] = useState<AdminAnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('recent');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);
  const reqSeqRef = useRef(0);

  const fetchOverview = async (batchId: string, q: string) => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.adminAnalyticsOverview({
        ...(batchId ? { batchId } : {}),
        ...(q.trim() ? { q: q.trim() } : {}),
        limit: 150,
      });
      if (seq === reqSeqRef.current) {
        setData(res);
      }
    } catch (e: unknown) {
      if (seq === reqSeqRef.current) {
        setError(e instanceof Error ? e.message : 'Failed to load admin analytics.');
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    let active = true;
    const seq = ++reqSeqRef.current;
    api
      .adminAnalyticsOverview({
        ...(batchFilter ? { batchId: batchFilter } : {}),
        ...(appliedSearch.trim() ? { q: appliedSearch.trim() } : {}),
        limit: 150,
      })
      .then((res) => {
        if (active && seq === reqSeqRef.current) {
          setData(res);
          setError('');
        }
      })
      .catch((e: unknown) => {
        if (active && seq === reqSeqRef.current) {
          setError(e instanceof Error ? e.message : 'Failed to load admin analytics.');
        }
      })
      .finally(() => {
        if (active && seq === reqSeqRef.current) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [batchFilter, appliedSearch]);

  const sortedStudents = useMemo<AdminStudentProgressRow[]>(() => {
    const list = [...(data?.students ?? [])];
    if (sortBy === 'progress_desc') {
      list.sort(
        (a, b) =>
          b.lessonCompletionPct - a.lessonCompletionPct ||
          b.problemsSolved - a.problemsSolved
      );
    } else if (sortBy === 'progress_asc') {
      list.sort(
        (a, b) =>
          a.lessonCompletionPct - b.lessonCompletionPct ||
          a.problemsSolved - b.problemsSolved
      );
    } else if (sortBy === 'solved_desc') {
      list.sort(
        (a, b) =>
          b.problemsSolved - a.problemsSolved ||
          b.lessonCompletionPct - a.lessonCompletionPct
      );
    }
    return list;
  }, [data?.students, sortBy]);

  const dailySeries = useMemo(() => data?.dailyActivity ?? [], [data?.dailyActivity]);
  const activeDay: AdminDailyActivityPoint | null =
    dailySeries.length > 0
      ? dailySeries[hoveredDayIdx ?? dailySeries.length - 1] ?? null
      : null;

  const maxDailyScore = useMemo(() => {
    let m = 4;
    for (const pt of dailySeries) {
      const score = pt.lessonsCompleted + pt.acceptedSolves * 2 + pt.submissions + pt.newEnrollments * 2;
      if (score > m) m = score;
    }
    return m;
  }, [dailySeries]);

  const kpis = data?.kpis;

  return (
    <Guard requireAdmin>
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
              Founder &amp; Admin Command Center
            </span>
            <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
              Student Progress &amp; Cohort Overview
            </h1>
            <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
              Track every enrolled student&apos;s lesson completion, solved DSA problems, live attendance, and revenue.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => fetchOverview(batchFilter, appliedSearch)}
              disabled={loading}
              className="inline-flex h-9 items-center rounded-xl border border-stone-300 dark:border-white/15 px-3.5 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 disabled:opacity-50 transition-colors"
            >
              {loading ? 'Refreshing…' : '↻ Refresh'}
            </button>
            <Link
              href="/studio"
              className="inline-flex h-9 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-4 text-xs font-semibold text-stone-950 transition-colors"
            >
              Open Course Studio →
            </Link>
          </div>
        </div>

        {error && (
          <div
            className="p-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-sm text-red-700 dark:text-red-300"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <section aria-label="Platform KPIs" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-calm rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Active Students
            </p>
            <p className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-50">
              {kpis ? kpis.activeStudents : '—'}
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {kpis ? `${kpis.activeEnrollments} active enrollments · ${kpis.totalUsers} users` : 'Loading…'}
            </p>
          </div>

          <div className="card-calm rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Net Cohort Revenue
            </p>
            <p className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-50">
              {kpis ? formatPrice(kpis.netRevenueMinor, kpis.currency) : '—'}
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {kpis
                ? `${kpis.paidOrdersCount} paid orders${
                    kpis.refundedMinor > 0
                      ? ` · ${formatPrice(kpis.refundedMinor, kpis.currency)} refunded`
                      : ''
                  }`
                : 'Loading…'}
            </p>
          </div>

          <div className="card-calm rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Coding &amp; Lessons
            </p>
            <p className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-50">
              {kpis ? kpis.acceptedSubmissions : '—'}{' '}
              <span className="text-sm font-medium text-stone-500">accepted</span>
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {kpis
                ? `${kpis.totalSubmissions} total runs · ${kpis.completedLessonRows} lessons completed`
                : 'Loading…'}
            </p>
          </div>

          <div className="card-calm rounded-2xl p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-400">
              Batches &amp; Support
            </p>
            <p className="mt-2 text-3xl font-bold text-stone-900 dark:text-stone-50">
              {kpis ? kpis.openBatches : '—'}{' '}
              <span className="text-sm font-medium text-stone-500">open batches</span>
            </p>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
              {kpis
                ? `${kpis.publishedCourses} published courses · ${kpis.openFeedbackCount} open tickets`
                : 'Loading…'}
            </p>
          </div>
        </section>

        {/* 14-Day Platform Activity Pulse */}
        {dailySeries.length > 0 && (
          <section className="card-calm rounded-2xl p-5 sm:p-6 space-y-4" aria-label="14-day platform pulse">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
                  14-Day Platform Learning Pulse
                </h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Hover any day bar to inspect lessons completed, accepted solves, submissions, and new enrollments.
                </p>
              </div>
              {activeDay && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs flex flex-wrap items-center gap-3">
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {shortDayLabel(activeDay.date)}
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                    {activeDay.acceptedSolves} solves
                  </span>
                  <span className="text-amber-700 dark:text-amber-300 font-semibold">
                    {activeDay.lessonsCompleted} lessons
                  </span>
                  <span className="text-stone-600 dark:text-stone-300">
                    {activeDay.submissions} runs
                  </span>
                  <span className="text-cyan-700 dark:text-cyan-300 font-semibold">
                    +{activeDay.newEnrollments} enrolled
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-14 gap-1.5 sm:gap-2 items-end h-28 pt-3">
              {dailySeries.map((pt, idx) => {
                const rawScore =
                  pt.lessonsCompleted + pt.acceptedSolves * 2 + pt.submissions + pt.newEnrollments * 2;
                const heightPct = rawScore === 0 ? 8 : Math.max(16, Math.round((rawScore / maxDailyScore) * 100));
                const isSelected = (hoveredDayIdx ?? dailySeries.length - 1) === idx;
                return (
                  <button
                    key={pt.date}
                    type="button"
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    onFocus={() => setHoveredDayIdx(idx)}
                    className="group flex flex-col items-center justify-end h-full gap-1.5 focus:outline-none"
                    aria-label={`${shortDayLabel(pt.date)}: ${pt.acceptedSolves} solves, ${pt.lessonsCompleted} lessons`}
                  >
                    <div className="w-full flex-1 flex items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[26px] rounded-t-lg transition-all ${
                          rawScore === 0
                            ? 'bg-stone-200 dark:bg-white/10'
                            : isSelected
                              ? 'bg-amber-500 shadow-sm'
                              : 'bg-emerald-500/75 group-hover:bg-amber-500'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[10px] truncate max-w-full ${
                        isSelected
                          ? 'font-bold text-amber-600 dark:text-amber-400'
                          : 'text-stone-400 dark:text-slate-500'
                      }`}
                    >
                      {pt.date.slice(8)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Student-by-Student Progress Table */}
        <section className="card-calm rounded-2xl p-5 sm:p-6 space-y-4" aria-label="Student progress tracker">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">
                Student-by-Student Progress ({sortedStudents.length})
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Monitor completion rates, coding practice, and live attendance across every cohort.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                aria-label="Filter by batch"
                className="h-9 px-3 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">All Batches</option>
                {(data?.batches ?? []).map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name} ({b.activeStudents}/{b.capacity})
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort students"
                className="h-9 px-3 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="recent">Sort: Most Recently Active</option>
                <option value="progress_desc">Sort: Highest Lesson %</option>
                <option value="progress_asc">Sort: Needs Attention (Lowest %)</option>
                <option value="solved_desc">Sort: Most Problems Solved</option>
              </select>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAppliedSearch(searchInput);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="search"
                  placeholder="Search student or email…"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (e.target.value === '' && appliedSearch !== '') {
                      setAppliedSearch('');
                    }
                  }}
                  className="h-9 px-3 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-[#090C10] text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="submit"
                  className="h-9 px-3 rounded-xl bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 text-xs font-semibold"
                >
                  Filter
                </button>
              </form>
            </div>
          </div>

          {loading && !data ? (
            <p className="py-8 text-center text-sm text-stone-500">Loading student progress records…</p>
          ) : sortedStudents.length === 0 ? (
            <div className="py-10 text-center text-sm text-stone-500 border border-dashed border-stone-200 dark:border-white/10 rounded-xl">
              No student enrollments match the current filter.{' '}
              <Link href="/admin/enrollments" className="text-amber-600 dark:text-amber-400 font-semibold underline">
                Enroll a student →
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto border border-stone-200 dark:border-white/10 rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-stone-50 dark:bg-[#161B24] text-stone-500 dark:text-slate-400 text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Student</th>
                    <th className="px-4 py-3 font-semibold">Batch &amp; Course</th>
                    <th className="px-4 py-3 font-semibold">Lessons Progress</th>
                    <th className="px-4 py-3 font-semibold">DSA Solved</th>
                    <th className="px-4 py-3 font-semibold">Live Classes</th>
                    <th className="px-4 py-3 font-semibold">Last Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-white/10">
                  {sortedStudents.map((s) => (
                    <tr key={s.enrollmentId} className="hover:bg-stone-50/70 dark:hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            {s.fullName}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                              s.enrollmentState === 'active'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-stone-200 dark:bg-white/10 text-stone-600 dark:text-stone-400'
                            }`}
                          >
                            {s.enrollmentState}
                          </span>
                        </div>
                        <div className="text-xs text-stone-500">{s.email}</div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-stone-800 dark:text-stone-200 text-xs">
                          {s.batchCode} · {s.batchName}
                        </div>
                        <div className="text-xs text-stone-500 truncate max-w-[200px]">{s.courseTitle}</div>
                      </td>

                      <td className="px-4 py-3 min-w-[170px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-stone-800 dark:text-stone-200">
                            {s.completedLessons} / {s.totalLessons} lessons
                          </span>
                          <span className="font-bold text-amber-600 dark:text-amber-400">
                            {s.lessonCompletionPct}%
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                          <div
                            style={{ width: `${s.lessonCompletionPct}%` }}
                            className={`h-full rounded-full ${
                              s.lessonCompletionPct >= 70
                                ? 'bg-emerald-500'
                                : s.lessonCompletionPct >= 30
                                  ? 'bg-amber-500'
                                  : 'bg-orange-500'
                            }`}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {s.problemsSolved}
                        </span>{' '}
                        <span className="text-xs text-stone-500">
                          solved ({s.totalSubmissions} runs)
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-xs text-stone-700 dark:text-stone-300">
                        <span className="font-semibold">{s.liveAttended}</span> / {s.totalClasses} attended
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap text-xs text-stone-500">
                        {s.lastActiveAt ? formatDateTime(s.lastActiveAt) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Admin Console Modules */}
        <section aria-label="Admin console modules" className="space-y-3">
          <h2 className="text-base font-bold text-stone-900 dark:text-stone-100">
            Admin Console Modules
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TABS.map(([href, label, desc]) => (
              <Link
                key={href}
                href={href}
                className="card-calm card-calm-hover block rounded-2xl p-5 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold text-stone-900 dark:text-stone-100 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                    {label}
                  </h3>
                  <span className="text-stone-400 group-hover:text-amber-500 transition-colors">→</span>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">{desc}</p>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </Guard>
  );
}
