import Link from 'next/link';
import { notFound } from 'next/navigation';
import BatchTable from '@/components/BatchTable';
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
  // Backend returns { course, batches, pricingPlans }; tolerate bare-course shape too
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
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
      <Link href="/courses" className="text-sm text-stone-500 dark:text-slate-400 hover:text-amber-400">
        ← Back to catalog
      </Link>

      <div className="mt-4 flex items-start gap-3 flex-wrap">
        <h1 className="text-3xl font-bold text-stone-900 dark:text-stone-100">{course.course.title}</h1>
        <span className="inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-semibold capitalize bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
          {course.course.level} · {courseDurationLabel(course.course)}
        </span>
      </div>
      <p className="mt-3 text-stone-600 dark:text-stone-400 leading-relaxed">{course.course.description}</p>

      {/* Language Clarity Banner */}
      <div
        className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        aria-label="Language and teaching medium"
      >
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            Language &amp; Teaching Medium
          </p>
          <p className="text-sm text-stone-800 dark:text-stone-200">
            <strong>100% English</strong> code, slides, notes &amp; compiler IDE ·{' '}
            <strong>Telugu + English</strong> live intuition &amp; memory walkthroughs so every student follows clearly.
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-white/80 dark:bg-white/10 text-stone-800 dark:text-stone-100 border border-stone-200 dark:border-white/15">
          Pan-India &amp; Bilingual Friendly
        </span>
      </div>

      {/* Value & Trust Highlights */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Cohort highlights">
        {[
          { label: '100+ Live Hours', sub: 'Interactive evening classes' },
          { label: '12-Month Replays', sub: '1080p HD on-demand access' },
          { label: '450+ OA Sheet', sub: 'Company tracks + auto-judge' },
          { label: '7-Day Refund', sub: 'Transparent refund guarantee' },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-3.5"
          >
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">{item.label}</p>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{item.sub}</p>
          </div>
        ))}
      </div>

      <section className="mt-8" aria-label="What you will learn">
        <h2 className="text-xl font-semibold text-stone-900 dark:text-stone-100 mb-3">
          What you&apos;ll learn
        </h2>
        {outcomes.length === 0 ? (
          <p className="text-stone-500">Outcomes will be listed here.</p>
        ) : (
          <ul className="list-disc pl-5 space-y-1.5 text-stone-700 dark:text-stone-300">
            {outcomes.map((o: string, i: number) => (
              <li key={i}>{o}</li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8" aria-label="Open batches">
        <h2 className="text-xl font-semibold text-stone-900 dark:text-stone-100 mb-3">
          Open batches
        </h2>

        {/* Instant Razorpay Gateway Enrollment Guide */}
        <ol
          className="mb-5 grid gap-3 sm:grid-cols-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4 text-xs"
          aria-label="How enrollment works"
        >
          <li>
            <p className="font-bold text-emerald-700 dark:text-emerald-300">1. Choose ₹2,399 or ₹750</p>
            <p className="mt-1 text-stone-600 dark:text-stone-400">
              Select either the Full Cohort Plan (₹2,399 · 12 months) or the Monthly Plan (₹750 · 1 month) below.
            </p>
          </li>
          <li>
            <p className="font-bold text-emerald-700 dark:text-emerald-300">2. Pay Securely via Razorpay</p>
            <p className="mt-1 text-stone-600 dark:text-stone-400">
              Complete payment via UPI (PhonePe, GPay, Paytm), Debit/Credit Card, or NetBanking in Razorpay Checkout.
            </p>
          </li>
          <li>
            <p className="font-bold text-emerald-700 dark:text-emerald-300">3. Instant Classroom Unlock</p>
            <p className="mt-1 text-stone-600 dark:text-stone-400">
              Your Batch 2.0 classroom, 450+ OA judge, HD replays &amp; official tax invoice activate immediately.
            </p>
          </li>
        </ol>

        <BatchTable batches={course.batches} pricingPlans={course.pricingPlans} />
        <p className="mt-4 text-sm text-stone-500 dark:text-stone-400">
          Select an open batch above to create an order and proceed to checkout, view your{' '}
          <Link href="/my/orders" className="underline underline-offset-4 hover:text-stone-900 dark:hover:text-white">
            orders and invoices
          </Link>
          , or read our{' '}
          <Link href="/refund-policy" className="underline underline-offset-4 hover:text-stone-900 dark:hover:text-white">
            7-day refund policy
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
