import Link from 'next/link';

type Variant = 'bank' | 'contests';

const FREE_PROBLEMS = [
  { slug: 'two-sum', title: 'Two Sum', topic: 'Arrays & Pointers', difficulty: 'Easy', companies: 'Google · Amazon · Apple' },
  { slug: 'binary-search', title: 'Binary Search', topic: 'Search Space Reduction', difficulty: 'Easy', companies: 'Microsoft · Meta' },
  { slug: 'reverse-linked-list', title: 'Reverse Linked List', topic: 'Linked Lists', difficulty: 'Easy', companies: 'Amazon · Uber' },
  { slug: 'invert-binary-tree', title: 'Invert Binary Tree', topic: 'Binary Trees', difficulty: 'Easy', companies: 'Google · Twitter' },
  { slug: 'valid-parentheses', title: 'Valid Parentheses', topic: 'Stacks', difficulty: 'Easy', companies: 'Meta · LinkedIn' },
];

const COMPANY_TRACKS = ['Google', 'Amazon', 'Microsoft', 'Meta', 'Uber', 'Flipkart', 'Adobe', 'Atlassian'];

const COPY: Record<Variant, { eyebrow: string; title: string; body: string; bullets: string[] }> = {
  bank: {
    eyebrow: '450+ Company OA Problem Sheet',
    title: 'The exact questions top companies ask — with a visual auto-judge.',
    body:
      'Batch 2.0 students unlock 450+ curated problems grouped by company and pattern, each with hidden test cases, a multi-language judge (C++, Java, Python, JS) and step-by-step memory visualizations.',
    bullets: [
      'Company-wise OA tracks & pattern-wise topic sheets',
      'Auto-judge with hidden test cases in 4 languages',
      'Solved/unsolved tracking, streaks & problem of the day',
    ],
  },
  contests: {
    eyebrow: 'Weekly Timed OA Contests',
    title: 'Practice real online assessments under a real clock.',
    body:
      'Every week Batch 2.0 students compete in timed, company-style OA simulations with a live leaderboard and visual editorials afterwards — so the actual OA day feels familiar.',
    bullets: [
      'Company-style timed OA simulations every week',
      'Live leaderboard & personal score history',
      'Post-contest visual editorials for every question',
    ],
  },
};

export default function EnrollmentPreview({
  variant,
  signedIn,
}: {
  variant: Variant;
  signedIn: boolean;
}) {
  const c = COPY[variant];
  return (
    <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-12">
      <section className="card-calm rounded-2xl p-6 sm:p-10">
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
          🔒 {c.eyebrow} · Batch 2.0
        </span>
        <h1 className="mt-4 text-[26px] sm:text-[32px] font-semibold tracking-tight leading-tight text-stone-900 dark:text-stone-50">
          {c.title}
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-stone-600 dark:text-stone-400">{c.body}</p>
        <ul className="mt-5 grid gap-2 sm:grid-cols-3">
          {c.bullets.map((b) => (
            <li
              key={b}
              className="flex items-start gap-2 rounded-xl border border-stone-200 dark:border-white/10 p-3 text-[13px] text-stone-700 dark:text-stone-300"
            >
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓</span>
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          {COMPANY_TRACKS.map((name) => (
            <span
              key={name}
              className="px-3 py-1 rounded-full border border-stone-200 dark:border-white/10 text-[12px] text-stone-600 dark:text-stone-300"
            >
              {name}
            </span>
          ))}
        </div>
        <div className="mt-7 flex flex-col sm:flex-row gap-3">
          <Link
            href="/#batch-2"
            className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-6 text-sm font-semibold text-stone-950 transition-colors"
          >
            Unlock everything in Batch 2.0 — ₹2,399 →
          </Link>
          {signedIn ? (
            <Link
              href="/my/orders"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 px-6 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
            >
              Already paid? Track your UTR verification
            </Link>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(variant === 'bank' ? '/bank' : '/contests')}`}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 px-6 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
            >
              Already enrolled? Log in
            </Link>
          )}
        </div>
      </section>

      <section className="mt-8" aria-label="Free problems">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[17px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Try 5 problems free — with the visual tracer
          </h2>
          <Link href="/visualize" className="text-[13px] text-amber-700 dark:text-amber-400 hover:underline">
            11 free visualizers →
          </Link>
        </div>
        <ul className="mt-3 divide-y divide-stone-100 dark:divide-white/10 card-calm rounded-2xl overflow-hidden">
          {FREE_PROBLEMS.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/coding?problem=${p.slug}&tab=diagram`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 hover:bg-stone-50 dark:hover:bg-white/[0.03] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-medium text-stone-900 dark:text-stone-100">{p.title}</p>
                  <p className="text-[12px] text-stone-500 dark:text-stone-400">
                    {p.topic} · {p.companies}
                  </p>
                </div>
                <span className="flex items-center gap-3 text-[12px]">
                  <span className="text-emerald-700 dark:text-emerald-400 font-medium">{p.difficulty}</span>
                  <span className="font-semibold text-amber-700 dark:text-amber-400">Solve & trace →</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
