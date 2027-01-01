import Link from 'next/link';
import { notFound } from 'next/navigation';
import BatchTable from '@/components/BatchTable';
import { CourseFaqAccordion, CourseSyllabusAccordion } from '@/components/CourseAccordions';
import type { CourseDetail } from '@/lib/types';
import { courseDurationLabel } from '@/lib/format';

export const revalidate = 60;

async function getCourse(slug: string): Promise<CourseDetail | null> {
  const base = (
    process.env.API_INTERNAL_URL ||
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:4000'
  ).replace(/\/+$/, '');
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.NEXT_PUBLIC_DEV_BYPASS === 'true'
  ) {
    const { mockResponse } = await import('@/lib/mock');
    const data = mockResponse(`/api/v1/catalog/courses/${encodeURIComponent(slug)}`, 'GET');
    if (!data.course) return null;
    return { course: data.course, batches: data.batches ?? [], pricingPlans: data.pricingPlans ?? [] };
  }
  const res = await fetch(`${base}/api/v1/catalog/courses/${encodeURIComponent(slug)}`, {
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  if (data && data.course) {
    return {
      course: data.course,
      batches: data.batches ?? [],
      pricingPlans: data.pricingPlans ?? [],
    };
  }
  return { course: data, batches: data.batches ?? [], pricingPlans: data.pricingPlans ?? [] };
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let course: CourseDetail | null;
  try {
    course = await getCourse(slug);
  } catch (e) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="p-6 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-700 dark:text-red-400" role="alert">
          <p className="font-medium">Couldn&apos;t load this course</p>
          <p className="text-sm mt-1">{e instanceof Error ? e.message : 'Unknown error'}</p>
          <div className="mt-3 flex gap-4 text-sm">
            <a href={`/courses/${slug}`} className="underline hover:no-underline">Retry</a>
            <Link href="/courses" className="underline hover:no-underline">Back to catalog</Link>
          </div>
        </div>
      </main>
    );
  }

  if (!course) notFound();

  const rawOutcomes = course.course.learningOutcomes;
  let outcomes: string[] = [];
  if (Array.isArray(rawOutcomes)) outcomes = rawOutcomes;
  else if (typeof rawOutcomes === 'string') {
    try {
      const parsed = JSON.parse(rawOutcomes as unknown as string);
      outcomes = Array.isArray(parsed) ? parsed : [];
    } catch {
      outcomes = [];
    }
  }

  return (
    <main className="pb-16">
      {/* 1. Full-Width Obsidian-Gold Course Hero Banner (high contrast in both Light & Dark modes) */}
      <section className="relative overflow-hidden border-b border-white/10 bg-gradient-to-br from-[#070B14] via-[#0D1322] to-[#17122B] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
            <Link href="/" className="hover:text-amber-400 transition-colors">SPURA</Link>
            <span>›</span>
            <Link href="/courses" className="hover:text-amber-400 transition-colors">Courses</Link>
            <span>›</span>
            <span className="text-slate-200 truncate">{course.course.title}</span>
          </nav>

          <div className="mt-4 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="inline-flex items-center rounded-md bg-amber-500 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-950">
                Batch 2.0 Live
              </span>
              <span className="inline-flex items-center rounded-md bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200 capitalize">
                {course.course.level} → Advanced
              </span>
              <span className="inline-flex items-center rounded-md bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                Java 21 · Telugu + English
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-white">
              {course.course.title}
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
              {course.course.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
              <span>
                Mentored by <strong className="text-white">SPURA Team</strong>
              </span>
              <span>·</span>
              <span>{courseDurationLabel(course.course)} · 100+ Live Hours</span>
              <span>·</span>
              <span>12-Month 1080p HD Replays</span>
              <span>·</span>
              <span className="text-amber-300 font-semibold">7-Day Refund Policy</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. 2-Column Body: Rich Left Curriculum & FAQs + Sticky Right Enroll & Pricing Sidebar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 lg:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-8 items-start">
          {/* LEFT COLUMN */}
          <div className="space-y-8 min-w-0">
            {/* Value & Trust Highlights */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Cohort highlights">
              {[
                { label: '100+ Live Hours', sub: 'Interactive evening classes' },
                { label: '12-Month Replays', sub: '1080p HD on-demand access' },
                { label: '480+ OA Sheet', sub: 'Company tracks + auto-judge' },
                { label: '7-Day Refund', sub: 'Transparent guarantee' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-3.5 shadow-xs"
                >
                  <p className="text-sm font-bold text-stone-950 dark:text-white">{item.label}</p>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-slate-400">{item.sub}</p>
                </div>
              ))}
            </div>

            {/* What you'll learn — 2-Column Checkmark Card */}
            <section
              aria-label="What you will learn"
              className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-5 sm:p-6 shadow-xs"
            >
              <h2 className="text-xl font-bold tracking-tight text-stone-950 dark:text-white mb-4">
                What you&apos;ll learn
              </h2>
              {outcomes.length === 0 ? (
                <p className="text-sm text-stone-500">Outcomes will be listed here.</p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13.5px] text-stone-700 dark:text-slate-300">
                  {outcomes.map((o: string, i: number) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-[11px] font-extrabold text-amber-700 dark:text-amber-300"
                      >
                        ✓
                      </span>
                      <span className="leading-snug">{o}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Interactive 16-Week Syllabus Accordion */}
            <CourseSyllabusAccordion />

            {/* Prerequisites / Who this is for */}
            <section
              aria-label="Prerequisites"
              className="rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] p-5 sm:p-6 shadow-xs"
            >
              <h2 className="text-xl font-bold tracking-tight text-stone-950 dark:text-white mb-3">
                Requirements &amp; Who This Is For
              </h2>
              <ul className="space-y-2 text-[13.5px] text-stone-700 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="text-amber-500 font-bold">•</span>
                  <span>No prior DSA or competitive programming background required — we start from Java 21 fundamentals.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="text-amber-500 font-bold">•</span>
                  <span>Ideal for 2nd/3rd/4th year engineering students and freshers preparing for product-company coding rounds &amp; OAs.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="text-amber-500 font-bold">•</span>
                  <span>Just a laptop + 1.5 hours of daily practice using SPURA&apos;s built-in compiler &amp; 2.5D visualizers.</span>
                </li>
              </ul>
            </section>

            {/* Student FAQs Accordion */}
            <CourseFaqAccordion />
          </div>

          {/* RIGHT STICKY ENROLLMENT & PRICING SIDEBAR */}
          <aside id="enroll" className="lg:sticky lg:top-24 space-y-4">
            <div className="overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/15 bg-white dark:bg-[#0D1117] shadow-lg">
              {/* Compact Cohort Visual Header */}
              <div className="relative bg-gradient-to-br from-[#0B1120] via-[#111827] to-[#1E1B4B] p-4 border-b border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-md bg-rose-600 px-2 py-0.5 text-[10.5px] font-extrabold uppercase text-white">
                    Early Bird · 60% OFF
                  </span>
                  <span className="font-mono text-[11px] font-bold text-amber-300">
                    ₹2,399 / ₹750 mo
                  </span>
                </div>
                <p className="mt-2 text-sm font-bold text-white">
                  Instant Razorpay Activation
                </p>
                <p className="text-xs text-slate-300">
                  Choose Full 1-Year Cohort (₹2,399) or 1-Month Plan (₹750) below.
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <BatchTable batches={course.batches} pricingPlans={course.pricingPlans} stacked />

                {/* This Course Includes Checklist */}
                <div className="mt-5 pt-4 border-t border-stone-200/80 dark:border-white/10">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-stone-700 dark:text-slate-300 mb-2.5">
                    This cohort includes
                  </p>
                  <ul className="space-y-2 text-xs text-stone-600 dark:text-slate-300">
                    {[
                      '100+ Live Telugu & English Evening Classes',
                      '12-Month 1080p HD Recording Replays (₹2,399 plan)',
                      '14-Chapter 2.5D Visual Lab (EN + Tenglish)',
                      'Java 21 Live Diagrammatic Compiler',
                      '480+ Company-Tagged OA Sheet & Weekly Contests',
                      'Verified GST Invoice & Completion Certificate',
                    ].map((perk) => (
                      <li key={perk} className="flex items-center gap-2">
                        <span aria-hidden="true" className="text-emerald-500 font-bold">✓</span>
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="mt-4 pt-3 border-t border-stone-200/80 dark:border-white/10 text-xs text-stone-500 dark:text-slate-400">
                  View your{' '}
                  <Link href="/my/orders" className="underline underline-offset-4 hover:text-stone-900 dark:hover:text-white">
                    orders &amp; invoices
                  </Link>
                  {' · '}
                  <Link href="/refund-policy" className="underline underline-offset-4 hover:text-stone-900 dark:hover:text-white">
                    7-day refund policy
                  </Link>
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Sticky Mobile Bottom Enroll Bar (so phone visitors never have to scroll past 8 modules) */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-stone-200 dark:border-white/15 bg-white/95 dark:bg-[#080B11]/95 backdrop-blur-md px-4 py-3 flex items-center justify-between gap-3 shadow-2xl">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-extrabold text-stone-950 dark:text-white">₹2,399</span>
            <span className="text-xs line-through text-stone-400">₹5,999</span>
          </div>
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            1-Yr Access · or ₹750/mo
          </p>
        </div>
        <a
          href="#enroll"
          className="shrink-0 inline-flex h-10 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-5 text-xs font-extrabold text-stone-950 shadow-sm transition-colors"
        >
          Enroll Now →
        </a>
      </div>
    </main>
  );
}
