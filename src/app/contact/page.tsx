import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Contact & Support — SPURA',
  description: 'Get help with SPURA cohort admissions, billing, live sessions, or technical issues.',
};

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-12 space-y-8">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
          Student &amp; Admissions Support
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
          Contact SPURA
        </h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Questions about cohorts, payments, invoices, or technical support? Reach us directly.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card-calm rounded-2xl p-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Email Support
          </p>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">noreply@spura.co.in</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Admissions, billing &amp; GST invoices, refund requests, and account inquiries. Typical response
            time: within 24 business hours (Mon–Sat, 10:00 AM – 7:00 PM IST).
          </p>
          <a
            href="mailto:noreply@spura.co.in"
            className="mt-3 inline-flex h-9 items-center rounded-xl bg-amber-500 hover:bg-amber-400 px-4 text-xs font-semibold text-stone-950 transition-colors"
          >
            Email noreply@spura.co.in →
          </a>
        </div>

        <div className="card-calm rounded-2xl p-6 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            In-Platform Support
          </p>
          <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">Student Feedback Desk</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            Signed-in students can submit bug reports, question feedback, or support tickets directly from
            their workspace and track team responses.
          </p>
          <Link
            href="/my/feedback"
            className="mt-3 inline-flex h-9 items-center rounded-xl border border-stone-300 dark:border-white/15 px-4 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
          >
            Open Support &amp; Feedback →
          </Link>
        </div>
      </div>

      <section className="card-calm rounded-2xl p-6 text-xs text-stone-600 dark:text-stone-400 space-y-1.5">
        <p className="font-semibold text-stone-800 dark:text-stone-200">Quick Legal Links</p>
        <div className="flex flex-wrap gap-4 pt-1">
          <Link href="/privacy" className="hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-4">
            Privacy Policy
          </Link>
          <Link href="/terms" className="hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-4">
            Terms of Service
          </Link>
          <Link href="/refund-policy" className="hover:text-amber-600 dark:hover:text-amber-400 underline underline-offset-4">
            Refund &amp; Cancellation Policy
          </Link>
        </div>
      </section>
    </main>
  );
}
