'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getActivity, localDateKey, type ActivityDay } from '@/lib/activity';
import { api } from '@/lib/api';
import type {
  Announcement,
  CurriculumEntry,
  LiveClass,
  NotificationItem,
  Progress,
} from '@/lib/types';
import { formatDate, formatDateTime, formatDuration } from '@/lib/format';
import VisualizerStudio from '@/components/visualizers/VisualizerStudio';
import { VISUALIZERS, type VisualizerSlug } from '@/lib/visualizers/catalog';
import VisualizerGlyph from '@/components/visualizers/VisualizerGlyph';

export type DashboardSubmissionRow = {
  id: string;
  language: string;
  status: string;
  verdict?: string | null;
  createdAt: string;
  questionTitle?: string | null;
  questionSlug?: string | null;
};

interface StudentDashboardWorkspaceProps {
  curriculum: CurriculumEntry[];
  progress: Progress[];
  announcements: Announcement[];
  live: LiveClass[];
  submissions: DashboardSubmissionRow[];
}

type BeadDayEntry = {
  dateKey: string;
  shortLabel: string;
  fullLabel: string;
  isToday: boolean;
  isYesterday: boolean;
  solves: number;
  lessons: number;
  minutes: number;
  score: number;
  prevScore: number;
  deltaSolves: number;
  deltaLessons: number;
  deltaMinutes: number;
  solvedTitles: Array<{ title: string; lang: string; verdict: string }>;
  completedLessonTitles: Array<{ title: string; course: string; durationSec: number }>;
};

const GRAPH_DAYS = 14;

export default function StudentDashboardWorkspace({
  curriculum,
  progress,
  announcements,
  live,
  submissions,
}: StudentDashboardWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'visualizer' | 'updates'>('overview');
  const [visualizerSlug, setVisualizerSlug] = useState<VisualizerSlug>('sorting');
  const [metricMode, setMetricMode] = useState<'score' | 'solves' | 'minutes' | 'lessons'>('score');
  const [localActivity, setLocalActivity] = useState<Record<string, ActivityDay>>({});
  const [allSubmissions, setAllSubmissions] = useState<DashboardSubmissionRow[]>(submissions);
  const [hoveredIdx, setHoveredIdx] = useState<number>(GRAPH_DAYS - 1);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [markingNotifId, setMarkingNotifId] = useState<string | null>(null);

  /* eslint-disable react-hooks/set-state-in-effect -- hydrate client activity and live notifications on mount */
  useEffect(() => {
    setLocalActivity(getActivity());

    let active = true;
    api
      .submissions()
      .then((res) => {
        if (!active) return;
        if (Array.isArray(res.submissions) && res.submissions.length > 0) {
          setAllSubmissions(res.submissions);
        }
      })
      .catch(() => {});

    api
      .myNotifications({ limit: 15, offset: 0 })
      .then((res) => {
        if (!active) return;
        setNotifications(res.notifications ?? []);
        setUnreadCount(res.unreadCount ?? 0);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Build 14-day bead series merging localStorage activity + DB submissions + DB completed lessons
  const beadDays: BeadDayEntry[] = useMemo(() => {
    const submissionsByDate = new Map<
      string,
      Array<{ title: string; lang: string; verdict: string }>
    >();
    const acceptedSlugsByDate = new Map<string, Set<string>>();

    for (const s of allSubmissions) {
      if (!s.createdAt) continue;
      const d = new Date(s.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = localDateKey(d);
      const list = submissionsByDate.get(key) ?? [];
      const title = s.questionTitle || s.questionSlug || 'Coding Problem';
      list.push({
        title,
        lang: s.language || 'code',
        verdict: s.verdict || s.status || 'submitted',
      });
      submissionsByDate.set(key, list);

      if (s.verdict === 'accepted') {
        const set = acceptedSlugsByDate.get(key) ?? new Set<string>();
        set.add(title);
        acceptedSlugsByDate.set(key, set);
      }
    }

    const lessonsByDate = new Map<
      string,
      Array<{ title: string; course: string; durationSec: number }>
    >();
    for (const entry of curriculum) {
      for (const mod of entry.modules) {
        for (const les of mod.lessons) {
          if (!les.completedAt) continue;
          const d = new Date(les.completedAt);
          if (Number.isNaN(d.getTime())) continue;
          const key = localDateKey(d);
          const list = lessonsByDate.get(key) ?? [];
          list.push({
            title: les.title,
            course: entry.course.title,
            durationSec: les.durationSeconds ?? 900,
          });
          lessonsByDate.set(key, list);
        }
      }
    }

    const rawDays: Array<{
      dateKey: string;
      shortLabel: string;
      fullLabel: string;
      isToday: boolean;
      isYesterday: boolean;
      solves: number;
      lessons: number;
      minutes: number;
      score: number;
      solvedTitles: Array<{ title: string; lang: string; verdict: string }>;
      completedLessonTitles: Array<{ title: string; course: string; durationSec: number }>;
    }> = [];

    const now = new Date();
    for (let i = GRAPH_DAYS - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = localDateKey(d);
      const loc = localActivity[key] ?? { solves: 0, lessons: 0, minutes: 0 };
      const daySubs = submissionsByDate.get(key) ?? [];
      const acceptedCount = acceptedSlugsByDate.get(key)?.size ?? 0;
      const dayLessons = lessonsByDate.get(key) ?? [];
      const lessonMins = dayLessons.reduce(
        (acc, l) => acc + Math.max(5, Math.round(l.durationSec / 60)),
        0
      );

      const solves = Math.max(loc.solves, acceptedCount);
      const lessons = Math.max(loc.lessons, dayLessons.length);
      const minutes = Math.max(loc.minutes, lessonMins + solves * 15);
      // Composite daily effort score
      const score = solves * 25 + lessons * 20 + Math.round(minutes * 0.6);

      const isToday = i === 0;
      const isYesterday = i === 1;
      const shortLabel = isToday
        ? 'Today'
        : isYesterday
        ? 'Yest'
        : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
      const fullLabel = isToday
        ? `Today · ${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}`
        : isYesterday
        ? `Yesterday · ${d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}`
        : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

      rawDays.push({
        dateKey: key,
        shortLabel,
        fullLabel,
        isToday,
        isYesterday,
        solves,
        lessons,
        minutes,
        score,
        solvedTitles: daySubs.slice(0, 4),
        completedLessonTitles: dayLessons.slice(0, 4),
      });
    }

    return rawDays.map((day, idx) => {
      const prev = idx > 0 ? rawDays[idx - 1] : day;
      return {
        ...day,
        prevScore: prev.score,
        deltaSolves: day.solves - prev.solves,
        deltaLessons: day.lessons - prev.lessons,
        deltaMinutes: day.minutes - prev.minutes,
      };
    });
  }, [localActivity, allSubmissions, curriculum]);

  const getMetricValue = (d: BeadDayEntry) => {
    if (metricMode === 'solves') return d.solves;
    if (metricMode === 'minutes') return d.minutes;
    if (metricMode === 'lessons') return d.lessons;
    return d.score;
  };

  const maxMetricVal = useMemo(() => {
    const m = Math.max(...beadDays.map(getMetricValue), 1);
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beadDays, metricMode]);

  const activeBead = beadDays[hoveredIdx] ?? beadDays[beadDays.length - 1];
  const todayBead = beadDays[beadDays.length - 1];
  const yesterdayBead = beadDays[beadDays.length - 2] ?? todayBead;

  // SVG coordinate layout (viewBox 760 x 210)
  const SVG_W = 760;
  const SVG_H = 210;
  const PAD_X = 36;
  const PAD_TOP = 28;
  const PAD_BOT = 38;
  const PLOT_W = SVG_W - PAD_X * 2;
  const PLOT_H = SVG_H - PAD_TOP - PAD_BOT;

  const points = beadDays.map((d, idx) => {
    const val = getMetricValue(d);
    const x = PAD_X + (idx / Math.max(1, beadDays.length - 1)) * PLOT_W;
    const norm = Math.min(1, Math.max(0, val / maxMetricVal));
    const y = PAD_TOP + PLOT_H - norm * PLOT_H;
    return { x, y, val, day: d, idx };
  });

  // Smooth cubic bezier SVG path
  const linePath = useMemo(() => {
    if (points.length === 0) return '';
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
    return d;
  }, [points]);

  const areaPath = useMemo(() => {
    if (points.length === 0) return '';
    const baseLine = PAD_TOP + PLOT_H;
    return `${linePath} L ${points[points.length - 1].x} ${baseLine} L ${points[0].x} ${baseLine} Z`;
  }, [linePath, points, PAD_TOP, PLOT_H]);

  const handleMarkNotificationRead = async (id: string) => {
    setMarkingNotifId(id);
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    } finally {
      setMarkingNotifId(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const openInlineVisualizer = (slug: VisualizerSlug) => {
    setVisualizerSlug(slug);
    setActiveTab('visualizer');
  };

  const todayVsYesterdayDiff = todayBead.score - yesterdayBead.score;

  return (
    <div className="mt-6 space-y-6">
      {/* Focused Workspace Mode Bar — Clean separation instead of mixing everything together */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/80 dark:border-white/10 bg-white dark:bg-[#0F1319] p-2 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Dashboard sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-all ${
              activeTab === 'overview'
                ? 'bg-amber-500 text-stone-950 shadow-sm'
                : 'text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5'
            }`}
          >
            📈 Progress &amp; Daily Bead Graph
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'visualizer'}
            onClick={() => setActiveTab('visualizer')}
            className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'visualizer'
                ? 'bg-amber-500 text-stone-950 shadow-sm'
                : 'text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5'
            }`}
          >
            <span>⚡ Inline DSA Visualizer</span>
            <span className="rounded-full bg-amber-500/15 dark:bg-white/10 px-2 py-0.5 text-[10px] font-bold">
              11 Labs
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'updates'}
            onClick={() => setActiveTab('updates')}
            className={`px-4 py-2 rounded-xl text-[13px] font-semibold transition-all flex items-center gap-2 ${
              activeTab === 'updates'
                ? 'bg-amber-500 text-stone-950 shadow-sm'
                : 'text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5'
            }`}
          >
            <span>🔔 Notifications &amp; Live Updates</span>
            {unreadCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        <div className="hidden sm:flex items-center gap-2 pr-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
              todayVsYesterdayDiff >= 0
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {todayVsYesterdayDiff > 0
              ? `▲ +${todayVsYesterdayDiff} pts vs yesterday`
              : todayVsYesterdayDiff === 0
              ? '● Matching yesterday’s pace'
              : `▼ ${todayVsYesterdayDiff} pts vs yesterday`}
          </span>
        </div>
      </div>

      {/* ================= TAB 1: DAILY BEAD TRAJECTORY GRAPH & TOPIC MASTERY ================= */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <section
            className="card-calm rounded-2xl p-5 sm:p-7 relative overflow-visible"
            aria-label="Daily progress bead trajectory graph"
          >
            {/* Header & Metric Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  <span>14-Day Learning Trajectory</span>
                  <span>•</span>
                  <span>Hover any bead to inspect that day&apos;s track</span>
                </div>
                <h2 className="mt-1 text-[20px] sm:text-[22px] font-bold tracking-tight text-stone-900 dark:text-stone-50">
                  Day-by-Day Activity &amp; Comparison Graph
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Graph metric">
                {[
                  { id: 'score', label: 'Overall Score' },
                  { id: 'solves', label: 'Problems Solved' },
                  { id: 'minutes', label: 'Study Minutes' },
                  { id: 'lessons', label: 'Lessons Done' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMetricMode(m.id as typeof metricMode)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      metricMode === m.id
                        ? 'bg-amber-500 text-stone-950'
                        : 'border border-stone-200 dark:border-white/10 text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hovered Bead Floating Detail Card (Shows exact day breakdown + comparison vs previous day) */}
            <div className="mt-5 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/[0.08] via-transparent to-emerald-500/[0.06] p-4 sm:p-5 transition-all">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/70 dark:border-white/10 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 ring-4 ring-amber-500/20" />
                  <span className="text-[15px] font-bold text-stone-900 dark:text-white">
                    {activeBead.fullLabel}
                  </span>
                </div>

                {/* Comparison pill vs previous day */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
                      activeBead.score - activeBead.prevScore > 0
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                        : activeBead.score - activeBead.prevScore < 0
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                        : 'bg-stone-200/70 dark:bg-white/10 text-stone-700 dark:text-slate-300'
                    }`}
                  >
                    {activeBead.score - activeBead.prevScore > 0
                      ? `▲ +${activeBead.deltaSolves >= 0 ? activeBead.deltaSolves : 0} solved · +${Math.max(0, activeBead.deltaMinutes)}m vs previous day`
                      : activeBead.score - activeBead.prevScore < 0
                      ? `▼ ${activeBead.deltaSolves} solved · ${activeBead.deltaMinutes}m vs previous day`
                      : '● Same pace as previous day'}
                  </span>
                </div>
              </div>

              {/* 3 Crisp Daily Metrics + Exact Track List */}
              <div className="mt-3.5 grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-4 items-start">
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl bg-white/80 dark:bg-[#090C10]/80 border border-stone-200/80 dark:border-white/10 p-3 text-center">
                    <div className="text-[18px] font-extrabold text-emerald-600 dark:text-emerald-400">
                      {activeBead.solves}
                    </div>
                    <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                      Solved
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/80 dark:bg-[#090C10]/80 border border-stone-200/80 dark:border-white/10 p-3 text-center">
                    <div className="text-[18px] font-extrabold text-amber-600 dark:text-amber-400">
                      {activeBead.lessons}
                    </div>
                    <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                      Lessons
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/80 dark:bg-[#090C10]/80 border border-stone-200/80 dark:border-white/10 p-3 text-center">
                    <div className="text-[18px] font-extrabold text-sky-600 dark:text-sky-400">
                      {activeBead.minutes}m
                    </div>
                    <div className="text-[11px] font-medium text-stone-500 dark:text-slate-400">
                      Studied
                    </div>
                  </div>
                </div>

                {/* Activity Log for Hovered Bead */}
                <div className="rounded-xl bg-white/80 dark:bg-[#090C10]/80 border border-stone-200/80 dark:border-white/10 p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400 mb-1.5">
                    Activity Track on {activeBead.shortLabel}
                  </div>
                  {activeBead.solvedTitles.length === 0 &&
                  activeBead.completedLessonTitles.length === 0 &&
                  activeBead.solves === 0 &&
                  activeBead.lessons === 0 &&
                  activeBead.minutes === 0 ? (
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      No problems solved or lessons completed on this day.{' '}
                      {activeBead.isToday && (
                        <Link href="/coding" className="font-semibold text-amber-600 dark:text-amber-400 underline">
                          Solve a problem now →
                        </Link>
                      )}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {activeBead.solvedTitles.map((s, idx) => (
                        <span
                          key={`sub-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/12 border border-emerald-500/25 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          <span>{s.verdict === 'accepted' ? '✓' : '●'}</span>
                          <span>{s.title}</span>
                          <span className="opacity-70 text-[10px] uppercase">({s.lang})</span>
                        </span>
                      ))}
                      {activeBead.completedLessonTitles.map((l, idx) => (
                        <span
                          key={`les-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/12 border border-amber-500/25 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300"
                        >
                          <span>🎬</span>
                          <span>{l.title}</span>
                          <span className="opacity-70 text-[10px]">({formatDuration(l.durationSec)})</span>
                        </span>
                      ))}
                      {activeBead.solvedTitles.length === 0 &&
                        activeBead.completedLessonTitles.length === 0 && (
                          <span className="text-xs text-stone-700 dark:text-slate-200 font-medium">
                            Logged {activeBead.solves} problem solve{activeBead.solves === 1 ? '' : 's'},{' '}
                            {activeBead.lessons} lesson{activeBead.lessons === 1 ? '' : 's'}, and{' '}
                            {activeBead.minutes} minutes of active practice.
                          </span>
                        )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive SVG Bead Curve */}
            <div className="mt-4 w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                className="w-full min-w-[540px] h-auto select-none"
                role="img"
                aria-label="14-day student activity bead graph"
              >
                <defs>
                  <linearGradient id="spuraBeadArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#EA580C" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="spuraBeadStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#D97706" />
                    <stop offset="60%" stopColor="#EA580C" />
                    <stop offset="100%" stopColor="#10B981" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid Lines */}
                {[0, 0.5, 1].map((frac, i) => {
                  const y = PAD_TOP + PLOT_H - frac * PLOT_H;
                  return (
                    <line
                      key={i}
                      x1={PAD_X}
                      y1={y}
                      x2={SVG_W - PAD_X}
                      y2={y}
                      stroke="currentColor"
                      className="text-stone-200 dark:text-white/10"
                      strokeDasharray={i === 0 ? undefined : '4 4'}
                      strokeWidth="1"
                    />
                  );
                })}

                {/* Smooth Shaded Area under Bead Curve */}
                <path d={areaPath} fill="url(#spuraBeadArea)" />

                {/* Smooth Connecting Spline Curve */}
                <path
                  d={linePath}
                  fill="none"
                  stroke="url(#spuraBeadStroke)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Vertical Guide Line at Hovered Bead */}
                {points[hoveredIdx] && (
                  <line
                    x1={points[hoveredIdx].x}
                    y1={PAD_TOP - 8}
                    x2={points[hoveredIdx].x}
                    y2={PAD_TOP + PLOT_H}
                    stroke="#F59E0B"
                    strokeWidth="1.5"
                    strokeDasharray="3 3"
                  />
                )}

                {/* Daily Interactive Beads */}
                {points.map((pt) => {
                  const isHovered = pt.idx === hoveredIdx;
                  const hasActivity = pt.day.score > 0;
                  const beadColor = pt.day.isToday
                    ? '#10B981'
                    : hasActivity
                    ? '#EA580C'
                    : '#94A3B8';

                  return (
                    <g
                      key={pt.day.dateKey}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(pt.idx)}
                      onFocus={() => setHoveredIdx(pt.idx)}
                      onClick={() => setHoveredIdx(pt.idx)}
                      tabIndex={0}
                      role="button"
                      aria-label={`${pt.day.fullLabel}: ${pt.day.solves} solved, ${pt.day.lessons} lessons, ${pt.day.minutes} minutes`}
                    >
                      {/* Large invisible hit target for effortless hovering */}
                      <rect
                        x={pt.x - PLOT_W / (GRAPH_DAYS * 2)}
                        y={0}
                        width={PLOT_W / GRAPH_DAYS}
                        height={SVG_H}
                        fill="transparent"
                      />

                      {/* Outer glow halo on active or hovered bead */}
                      {(isHovered || pt.day.isToday) && (
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 13 : 10}
                          fill={beadColor}
                          fillOpacity={isHovered ? 0.24 : 0.16}
                        />
                      )}

                      {/* The Bead itself */}
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 7.5 : hasActivity ? 5.5 : 4.5}
                        fill={isHovered ? beadColor : hasActivity ? beadColor : 'var(--bg-surface)'}
                        stroke={beadColor}
                        strokeWidth={isHovered ? 3 : 2.2}
                      />

                      {/* Inner white core dot on hovered/today bead */}
                      {(isHovered || pt.day.isToday) && (
                        <circle cx={pt.x} cy={pt.y} r={2.5} fill="#FFFFFF" />
                      )}

                      {/* Value label above hovered bead */}
                      {isHovered && (
                        <text
                          x={pt.x}
                          y={Math.max(14, pt.y - 14)}
                          textAnchor="middle"
                          className="fill-stone-900 dark:fill-white text-[11px] font-bold"
                        >
                          {metricMode === 'minutes' ? `${pt.val}m` : pt.val}
                        </text>
                      )}

                      {/* X-axis Day Label */}
                      <text
                        x={pt.x}
                        y={SVG_H - 12}
                        textAnchor="middle"
                        className={`text-[10.5px] ${
                          isHovered || pt.day.isToday
                            ? 'fill-amber-600 dark:fill-amber-400 font-bold'
                            : 'fill-stone-500 dark:fill-slate-400 font-medium'
                        }`}
                      >
                        {pt.day.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </section>

          {/* Quick Inline Visualizer Launcher + Topic Mastery Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Inline Visualizer Quick Launcher (Opens right here on Dashboard!) */}
            <section className="card-calm rounded-2xl p-6" aria-label="Quick launch inline visualizer">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    Zero-Redirect Interactive Lab
                  </span>
                  <h3 className="text-[17px] font-bold text-stone-900 dark:text-white">
                    Open Visualizer Right Here
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('visualizer')}
                  className="rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-stone-950 transition-colors"
                >
                  Expand All 11 Labs →
                </button>
              </div>
              <p className="mt-1 text-xs text-stone-500 dark:text-slate-400">
                Click any data structure below to launch and step through it directly on your dashboard.
              </p>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {VISUALIZERS.slice(0, 6).map((v) => (
                  <button
                    key={v.slug}
                    type="button"
                    onClick={() => openInlineVisualizer(v.slug)}
                    className="group flex items-center gap-2.5 rounded-xl border border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-[#161B24]/70 p-2.5 text-left hover:border-amber-500 transition-all"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 group-hover:bg-amber-500 group-hover:text-stone-950 transition-colors">
                      <VisualizerGlyph slug={v.slug} className="h-4 w-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 dark:text-white truncate">
                        {v.title}
                      </div>
                      <div className="text-[10px] text-stone-500 dark:text-slate-400 truncate">
                        {v.topic}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Topic-by-Topic Mastery Bars */}
            <section className="card-calm rounded-2xl p-6" aria-label="Topic mastery">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Curriculum Mastery
                  </span>
                  <h3 className="text-[17px] font-bold text-stone-900 dark:text-white">
                    Topic Completion Breakdown
                  </h3>
                </div>
                <Link
                  href="/my/curriculum"
                  className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  Open Syllabus →
                </Link>
              </div>

              {progress.length === 0 ? (
                <p className="mt-4 text-sm text-stone-500 dark:text-slate-400">
                  Complete your first lesson to see topic mastery bars here.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {progress.slice(0, 5).map((p) => {
                    const topicPct =
                      p.totalLessons > 0
                        ? Math.round((p.completedLessons / p.totalLessons) * 100)
                        : 0;
                    return (
                      <div key={p.topic}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-stone-800 dark:text-stone-200 truncate">
                            {p.topic}
                          </span>
                          <span className="text-stone-500 dark:text-slate-400 tabular-nums">
                            {p.completedLessons}/{p.totalLessons} ({topicPct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all"
                            style={{ width: `${topicPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ================= TAB 2: INLINE DSA VISUALIZER STUDIO (NO REDIRECT!) ================= */}
      {activeTab === 'visualizer' && (
        <section
          className="card-calm rounded-2xl p-4 sm:p-6"
          aria-label="Inline algorithm visualizer studio"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 dark:border-white/10 pb-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                Embedded Dashboard Visualizer
              </span>
              <h2 className="text-lg font-bold text-stone-900 dark:text-white">
                Interactive Algorithm &amp; Data Structure Lab
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/coding"
                className="rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-500 hover:text-stone-950 transition-colors"
              >
                Open Code Compiler →
              </Link>
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="rounded-xl border border-stone-200 dark:border-white/10 px-3 py-1.5 text-xs font-semibold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                ← Back to Bead Graph
              </button>
            </div>
          </div>

          <VisualizerStudio initialSlug={visualizerSlug} embedded />
        </section>
      )}

      {/* ================= TAB 3: NOTIFICATIONS, ANNOUNCEMENTS & LIVE CLASSES ================= */}
      {activeTab === 'updates' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Direct Notifications Panel */}
          <section className="card-calm rounded-2xl p-6" aria-label="Notifications">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-[17px] font-bold text-stone-900 dark:text-white">
                  Notifications {unreadCount > 0 ? `(${unreadCount} unread)` : ''}
                </h2>
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  Direct alerts on your submissions, batch enrollments, and live sessions.
                </p>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="rounded-xl border border-stone-200 dark:border-white/10 px-3 py-1.5 text-xs font-semibold text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
                >
                  Mark all read
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-sm text-stone-500 dark:text-slate-400 py-4">
                You&apos;re all caught up — no notifications right now.
              </p>
            ) : (
              <ul className="divide-y divide-stone-100 dark:divide-white/10">
                {notifications.slice(0, 8).map((n) => {
                  const isUnread = !n.readAt;
                  return (
                    <li key={n.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {isUnread && (
                            <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
                          )}
                          <p className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                            {n.title}
                          </p>
                        </div>
                        <p className="mt-0.5 text-xs text-stone-600 dark:text-slate-300 leading-relaxed">
                          {n.body}
                        </p>
                        <p className="mt-1 text-[11px] text-stone-400">
                          {formatDateTime(n.createdAt)}
                        </p>
                      </div>
                      {isUnread && (
                        <button
                          type="button"
                          disabled={markingNotifId === n.id}
                          onClick={() => handleMarkNotificationRead(n.id)}
                          className="shrink-0 rounded-lg border border-stone-200 dark:border-white/10 px-2.5 py-1 text-[11px] font-semibold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/10"
                        >
                          Mark read
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Cohort Announcements & Upcoming Live Sessions */}
          <div className="space-y-6">
            <section className="card-calm rounded-2xl p-6" aria-label="Cohort announcements">
              <h2 className="text-[17px] font-bold text-stone-900 dark:text-white mb-3">
                Cohort Announcements
              </h2>
              {announcements.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-slate-400">
                  No cohort announcements posted yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {announcements.slice(0, 5).map((a) => (
                    <li
                      key={a.id}
                      className="rounded-xl border border-stone-200/70 dark:border-white/10 p-3.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-stone-900 dark:text-white">
                          {a.title}
                        </p>
                        <span className="shrink-0 text-[11px] text-stone-400">
                          {formatDate(a.publishedAt)}
                        </span>
                      </div>
                      {a.body && (
                        <p className="mt-1 text-xs text-stone-600 dark:text-slate-300 leading-relaxed">
                          {a.body}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card-calm rounded-2xl p-6" aria-label="Upcoming live classes">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[17px] font-bold text-stone-900 dark:text-white">
                  Upcoming Live Classes
                </h2>
                <Link
                  href="/my/live"
                  className="text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  Open Live Room →
                </Link>
              </div>
              {live.length === 0 ? (
                <p className="text-sm text-stone-500 dark:text-slate-400">
                  No live sessions scheduled right now.
                </p>
              ) : (
                <ul className="divide-y divide-stone-100 dark:divide-white/10">
                  {live.slice(0, 4).map((c) => (
                    <li key={c.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 dark:text-white truncate">
                          {c.title}
                        </p>
                        <p className="text-xs text-stone-500 dark:text-slate-400 truncate">
                          {c.batchName ?? c.courseTitle} · {formatDateTime(c.scheduledAt)}
                        </p>
                      </div>
                      <Link
                        href="/my/live"
                        className="shrink-0 rounded-xl bg-amber-500 hover:bg-amber-400 px-3 py-1.5 text-xs font-bold text-stone-950"
                      >
                        Join
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
