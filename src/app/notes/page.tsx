'use client';

import Link from 'next/link';
import { useVisualLang } from '@/lib/visual-lang';

interface CheatSheet {
  id: string;
  tag: string;
  title: string;
  enTip: string;
  tenglishTip: string;
  code: string;
  visualizeSlug: string;
}

const SHEETS: CheatSheet[] = [
  {
    id: 'collections',
    tag: 'JAVA 21 CORE',
    title: 'Java 21 Collections & Time Complexity',
    enTip: 'Always pick ArrayDeque over Stack (faster, no legacy synchronization) and HashMap for O(1) frequency/index lookups.',
    tenglishTip: 'Stack badulu ArrayDeque vadandi (fast ga untundi), frequency/pair lookups ki eppudu HashMap O(1) vadandi.',
    visualizeSlug: 'big-o',
    code: `List<Integer> list = new ArrayList<>();          // O(1) add/get
Map<Integer, Integer> map = new HashMap<>();      // O(1) get/put/containsKey
Set<Integer> set = new HashSet<>();               // O(1) add/contains
Deque<Integer> stack = new ArrayDeque<>();        // push/pop/peek O(1)
Queue<Integer> queue = new ArrayDeque<>();        // offer/poll/peek O(1)
PriorityQueue<Integer> minHeap = new PriorityQueue<>(); // O(log n)
PriorityQueue<Integer> maxHeap = new PriorityQueue<>((a, b) -> b - a);`,
  },
  {
    id: 'big-o',
    tag: 'INTERVIEW RULE',
    title: 'Input Constraint → Target Algorithm Cheat Table',
    enTip: 'Read constraints BEFORE writing a single line of code! If n ≤ 10^5, an O(n²) nested loop will ALWAYS TLE.',
    tenglishTip: 'Code rayaka munde constraints chudandi! n ≤ 10^5 unte O(n²) nested loop pakka TLE vastundi — O(n) leda O(n log n) think cheyyali.',
    visualizeSlug: 'big-o',
    code: `n <= 20       -> O(2^n) / O(n!)  Backtracking, Subsets, N-Queens
n <= 500      -> O(n^3)          Floyd-Warshall, 3D DP
n <= 2,000    -> O(n^2)          2D DP, Nested Loops
n <= 10^5     -> O(n log n)      Sorting, Binary Search, Heaps, Trees
n <= 10^6     -> O(n)            Two Pointers, Sliding Window, HashMap
n <= 10^18    -> O(log n) / O(1) Binary Search on Answer, Math`,
  },
  {
    id: 'sliding-window',
    tag: 'ARRAYS · O(n)',
    title: 'Variable Sliding Window Java 21 Template',
    enTip: 'Expand right every step, shrink left only while the window breaks the rule, and update your best answer.',
    tenglishTip: 'Right pointer ni munduki jaruputhu, condition break ainappudu matrame left pointer ni shrink cheyyandi — O(n) lo aipothundi!',
    visualizeSlug: 'sliding-window',
    code: `int left = 0, best = 0;
Map<Character, Integer> freq = new HashMap<>();
for (int right = 0; right < s.length(); right++) {
    char c = s.charAt(right);
    freq.put(c, freq.getOrDefault(c, 0) + 1);
    while (freq.get(c) > 1) { // shrink until valid
        char out = s.charAt(left++);
        freq.put(out, freq.get(out) - 1);
    }
    best = Math.max(best, right - left + 1);
}`,
  },
  {
    id: 'binary-search',
    tag: 'SEARCHING · O(log n)',
    title: 'Zero-Bug Binary Search Template',
    enTip: 'Always use s <= e and s + (e - s) / 2 to avoid integer overflow and off-by-one infinite loops.',
    tenglishTip: 'Eppudu s <= e mariyu mid = s + (e - s) / 2 vadandi — infinite loop & overflow problems asalu ravu.',
    visualizeSlug: 'binary-search',
    code: `int s = 0, e = nums.length - 1;
while (s <= e) {
    int mid = s + (e - s) / 2;
    if (nums[mid] == target) return mid;
    else if (nums[mid] < target) s = mid + 1;
    else e = mid - 1;
}
return -1;`,
  },
  {
    id: 'trees',
    tag: 'TREES · BFS/DFS',
    title: 'Binary Tree Level-Order (BFS Queue) Template',
    enTip: 'Capture int size = q.size() at the start of every loop so you process exactly one full tree level at a time.',
    tenglishTip: 'Prathi level mundu int size = q.size() freeze cheyyandi — appude okkokka level clean ga separate avutundi.',
    visualizeSlug: 'binary-search-trees',
    code: `Queue<TreeNode> q = new ArrayDeque<>();
if (root != null) q.offer(root);
while (!q.isEmpty()) {
    int size = q.size();
    for (int i = 0; i < size; i++) {
        TreeNode curr = q.poll();
        if (curr.left != null) q.offer(curr.left);
        if (curr.right != null) q.offer(curr.right);
    }
}`,
  },
  {
    id: 'dp',
    tag: 'DYNAMIC PROGRAMMING',
    title: '1D & 2D DP Tabulation Framework',
    enTip: 'Define dp[i] in plain words first, fill base cases, write the recurrence transition, then optimize space.',
    tenglishTip: 'First dp[i] ante ento simple ga define chesukondi, base cases fill chesi, previous cells nundi kotha cell calculate cheyyandi.',
    visualizeSlug: 'dynamic-programming',
    code: `// Climbing Stairs / Fibonacci Pattern — O(n) time, O(n) space
int[] dp = new int[n + 1];
dp[0] = 1; dp[1] = 1;
for (int i = 2; i <= n; i++) {
    dp[i] = dp[i - 1] + dp[i - 2];
}
return dp[n];`,
  },
];

export default function NotesCheatsheetsPage() {
  const [lang, setLang] = useVisualLang();

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-stone-200 dark:border-white/10">
        <div>
          <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
            Free Revision Handbook
          </span>
          <h1 className="mt-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-stone-950 dark:text-white">
            Java 21 DSA Cheatsheets &amp; Pattern Notes
          </h1>
          <p className="mt-1.5 text-sm text-stone-600 dark:text-slate-400">
            Clean, interview-ready Java 21 templates with zero-jargon mentor tips in English &amp; Tenglish.
          </p>
        </div>

        <div className="print:hidden flex items-center gap-2">
          <div
            role="group"
            aria-label="Tip language"
            className="inline-flex rounded-xl border border-stone-200 dark:border-white/15 bg-stone-100 dark:bg-[#0D1117] p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                lang === 'en' ? 'bg-amber-500 text-stone-950' : 'text-stone-600 dark:text-slate-400'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLang('tenglish')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                lang === 'tenglish' ? 'bg-amber-500 text-stone-950' : 'text-stone-600 dark:text-slate-400'
              }`}
            >
              Tenglish
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0D1117] text-xs font-bold text-stone-900 dark:text-white hover:border-amber-500 transition-colors"
          >
            ⬇ Print / Save PDF
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {SHEETS.map((sheet) => (
          <article
            key={sheet.id}
            id={sheet.id}
            className="overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-sm flex flex-col"
          >
            <div className="p-5 pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  {sheet.tag}
                </span>
                <Link
                  href={`/visualize?tab=${sheet.visualizeSlug}`}
                  className="print:hidden text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline"
                >
                  Visualize 2.5D →
                </Link>
              </div>
              <h2 className="mt-2 text-lg font-bold text-stone-950 dark:text-white">
                {sheet.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
                <strong className="text-amber-700 dark:text-amber-400">
                  {lang === 'tenglish' ? 'Mentor Tip (Tenglish): ' : 'Key Rule: '}
                </strong>
                {lang === 'tenglish' ? sheet.tenglishTip : sheet.enTip}
              </p>
            </div>

            <pre className="mt-auto overflow-x-auto border-t border-stone-200/80 dark:border-white/10 bg-[#0B1120] p-4 font-mono text-[12px] leading-relaxed text-slate-100">
              <code>{sheet.code}</code>
            </pre>
          </article>
        ))}
      </div>
    </main>
  );
}
