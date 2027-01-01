'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ALL_VISUAL_LESSONS } from '@/lib/visualizers/lessons';

interface PaletteItem {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  category: 'Page' | 'Visual Lab' | 'Cheatsheet';
}

const STATIC_ITEMS: PaletteItem[] = [
  { id: 'p-dash', title: 'Student Dashboard', subtitle: 'Progress, streaks, POTD & live classes', href: '/my', category: 'Page' },
  { id: 'p-courses', title: 'Batch 2.0 Courses', subtitle: '16-week Java 21 syllabus & Razorpay plans', href: '/courses', category: 'Page' },
  { id: 'p-coding', title: 'Java 21 Live Compiler', subtitle: 'Run & animate code with Stack/Heap + DP tables', href: '/coding', category: 'Page' },
  { id: 'p-bank', title: '480+ Company OA Sheet', subtitle: 'Curated interview problems & revision bookmarks', href: '/bank', category: 'Page' },
  { id: 'p-contests', title: 'Weekly Coding Contests', subtitle: 'Timed OA simulations & live leaderboard', href: '/contests', category: 'Page' },
  { id: 'p-notes', title: 'Java 21 DSA Cheatsheets', subtitle: 'Printable templates & Big-O rules (EN + Tenglish)', href: '/notes', category: 'Cheatsheet' },
  { id: 'p-cert', title: 'Official SPURA Certificate', subtitle: 'Download PDF & add credential to LinkedIn', href: '/my/certificate', category: 'Page' },
  { id: 'p-rec', title: 'Live & 1080p HD Recordings', subtitle: 'Watch upcoming classes & past replays', href: '/my/live', category: 'Page' },
  { id: 'p-orders', title: 'Orders & GST Invoices', subtitle: 'Billing history & payment receipts', href: '/my/orders', category: 'Page' },
  { id: 'p-settings', title: 'Account Settings', subtitle: 'Profile, password binding & security', href: '/my/settings', category: 'Page' },
  { id: 'n-col', title: 'Java 21 Collections Cheatsheet', subtitle: 'HashMap, PriorityQueue, ArrayDeque, TreeMap', href: '/notes#collections', category: 'Cheatsheet' },
  { id: 'n-bigo', title: 'Big-O & Constraints Mapping', subtitle: 'Map n ≤ 10^5, 10^3, 20 to exact algorithms', href: '/notes#big-o', category: 'Cheatsheet' },
  { id: 'n-sw', title: 'Sliding Window & Two Pointers Template', subtitle: 'Reusable Java 21 O(n) pattern code', href: '/notes#sliding-window', category: 'Cheatsheet' },
  { id: 'n-bs', title: 'Binary Search on Answer Template', subtitle: 'Zero-bug lo <= hi & overflow-safe mid', href: '/notes#binary-search', category: 'Cheatsheet' },
  { id: 'n-dp', title: 'Recursion → Memo → DP Framework', subtitle: '1D & 2D Dynamic Programming checklist', href: '/notes#dp', category: 'Cheatsheet' },
];

export default function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const allItems = useMemo<PaletteItem[]>(() => {
    const lessons: PaletteItem[] = ALL_VISUAL_LESSONS.map((l) => ({
      id: `v-${l.slug}`,
      title: l.title,
      subtitle: `Ch ${l.chapterNo} · ${l.chapterTitle} · ${l.timeComplexity}`,
      href: `/visualize?tab=${l.slug}`,
      category: 'Visual Lab',
    }));
    return [...STATIC_ITEMS, ...lessons];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems.slice(0, 10);
    return allItems
      .filter((item) => {
        const hay = `${item.title} ${item.subtitle} ${item.category}`.toLowerCase();
        const initials = item.title
          .split(/\s+/)
          .map((w) => w[0]?.toLowerCase() ?? '')
          .join('');
        return hay.includes(q) || initials.includes(q);
      })
      .slice(0, 12);
  }, [allItems, query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const navigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Quick search (Cmd+K)"
        className="hidden sm:inline-flex items-center gap-2 h-9 px-3 rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-white/[0.04] text-xs text-stone-500 dark:text-slate-400 hover:border-amber-500/50 hover:text-stone-900 dark:hover:text-white transition-colors"
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <span className="hidden md:inline">Search labs, notes…</span>
        <kbd className="rounded border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0D1117] px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-600 dark:text-slate-300">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick search"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-stone-200 dark:border-white/15 bg-white dark:bg-[#0D1117] shadow-2xl">
            <div className="flex items-center gap-2.5 border-b border-stone-200 dark:border-white/10 px-4 py-3">
              <svg className="w-4 h-4 text-amber-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIdx(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setActiveIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter' && filtered[activeIdx]) {
                    e.preventDefault();
                    navigate(filtered[activeIdx].href);
                  }
                }}
                placeholder="Jump to BST, Sliding Window, DP, Cheatsheets, Compiler…"
                className="w-full bg-transparent text-sm text-stone-950 dark:text-white placeholder:text-stone-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md border border-stone-200 dark:border-white/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-500 hover:text-stone-900 dark:hover:text-white"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-stone-500 dark:text-slate-400">
                  No matches for &ldquo;{query}&rdquo;
                </div>
              ) : (
                filtered.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => navigate(item.href)}
                    className={`w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      idx === activeIdx
                        ? 'bg-amber-500/15 text-stone-950 dark:text-white'
                        : 'text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{item.title}</p>
                      <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#070B14] px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                      {item.category}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="border-t border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-[#080B10] px-4 py-2 flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400">
              <span>↑↓ Navigate · ↵ Open</span>
              <span>SPURA Quick Jump</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
