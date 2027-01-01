'use client';

import { useState } from 'react';

interface SyllabusWeek {
  week: string;
  title: string;
  meta: string;
  topics: string[];
}

const BATCH_2_SYLLABUS: SyllabusWeek[] = [
  {
    week: 'Weeks 1–2',
    title: 'Java 21 Foundations, Memory Model & Big-O Analysis',
    meta: '8 live sessions · 25 problems',
    topics: [
      'Stack vs Heap memory model, pass-by-value, references & GC basics',
      'Time & Space Complexity (Big-O, amortized analysis, constraints → algorithm mapping)',
      'Collections Framework mastery: ArrayList, HashMap, HashSet, PriorityQueue, ArrayDeque',
    ],
  },
  {
    week: 'Weeks 3–4',
    title: 'Arrays, Two Pointers, Sliding Window & Prefix Sums',
    meta: '10 live sessions · 65 problems',
    topics: [
      'In-place array partitioning, Dutch National Flag, Kadane & Subarray invariants',
      'Fixed & Variable Sliding Window templates (Longest Substring, Minimum Window)',
      'Prefix Sum + HashMap patterns (Subarray Sum Equals K, 2D Range Queries)',
    ],
  },
  {
    week: 'Week 5',
    title: 'Binary Search on Answer & Sorting Patterns',
    meta: '6 live sessions · 40 problems',
    topics: [
      'Rotated sorted arrays, peak finding, lower/upper bound invariants',
      'Binary Search on Answer Space (Koko Eating Bananas, Ship Packages, Aggressive Cows)',
      'Merge Sort inversion counts, QuickSelect Kth element & Interval Merging',
    ],
  },
  {
    week: 'Weeks 6–7',
    title: 'Linked Lists, Stacks, Queues & Monotonic Patterns',
    meta: '10 live sessions · 60 problems',
    topics: [
      'Pointer reversal, Fast & Slow Floyd cycle detection, LRU Cache design',
      'Monotonic Stack & Deque (Next Greater Element, Largest Rectangle, Trapping Rain Water)',
      'Sliding Window Maximum & Expression Parsing',
    ],
  },
  {
    week: 'Weeks 8–9',
    title: 'Recursion, Call-Stack Trees & Backtracking',
    meta: '10 live sessions · 55 problems',
    topics: [
      'Visualizing recursion trees & live call-stack frames without memorizing code',
      'Subsets, Permutations, Combination Sum & Partitioning templates',
      'Grid Backtracking: N-Queens, Sudoku Solver & Word Search',
    ],
  },
  {
    week: 'Weeks 10–11',
    title: 'Binary Trees, BST, Heaps & Tries',
    meta: '12 live sessions · 70 problems',
    topics: [
      'DFS (Pre/In/Postorder) & BFS Level-Order traversal with Queue visualization',
      'Diameter, LCA, Balanced Trees, Views & BST insertion/deletion invariants',
      'Top-K Heap patterns, Median Finder & Prefix Trie autocomplete',
    ],
  },
  {
    week: 'Weeks 12–13',
    title: 'Graphs: BFS/DFS, Topological Sort, Dijkstra & MST',
    meta: '12 live sessions · 65 problems',
    topics: [
      'Connected components, Islands, Bipartite check & Multi-source BFS',
      'Cycle detection (Directed/Undirected) & Kahn Topological Sort',
      'Shortest Paths (Dijkstra, Bellman-Ford) & Union-Find / Kruskal MST',
    ],
  },
  {
    week: 'Weeks 14–16',
    title: 'Dynamic Programming (1D/2D) & Placement OA Sprints',
    meta: '14 live sessions · 100+ problems',
    topics: [
      'Recursion → Memoization → Tabulation → Space Optimization framework',
      '0/1 Knapsack, Coin Change, LIS, LCS, Edit Distance & Grid DP',
      'Company-tagged OA simulations, timed weekly contests & mock interview reviews',
    ],
  },
];

const COURSE_FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'What language are the classes taught in?',
    a: 'All code and interview solutions are written in Java 21 (English). Live explanations, intuition, and memory walkthroughs are taught in clear Telugu + English so you never struggle with language barriers.',
  },
  {
    q: 'What is the difference between ₹2,399 (Full Cohort) and ₹750/month?',
    a: 'Both give you the exact same live classes, 2.5D Visual Lab, Java 21 compiler, 480+ company sheet, and weekly contests. ₹750 unlocks 1 full month of access; ₹2,399 (60% OFF) unlocks a full 12 months (1 year) including all 1080p HD recordings. You can also start with ₹750 and upgrade to ₹2,399 anytime.',
  },
  {
    q: 'What if I miss a live class?',
    a: 'Every live session is recorded in 1080p HD and uploaded to your My Classroom → Recordings dashboard right after class so you can revise anytime.',
  },
  {
    q: 'Do I need prior DSA experience before joining?',
    a: 'No! We start from Java 21 foundations, Stack vs Heap memory, and Big-O basics in Week 1, then step-by-step build up to Trees, Graphs, and Dynamic Programming.',
  },
  {
    q: 'How is SPURA different from watching free YouTube tutorials?',
    a: 'Instead of passive videos, you get live interactive doubt-clearing, our 14-chapter 2.5D Visual DSA Lab (with EN & Tenglish explanations), a live Java 21 diagrammatic compiler that animates your own code, 480+ curated company problems, and weekly timed contests.',
  },
  {
    q: 'What is your refund policy?',
    a: 'We offer a transparent 7-day refund policy. For any billing or refund questions, reach us directly at noreply@spura.co.in.',
  },
];

export function CourseSyllabusAccordion() {
  const [openSet, setOpenSet] = useState<Record<number, boolean>>({ 0: true, 1: true });

  const allOpen = BATCH_2_SYLLABUS.every((_, idx) => Boolean(openSet[idx]));

  const toggleAll = () => {
    if (allOpen) {
      setOpenSet({});
    } else {
      const next: Record<number, boolean> = {};
      BATCH_2_SYLLABUS.forEach((_, idx) => {
        next[idx] = true;
      });
      setOpenSet(next);
    }
  };

  return (
    <section aria-label="Course curriculum" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-stone-950 dark:text-white">
            Course Curriculum
          </h2>
          <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">
            8 modules · 16 weeks · 100+ live hours · 480+ curated problems
          </p>
        </div>
        <button
          type="button"
          onClick={toggleAll}
          className="text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
        >
          {allOpen ? 'Collapse all sections' : 'Expand all sections'}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] divide-y divide-stone-200/80 dark:divide-white/10">
        {BATCH_2_SYLLABUS.map((mod, idx) => {
          const isOpen = Boolean(openSet[idx]);
          return (
            <div key={mod.week}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenSet((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-stone-50 dark:hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    aria-hidden="true"
                    className="text-xs font-bold text-amber-600 dark:text-amber-400 w-4 shrink-0"
                  >
                    {isOpen ? '▾' : '▸'}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                        {mod.week}
                      </span>
                      <span className="text-sm font-bold text-stone-900 dark:text-white">
                        {mod.title}
                      </span>
                    </div>
                  </div>
                </div>
                <span className="hidden sm:inline-block shrink-0 text-xs font-medium text-stone-500 dark:text-slate-400">
                  {mod.meta}
                </span>
              </button>

              {isOpen && (
                <ul className="px-5 pb-4 pt-1 ml-6 space-y-2 text-[13px] text-stone-600 dark:text-slate-300">
                  {mod.topics.map((topic) => (
                    <li key={topic} className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-emerald-500 font-bold mt-0.5">
                        ✓
                      </span>
                      <span>{topic}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function CourseFaqAccordion() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section aria-label="Frequently asked questions" className="space-y-3">
      <h2 className="text-xl font-bold tracking-tight text-stone-950 dark:text-white">
        Frequently Asked Questions
      </h2>
      <div className="overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] divide-y divide-stone-200/80 dark:divide-white/10">
        {COURSE_FAQS.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-4 px-4 py-3.5 text-left hover:bg-stone-50 dark:hover:bg-white/[0.03] transition-colors"
              >
                <span className="text-sm font-semibold text-stone-900 dark:text-white">
                  {item.q}
                </span>
                <span
                  aria-hidden="true"
                  className="text-sm font-bold text-amber-600 dark:text-amber-400 shrink-0"
                >
                  {isOpen ? '−' : '+'}
                </span>
              </button>
              {isOpen && (
                <p className="px-4 pb-4 text-[13.5px] leading-relaxed text-stone-600 dark:text-slate-300">
                  {item.a}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
