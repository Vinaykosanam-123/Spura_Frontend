'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ALL_VISUAL_LESSONS,
  VISUAL_CHAPTERS,
  findVisualLesson,
  type VisualLesson,
} from '@/lib/visualizers/lessons';
import { IsoScene } from '@/components/iso-engine/IsoPrimitives';
import { IsoCodeCard } from '@/components/iso-engine/IsoCodeCard';
import { useVisualLang } from '@/lib/visual-lang';
import { getTenglishNarrative } from '@/lib/visualizers/tenglish-copy';

const PROGRESS_STORAGE_KEY = 'spura:visual-lessons-completed:v1';

function loadCompletedSlugs(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveCompletedSlugs(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // Ignore storage quota errors
  }
}

function MiniIsoStairIcon() {
  return (
    <svg
      width="40"
      height="32"
      viewBox="0 0 44 36"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <polygon points="6,24 14,20 22,24 14,28" fill="#FEF3C7" stroke="#1C1917" strokeWidth="1.2" />
      <polygon points="6,24 14,28 14,33 6,29" fill="#292524" stroke="#1C1917" strokeWidth="1.2" />
      <polygon points="14,28 22,24 22,29 14,33" fill="#D97706" stroke="#1C1917" strokeWidth="1.2" />

      <polygon points="16,17 24,13 32,17 24,21" fill="#FEF3C7" stroke="#1C1917" strokeWidth="1.2" />
      <polygon points="16,17 24,21 24,29 16,25" fill="#292524" stroke="#1C1917" strokeWidth="1.2" />
      <polygon points="24,21 32,17 32,25 24,29" fill="#EA580C" stroke="#1C1917" strokeWidth="1.2" />

      <polygon points="26,10 34,6 42,10 34,14" fill="#FDE68A" stroke="#1C1917" strokeWidth="1.2" />
      <polygon points="26,10 34,14 34,25 26,21" fill="#292524" stroke="#1C1917" strokeWidth="1.2" />
      <polygon points="34,14 42,10 42,21 34,25" fill="#F59E0B" stroke="#1C1917" strokeWidth="1.2" />
    </svg>
  );
}

export default function VisualizerStudio({
  initialSlug = 'big-o',
  embedded = false,
}: {
  initialSlug?: string;
  embedded?: boolean;
}) {
  const resolvedInitial = findVisualLesson(initialSlug) ?? ALL_VISUAL_LESSONS[0];

  const [activeSlug, setActiveSlug] = useState<string>(resolvedInitial.slug);
  const [prevInitialSlug, setPrevInitialSlug] = useState<string>(initialSlug);
  const [stepIdx, setStepIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [lang, setLang] = useVisualLang();
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>(() => ({
    [resolvedInitial.chapterNo]: true,
    '01': true,
    '02': true,
    '06': true,
  }));
  const [completed, setCompleted] = useState<string[]>(() => loadCompletedSlugs());

  if (prevInitialSlug !== initialSlug) {
    setPrevInitialSlug(initialSlug);
    const nextLesson = findVisualLesson(initialSlug) ?? ALL_VISUAL_LESSONS[0];
    setActiveSlug(nextLesson.slug);
    setStepIdx(0);
    setOpenChapters((prev) => ({ ...prev, [nextLesson.chapterNo]: true }));
  }

  const lesson: VisualLesson = useMemo(
    () => findVisualLesson(activeSlug) ?? ALL_VISUAL_LESSONS[0],
    [activeSlug],
  );

  const safeStepIdx = Math.min(stepIdx, lesson.steps.length - 1);
  const step = lesson.steps[safeStepIdx] ?? lesson.steps[0];
  const isFinalStep = safeStepIdx === lesson.steps.length - 1;

  const lessonIndexInAll = ALL_VISUAL_LESSONS.findIndex((l) => l.slug === lesson.slug);
  const nextLesson: VisualLesson | null =
    lessonIndexInAll >= 0 && lessonIndexInAll + 1 < ALL_VISUAL_LESSONS.length
      ? ALL_VISUAL_LESSONS[lessonIndexInAll + 1]
      : null;

  const chapterGroup = VISUAL_CHAPTERS.find((c) => c.chapterNo === lesson.chapterNo);
  const indexInChapter =
    (chapterGroup?.lessons.findIndex((l) => l.slug === lesson.slug) ?? 0) + 1;
  const totalInChapter = chapterGroup?.lessons.length ?? 1;

  const markCompleted = useCallback((slug: string) => {
    setCompleted((prev) => {
      if (prev.includes(slug)) return prev;
      const next = [...prev, slug];
      saveCompletedSlugs(next);
      return next;
    });
  }, []);

  const selectLesson = useCallback(
    (slug: string) => {
      const target = findVisualLesson(slug);
      if (!target) return;
      setActiveSlug(target.slug);
      setStepIdx(0);
      setDrawerOpen(false);
      setOpenChapters((prev) => ({ ...prev, [target.chapterNo]: true }));
      if (!embedded && typeof window !== 'undefined') {
        window.history.replaceState(null, '', `/visualize?tab=${target.slug}`);
      }
    },
    [embedded],
  );

  const goToStep = useCallback(
    (idx: number) => {
      const clamped = Math.max(0, Math.min(lesson.steps.length - 1, idx));
      setStepIdx(clamped);
      if (clamped === lesson.steps.length - 1) {
        markCompleted(lesson.slug);
      }
    },
    [lesson.slug, lesson.steps.length, markCompleted],
  );

  // Auto-Play step animation (1.8s per step)
  useEffect(() => {
    if (!isPlaying) return;
    if (safeStepIdx >= lesson.steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      goToStep(safeStepIdx + 1);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [isPlaying, safeStepIdx, lesson.steps.length, goToStep]);

  // Keyboard ← / → step navigation (ignored when typing inside inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (safeStepIdx < lesson.steps.length - 1) {
          goToStep(safeStepIdx + 1);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (safeStepIdx > 0) {
          goToStep(safeStepIdx - 1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goToStep, lesson.steps.length, safeStepIdx]);

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return VISUAL_CHAPTERS;
    return VISUAL_CHAPTERS.map((ch) => ({
      ...ch,
      lessons: ch.lessons.filter((l) => {
        const haystack = [
          l.title,
          l.chapterTitle,
          l.tagline,
          l.slug,
          ...(l.legacyAliases ?? []),
        ]
          .join(' ')
          .toLowerCase();
        // Match direct substring or acronym initials (e.g. "bst" -> "Binary Search Trees", "mst" -> "Minimum Spanning Trees")
        const initials = l.title
          .split(/\s+/)
          .map((w) => w[0]?.toLowerCase() ?? '')
          .join('');
        return haystack.includes(q) || initials.includes(q);
      }),
    })).filter((ch) => ch.lessons.length > 0);
  }, [searchQuery]);

  const completedCount = completed.filter((s) =>
    ALL_VISUAL_LESSONS.some((l) => l.slug === s),
  ).length;

  const renderCurriculumTree = () => (
    <div className="flex h-full flex-col">
      <div className="p-3 border-b border-stone-200/80 dark:border-white/10">
        <label htmlFor="vis-lesson-search" className="sr-only">
          Search topics and algorithms
        </label>
        <input
          id="vis-lesson-search"
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search 14 chapters, topics…"
          className="w-full h-9 px-3 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-[#070A0F] text-xs text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500"
        />
      </div>

      <nav
        aria-label="Visual DSA Curriculum"
        className="flex-1 overflow-y-auto p-2.5 space-y-1.5 max-h-[620px]"
      >
        {filteredChapters.length === 0 && (
          <div className="px-3 py-8 text-center">
            <p className="text-xs font-medium text-stone-500 dark:text-slate-400">
              No lessons match &ldquo;{searchQuery.trim()}&rdquo;
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-2.5 inline-flex items-center rounded-lg border border-stone-300 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              Clear search
            </button>
          </div>
        )}
        {filteredChapters.map((ch) => {
          const isOpen = Boolean(searchQuery.trim()) || Boolean(openChapters[ch.chapterNo]);
          const hasActive = ch.lessons.some((l) => l.slug === lesson.slug);

          return (
            <div
              key={ch.chapterNo}
              className="rounded-xl border border-transparent bg-transparent"
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() =>
                  setOpenChapters((prev) => ({
                    ...prev,
                    [ch.chapterNo]: !prev[ch.chapterNo],
                  }))
                }
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs font-semibold transition-colors ${
                  hasActive
                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300'
                    : 'text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/[0.04]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex h-5 w-6 shrink-0 items-center justify-center rounded-md bg-stone-200/80 dark:bg-white/10 font-mono text-[10px] font-bold text-stone-700 dark:text-slate-300">
                    {ch.chapterNo}
                  </span>
                  <span className="truncate">{ch.chapterTitle}</span>
                </span>
                <span className="text-[10px] text-stone-400 dark:text-slate-500 shrink-0">
                  {isOpen ? '▾' : '▸'}
                </span>
              </button>

              {isOpen && (
                <ul className="mt-1 ml-3 pl-2.5 border-l border-stone-200 dark:border-white/10 space-y-0.5">
                  {ch.lessons.map((item) => {
                    const active = item.slug === lesson.slug;
                    const isDone = completed.includes(item.slug);
                    return (
                      <li key={item.slug}>
                        <button
                          type="button"
                          onClick={() => selectLesson(item.slug)}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left text-xs transition-colors ${
                            active
                              ? 'bg-amber-500 text-stone-950 font-bold shadow-sm'
                              : 'text-stone-600 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/[0.04]'
                          }`}
                        >
                          <span className="truncate">{item.title}</span>
                          {isDone && (
                            <span
                              title="Completed"
                              className={`shrink-0 text-[11px] font-bold ${
                                active ? 'text-stone-950' : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              ✓
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-stone-200/80 dark:border-white/10 bg-stone-50/70 dark:bg-[#080B10]">
        <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600 dark:text-slate-400 mb-1.5">
          <span>Course Progress</span>
          <span className="font-mono text-stone-900 dark:text-amber-300">
            {completedCount} / {ALL_VISUAL_LESSONS.length}
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-amber-500 transition-all duration-300"
            style={{
              width: `${Math.min(
                100,
                Math.round((completedCount / Math.max(1, ALL_VISUAL_LESSONS.length)) * 100),
              )}%`,
            }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className={embedded ? 'w-full' : 'mx-auto w-full max-w-[1440px] px-3 py-5 sm:px-6 sm:py-7'}>
      {/* Top Studio Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="xl:hidden inline-flex h-9 items-center gap-2 rounded-xl border border-stone-300 dark:border-white/15 px-3 text-xs font-semibold text-stone-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-white/5"
          >
            <span>☰ Chapters</span>
            <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
              14
            </span>
          </button>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-stone-950">
              SPURA Visual Lab
            </span>
            <span className="hidden sm:inline-block text-xs font-medium text-stone-500 dark:text-slate-400">
              14 Chapters · {ALL_VISUAL_LESSONS.length} Isometric Java 21 Walkthroughs
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#070A0F] px-3 py-1.5 text-xs font-medium text-stone-600 dark:text-slate-300">
            <span>Time:</span>
            <strong className="font-mono text-stone-950 dark:text-amber-300">
              {lesson.timeComplexity}
            </strong>
            <span className="mx-1 opacity-40">·</span>
            <span>Space:</span>
            <strong className="font-mono text-stone-950 dark:text-emerald-300">
              {lesson.spaceComplexity}
            </strong>
          </span>

          <Link
            href="/coding"
            className="inline-flex h-9 items-center rounded-xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500 hover:text-stone-950 px-3.5 text-xs font-bold text-amber-700 dark:text-amber-300 transition-colors"
          >
            Code &amp; Trace in Java 21 →
          </Link>
        </div>
      </div>

      {/* Collapsible Mobile/Tablet Curriculum Drawer */}
      {drawerOpen && (
        <div className="xl:hidden mb-4 rounded-2xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0D1117] overflow-hidden shadow-lg">
          {renderCurriculumTree()}
        </div>
      )}

      {/* 3-Column Editorial Desktop Layout: Left Tree · Center Isometric Stage · Right Story + Code + Metrics */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[256px_minmax(0,1fr)_370px] xl:items-start">
        {/* Column 1: Pinned 14-Chapter Curriculum Tree */}
        <aside className="hidden xl:block rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] overflow-hidden shadow-sm sticky top-20">
          {renderCurriculumTree()}
        </aside>

        {/* Column 2: Main Lesson Header + Isometric 2.5D Stage + Named Step Timeline */}
        <div className="space-y-4 min-w-0">
          <div className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-4 sm:p-6 shadow-sm">
            {/* Lesson Title + Chapter Badge + Isometric Stair Emblem */}
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight text-stone-950 dark:text-white">
                  {lesson.title}
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-stone-500 dark:text-slate-400">
                  {lesson.tagline}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="rounded-md bg-stone-900 dark:bg-amber-500 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white dark:text-stone-950">
                      {lesson.chapterNo}
                    </span>
                    <span className="text-xs font-bold text-stone-800 dark:text-slate-200">
                      {lesson.chapterTitle}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-500">
                    Lesson {indexInChapter} of {totalInChapter}
                  </p>
                </div>
                <MiniIsoStairIcon />
              </div>
            </div>

            {/* Centerpiece Isometric 2.5D Diagram Stage */}
            <IsoScene
              scene={{
                ...step.scene,
                ariaLabel: `${lesson.title} — Step ${safeStepIdx + 1}: ${step.title}`,
              }}
            />

            {/* Bottom "IN THIS LESSON" Named Step Timeline Bar */}
            <div className="mt-4 rounded-xl border border-stone-200/90 dark:border-white/10 bg-[#FAF9F5] dark:bg-[#080B10] px-3.5 py-3">
              <div className="mb-2.5 flex items-center justify-between text-[11px]">
                <span className="font-extrabold uppercase tracking-wider text-stone-700 dark:text-slate-300">
                  In This Lesson
                </span>
                <span className="font-medium text-stone-500 dark:text-slate-400">
                  Step {safeStepIdx + 1} of {lesson.steps.length}{' '}
                  <span className="hidden sm:inline text-stone-400 dark:text-slate-600">
                    (← → keys)
                  </span>
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeStepIdx === 0}
                  onClick={() => goToStep(safeStepIdx - 1)}
                  aria-label="Previous step"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-[#121722] text-xs font-bold text-stone-700 dark:text-slate-200 hover:border-amber-500 disabled:opacity-35 transition-colors"
                >
                  ‹
                </button>

                <div
                  role="tablist"
                  aria-label="Lesson steps"
                  className="flex-1 overflow-x-auto flex items-center justify-between gap-2 py-1"
                >
                  {lesson.steps.map((s, idx) => {
                    const isCurrent = idx === safeStepIdx;
                    const isPast = idx < safeStepIdx;
                    return (
                      <button
                        key={`${lesson.slug}-step-${idx}`}
                        type="button"
                        role="tab"
                        aria-selected={isCurrent}
                        onClick={() => goToStep(idx)}
                        className="group flex flex-col items-center gap-1 min-w-[74px] flex-1 text-center focus:outline-none"
                      >
                        <div className="flex items-center w-full justify-center relative">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold border-2 transition-all ${
                              isCurrent
                                ? 'bg-amber-600 border-amber-300 text-white scale-110 shadow-sm'
                                : isPast
                                  ? 'bg-amber-500/20 border-amber-500 text-amber-800 dark:text-amber-300'
                                  : 'bg-white dark:bg-[#121722] border-stone-300 dark:border-white/15 text-stone-500 dark:text-slate-400 group-hover:border-amber-400'
                            }`}
                          >
                            {idx + 1}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] leading-tight line-clamp-1 max-w-[120px] ${
                            isCurrent
                              ? 'font-bold text-stone-950 dark:text-white'
                              : 'font-medium text-stone-500 dark:text-slate-400'
                          }`}
                        >
                          {s.title}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={isFinalStep}
                  onClick={() => goToStep(safeStepIdx + 1)}
                  aria-label="Next step"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-stone-300 dark:border-white/15 bg-white dark:bg-[#121722] text-xs font-bold text-stone-700 dark:text-slate-200 hover:border-amber-500 disabled:opacity-35 transition-colors"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Column 3: Right Inspector Stack (1. Narrative Card · 2. Java 21 / Pseudocode Card · 3. Domain State Card) */}
        <aside className="space-y-4 xl:sticky xl:top-20">
          {/* Card 1: Narrative & Step Controls */}
          <section
            aria-live="polite"
            className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-5 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                Step {safeStepIdx + 1} / {lesson.steps.length}
              </span>
              <div className="flex items-center gap-1.5">
                <div
                  role="group"
                  aria-label="Explanation language"
                  className="inline-flex rounded-lg border border-stone-200 dark:border-white/10 bg-stone-100 dark:bg-[#070B14] p-0.5 text-[10.5px]"
                >
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                      lang === 'en'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('tenglish')}
                    className={`px-2 py-0.5 rounded-md font-bold transition-colors ${
                      lang === 'tenglish'
                        ? 'bg-amber-500 text-stone-950'
                        : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    Tenglish
                  </button>
                </div>
                <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  {step.phase}
                </span>
              </div>
            </div>

            <h2 className="mt-2 text-lg font-extrabold tracking-tight text-stone-950 dark:text-white">
              {step.title}
            </h2>

            <p className="mt-2 text-[13.5px] leading-relaxed text-stone-700 dark:text-slate-300">
              {lang === 'tenglish'
                ? getTenglishNarrative(lesson.slug, safeStepIdx, step.narrative, step.title)
                : step.narrative}
            </p>

            {step.insight && (
              <div className="mt-3.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs leading-relaxed text-stone-800 dark:text-amber-100/90">
                <span className="font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 mr-1.5">
                  {step.insight.kind}:
                </span>
                {step.insight.text}
              </div>
            )}

            <div className="mt-4 flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={safeStepIdx === 0}
                onClick={() => goToStep(safeStepIdx - 1)}
                className="h-10 px-3.5 shrink-0 whitespace-nowrap rounded-xl border border-stone-300 dark:border-white/15 bg-stone-50 dark:bg-[#121722] text-xs font-bold text-stone-800 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10 disabled:opacity-40 transition-colors"
              >
                ← Back
              </button>

              <button
                type="button"
                onClick={() => {
                  if (safeStepIdx >= lesson.steps.length - 1) {
                    goToStep(0);
                    setIsPlaying(true);
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                className={`h-10 px-3 shrink-0 whitespace-nowrap rounded-xl border text-xs font-bold transition-colors ${
                  isPlaying
                    ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-stone-300 dark:border-white/15 bg-stone-50 dark:bg-[#121722] text-stone-800 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10'
                }`}
              >
                {isPlaying ? '⏸ Pause' : '▶ Play'}
              </button>

              {!isFinalStep ? (
                <button
                  type="button"
                  onClick={() => goToStep(safeStepIdx + 1)}
                  className="flex-1 h-10 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold flex items-center justify-between gap-2 shadow-sm transition-colors"
                >
                  <span className="truncate">
                    Next: {lesson.steps[safeStepIdx + 1]?.title}
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              ) : nextLesson ? (
                <button
                  type="button"
                  onClick={() => {
                    markCompleted(lesson.slug);
                    selectLesson(nextLesson.slug);
                  }}
                  className="flex-1 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-between gap-2 shadow-sm transition-colors"
                >
                  <span className="truncate">Next lesson: {nextLesson.title}</span>
                  <span aria-hidden="true">→</span>
                </button>
              ) : (
                <Link
                  href="/coding"
                  onClick={() => markCompleted(lesson.slug)}
                  className="flex-1 h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
                >
                  Practice in Java 21 Compiler →
                </Link>
              )}
            </div>
          </section>

          {/* Card 2: Focus-Dimmed Java 21 & Pseudocode Synced Card */}
          <IsoCodeCard
            javaLines={lesson.javaLines}
            javaFocusLines={step.javaFocusLines}
            pseudoLines={lesson.pseudoLines}
            pseudoFocusLines={step.pseudoFocusLines}
            defaultTab="java"
          />

          {/* Card 3: SPURA Live Memory & Complexity Card */}
          <section
            aria-label="Live memory state and Big-O complexity"
            className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-700 dark:text-slate-300">
                Live Memory &amp; Big-O
              </h3>
              <span className="font-mono text-[10.5px] font-bold text-amber-700 dark:text-amber-400">
                {lesson.timeComplexity} · {lesson.spaceComplexity}
              </span>
            </div>
            <div className="space-y-2">
              {step.metrics.map((m) => (
                <div
                  key={m.label}
                  className={`flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-xs transition-colors ${
                    m.highlight
                      ? 'bg-amber-500/15 border border-amber-500/30 font-bold text-stone-950 dark:text-amber-100'
                      : 'bg-stone-50 dark:bg-[#080B10] border border-stone-200/70 dark:border-white/5 text-stone-600 dark:text-slate-300'
                  }`}
                >
                  <span>{m.label}</span>
                  <span
                    className={`rounded-lg px-2 py-0.5 font-mono text-xs font-extrabold ${
                      m.highlight
                        ? 'bg-amber-600 text-white'
                        : 'bg-stone-200/80 dark:bg-white/10 text-stone-900 dark:text-white'
                    }`}
                  >
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
