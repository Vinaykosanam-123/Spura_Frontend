import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isUnauthorized, serverGet } from '@/lib/server';
import type {
  Announcement,
  CurriculumEntry,
  Enrollment,
  LiveClass,
  PaymentOrder,
  Progress,
  User,
} from '@/lib/types';
import { formatDate, formatDateTime, formatDuration, formatPrice } from '@/lib/format';
import Empty from '@/components/Empty';
import ProgressBar from '@/components/ProgressBar';
import ActivityCalendar from '@/components/ActivityCalendar';
import StreakBadge from '@/components/StreakBadge';
import StudentDashboardWorkspace from '@/components/StudentDashboardWorkspace';

async function load() {
  const [{ user }] = await Promise.all([
    serverGet<{ user: User }>('/api/v1/auth/me'),
  ]).catch((e) => {
    if (isUnauthorized(e)) redirect('/login');
    throw e;
  });
  type SubmissionRow = {
    id: string;
    language: string;
    status: string;
    verdict?: string | null;
    createdAt: string;
    questionTitle?: string | null;
    questionSlug?: string | null;
  };
  const [enr, cur, prog, ann, up, sub, ord] = await Promise.all([
    serverGet<{ enrollments: Enrollment[] }>('/api/v1/me/enrollments').catch(() => ({
      enrollments: [] as Enrollment[],
    })),
    serverGet<{ curriculum: CurriculumEntry[] }>('/api/v1/me/curriculum').catch(() => ({
      curriculum: [] as CurriculumEntry[],
    })),
    serverGet<{ progress: Progress[] }>('/api/v1/me/progress').catch(() => ({
      progress: [] as Progress[],
    })),
    serverGet<{ announcements: Announcement[] }>('/api/v1/me/announcements').catch(() => ({
      announcements: [] as Announcement[],
    })),
    serverGet<{ live: LiveClass[] }>('/api/v1/me/live/upcoming').catch(() => ({
      live: [] as LiveClass[],
    })),
    serverGet<{ submissions: SubmissionRow[] }>('/api/v1/me/submissions?limit=50').catch(() => ({
      submissions: [] as SubmissionRow[],
    })),
    serverGet<{ orders: PaymentOrder[] }>('/api/v1/me/orders').catch(() => ({
      orders: [] as PaymentOrder[],
    })),
  ]);
  return { user, ...enr, ...cur, ...prog, ...ann, ...up, ...sub, ...ord };
}

function greetingFor(hour: number) {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default async function Dashboard() {
  let data: Awaited<ReturnType<typeof load>>;
  try {
    data = await load();
  } catch (e) {
    if (isUnauthorized(e)) redirect('/login');
    const msg = e instanceof Error ? e.message : 'Backend unreachable';
    const isDown = msg.includes('ECONNREFUSED') || msg.includes('fetch failed') || msg.includes('4000');
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-24 text-center">
        <h1 className="mt-4 text-[26px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
          {isDown ? 'Study space is offline' : "Couldn't load your session"}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-stone-600 dark:text-stone-400">
          {isDown
            ? 'SPURA API is temporarily unreachable. Please refresh in a moment.'
            : msg}
        </p>
        <div className="mt-6 flex gap-3 justify-center">
          <Link
            href="/my"
            className="inline-flex h-11 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-stone-950 text-sm font-semibold transition-colors"
          >
            Retry
          </Link>
          <Link
            href="/courses"
            className="inline-flex h-11 items-center rounded-xl border border-stone-200 dark:border-white/10 hover:bg-white/5 px-5 text-sm font-medium"
          >
            Browse catalog
          </Link>
        </div>
      </main>
    );
  }
  const { user, enrollments, curriculum, progress, announcements, live, submissions, orders } = data;
  const active = enrollments.filter((e) => e.state === 'active');
  const submittedOrder = (orders ?? []).find((o) => o.state === 'submitted') ?? null;
  const unpaidOrder =
    (orders ?? []).find((o) => o.state === 'pending' || o.state === 'failed') ?? null;

  type QueueItem = { id: string; title: string; course: string; module: string; durationSeconds?: number | null; type: string };
  const queue: QueueItem[] = [];
  for (const entry of curriculum) {
    for (const m of entry.modules) {
      for (const l of m.lessons) {
        if (!l.locked && !l.completedAt) {
          queue.push({ id: l.id, title: l.title, course: entry.course.title, module: m.title, durationSeconds: l.durationSeconds, type: l.type });
        }
      }
    }
  }
  const nextLesson = queue[0] ?? null;
  const sessionPlan = queue.slice(0, 3);


  const totalLessons = progress.reduce((a, p) => a + p.totalLessons, 0);
  const doneLessons = progress.reduce((a, p) => a + p.completedLessons, 0);
  const pct = totalLessons > 0 ? Math.round((doneLessons / totalLessons) * 100) : 0;

  const sessionMinutes = sessionPlan.reduce((a, l) => a + Math.round(((l.durationSeconds ?? 900) as number) / 60), 0);
  const safeFullName = (user.fullName || 'Student').trim() || 'Student';
  const firstName = safeFullName.split(' ')[0] || safeFullName;
  const greeting = greetingFor(new Date().getHours());
  const todayLabel = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      {/* Calm header — one greeting, one context line */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-[13px] font-medium uppercase tracking-[0.1em] text-stone-500 dark:text-stone-400">{todayLabel}</p>
          <h1 className="mt-1 text-[30px] sm:text-[34px] font-semibold tracking-[-0.02em] leading-tight text-stone-900 dark:text-stone-50">
            {greeting}, {firstName}.
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-stone-600 dark:text-stone-400">
            {active.length === 0
              ? submittedOrder
                ? 'Your Batch 2.0 seat is reserved — we’re verifying your UTR. Start practising with the free labs meanwhile.'
                : 'Your learning space is ready — once enrolled, your session plan will appear here.'
              : nextLesson
                ? `You're ${pct}% through · ${sessionMinutes} min planned for today · pick up where you left off.`
                : `You're ${pct}% through · all caught up. Review or revisit a recording to stay sharp.`}
          </p>
          {active.length > 0 && (
            <p className="mt-2 text-[13px] text-stone-500 dark:text-stone-400">
              {active[0].courseTitle} · {active[0].batchName} · access until {formatDate(active[0].accessExpiresAt)}
            </p>
          )}
        </div>
        <StreakBadge
          submissionDates={(data.submissions ?? []).map((s) => s.createdAt).filter(Boolean)}
        />
      </div>

      {/* Problem of the Day (POTD) + Quick Revision Strip */}
      <div className="mt-5 rounded-2xl border border-amber-500/30 bg-gradient-to-r from-amber-500/[0.08] via-transparent to-indigo-500/[0.06] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-stone-950 text-xs font-extrabold">
            ⚡
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Problem of the Day · Keep Your Streak Alive
            </p>
            <p className="text-sm font-bold text-stone-900 dark:text-white truncate">
              Practice Binary Search / Two Sum in Java 21 + 2.5D Live Visualizer
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/notes"
            className="h-9 inline-flex items-center rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0D1117] px-3.5 text-xs font-bold text-stone-800 dark:text-slate-200 hover:border-amber-500 transition-colors"
          >
            Java 21 Cheatsheets
          </Link>
          <Link
            href="/coding"
            className="h-9 inline-flex items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-4 text-xs font-extrabold text-stone-950 transition-colors"
          >
            Solve Today&apos;s Problem →
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
      <div className="min-w-0">

      {active.length === 0 ? (
        <div className="mt-8 space-y-5">
          {submittedOrder ? (
            <section
              aria-label="Seat reserved"
              className="card-calm rounded-2xl p-6 sm:p-8 border-l-4 border-l-emerald-500"
            >
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-emerald-700 dark:text-emerald-400">
                Seat reserved · UTR verification in progress
              </p>
              <h2 className="mt-2 text-[22px] sm:text-[26px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Your Batch 2.0 seat is locked in.
              </h2>
              <p className="mt-2 text-[15px] leading-relaxed text-stone-600 dark:text-stone-400">
                We received UTR <span className="font-mono font-semibold">{submittedOrder.utrNumber}</span> for{' '}
                {formatPrice(submittedOrder.reportedAmountMinor ?? submittedOrder.amountMinor, submittedOrder.currency)}
                {submittedOrder.submittedAt ? ` on ${formatDateTime(submittedOrder.submittedAt)}` : ''}. Verification
                usually completes within 2 hours (9 AM – 11 PM IST). Your classroom, 450+ sheet and invoice unlock
                automatically — no action needed.
              </p>
              <div className="mt-5 flex flex-col sm:flex-row gap-3">
                <Link
                  href="/my/orders"
                  className="inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-6 text-sm font-semibold text-stone-950 transition-colors"
                >
                  Track verification →
                </Link>
                <Link
                  href="/coding?problem=two-sum&tab=diagram"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 px-6 text-sm font-medium hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
                >
                  Open visual compiler
                </Link>
                <Link
                  href="/visualize"
                  className="inline-flex h-11 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 px-6 text-sm font-medium hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
                >
                  Explore 11 visualizers
                </Link>
              </div>
            </section>
          ) : unpaidOrder ? (
            <section
              aria-label="Complete enrollment"
              className="card-calm rounded-2xl p-6 sm:p-8 border-l-4 border-l-amber-500"
            >
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-amber-700 dark:text-amber-400">
                {unpaidOrder.state === 'failed' ? 'Payment unsuccessful · retry anytime' : 'One step left'}
              </p>
              <h2 className="mt-2 text-[22px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Complete your Batch 2.0 enrollment
              </h2>
              <p className="mt-2 text-[15px] text-stone-600 dark:text-stone-400">
                Order {unpaidOrder.providerOrderId} · {formatPrice(unpaidOrder.amountMinor, unpaidOrder.currency)}.
                {unpaidOrder.state === 'failed' && unpaidOrder.reviewNote ? ` Note: ${unpaidOrder.reviewNote}.` : ''}{' '}
                Pay securely via Razorpay (₹2,399 Full Cohort or ₹750 Monthly) for instant classroom activation.
              </p>
              <Link
                href={`/my/orders?checkoutOrder=${encodeURIComponent(unpaidOrder.id)}`}
                className="mt-5 inline-flex h-11 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-6 text-sm font-semibold text-stone-950 transition-colors"
              >
                Pay with Razorpay →
              </Link>
            </section>
          ) : (
            <Empty
              title="Access pending"
              hint="You have no active enrollment yet. Browse our open batches or contact an admin to get enrolled — then this page becomes your daily session."
              cta={{ label: 'Browse catalog', href: '/courses' }}
            />
          )}
        </div>
      ) : (
        <>
          {/* Today's session — the only decision the learner must make */}
          <section aria-label="Today's session" className="card-calm mt-6 rounded-2xl p-6 sm:p-8">
            {nextLesson ? (
              <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-emerald-800 dark:text-emerald-300">
                    Today&apos;s session
                  </p>
                  <p className="mt-2 text-[13px] text-stone-500 dark:text-stone-400">{nextLesson.course} · {nextLesson.module}</p>
                  <h2 className="mt-1 text-[24px] sm:text-[28px] font-semibold tracking-tight leading-snug text-stone-900 dark:text-stone-50">
                    {nextLesson.title}
                  </h2>
                  <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
                    {nextLesson.type} · {formatDuration(nextLesson.durationSeconds ?? 900)} · step 1 of {sessionPlan.length}
                  </p>
                  <div className="mt-6 flex flex-col sm:flex-row gap-3">
                    <Link
                      href={`/my/lessons/${nextLesson.id}`}
                      className="inline-flex h-12 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-7 text-[15px] text-stone-950 font-semibold transition-colors"
                    >
                      Continue learning →
                    </Link>
                    <Link
                      href="/my/curriculum"
                      className="inline-flex h-12 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 px-6 text-[15px] font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-50 dark:hover:bg-white/5 transition-colors"
                    >
                      View full path
                    </Link>
                  </div>
                </div>
                <div className="lg:border-l lg:border-stone-200 lg:dark:border-white/10 lg:pl-8">
                  <p className="text-[13px] font-medium text-stone-500 dark:text-stone-400">Session plan · ~{sessionMinutes} min</p>
                  <ol className="mt-3 space-y-3">
                    {sessionPlan.map((l, i) => (
                      <li key={l.id} className="flex items-start gap-3">
                        <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${i === 0 ? 'bg-amber-500 text-stone-950' : 'bg-stone-200/70 text-stone-600 dark:bg-white/10 dark:text-slate-300'}`}>
                          {i + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[14px] font-medium leading-snug text-stone-900 dark:text-stone-100 truncate">{l.title}</p>
                          <p className="text-[13px] text-stone-500 dark:text-stone-400">{formatDuration(l.durationSeconds ?? 900)}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-5">
                    <ProgressBar value={doneLessons} max={totalLessons} label="Overall progress" />
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <h2 className="text-[22px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">All caught up — nicely done.</h2>
                <p className="mt-2 text-[15px] text-stone-600 dark:text-stone-400">Revisit recordings or review your progress to lock it in.</p>
                <div className="mt-5 flex gap-3 justify-center">
                  <Link href="/my/recordings" className="inline-flex h-11 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-6 text-sm text-stone-950 font-semibold transition-colors">Review recordings</Link>
                  <Link href="/my/progress" className="inline-flex h-11 items-center rounded-xl border border-stone-200 dark:border-white/10 hover:bg-white/5 px-6 text-sm font-medium">View progress</Link>
                </div>
              </div>
            )}
          </section>

          {/* Secondary — Interactive Bead Trajectory Graph, Inline Visualizer Studio & Live Notifications */}
          <StudentDashboardWorkspace
            curriculum={curriculum ?? []}
            progress={progress ?? []}
            announcements={announcements ?? []}
            live={live ?? []}
            submissions={submissions ?? []}
          />
        </>
      )}
      </div>

      <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
        <ActivityCalendar enrolled={active.length > 0} />
      </aside>
      </div>

    </main>
  );
}
