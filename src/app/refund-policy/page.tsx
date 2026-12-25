import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Refund & Cancellation Policy — SPURA',
  description: 'SPURA cohort cancellation, refund eligibility, and payment settlement timelines.',
};

export default function RefundPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-12 space-y-8">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
          Billing &amp; Payments
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
          Refund &amp; Cancellation Policy
        </h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Transparent refund eligibility and settlement timelines for SPURA cohorts
        </p>
      </div>

      <section className="card-calm rounded-2xl p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            1. 7-Day Refund Eligibility Window
          </h2>
          <p>
            Enrolled students may request a full refund within <strong>7 calendar days</strong> of payment
            confirmation, provided fewer than 20% of published course lessons have been completed. Duplicate
            accidental charges are always refunded in full regardless of date.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            2. How to Request a Cancellation or Refund
          </h2>
          <p>
            Email{' '}
            <a href="mailto:noreply@spura.co.in" className="text-amber-600 dark:text-amber-400 underline underline-offset-4">
              noreply@spura.co.in
            </a>{' '}
            from your registered SPURA email address with your Order ID or Invoice Number (visible under{' '}
            <Link href="/my/orders" className="text-amber-600 dark:text-amber-400 underline underline-offset-4">
              Orders &amp; Billing
            </Link>
            ) and a brief reason for your request.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            3. Refund Processing &amp; Razorpay Original-Source Settlement Timeline
          </h2>
          <p>
            Approved refunds are initiated within <strong>48 hours</strong> of review via the
            <strong> Razorpay Payment Gateway</strong> directly back to your original payment instrument
            (UPI, Debit/Credit Card, or NetBanking). Depending on your issuing bank, funds typically reflect
            in your account within <strong>5–7 business days</strong>.
          </p>
          <p>
            <strong>Duplicate Charge Protection:</strong> Every Razorpay order is cryptographically locked to
            either <strong>₹2,399</strong> (Full Cohort) or <strong>₹750</strong> (Monthly Plan). In the rare
            event of a duplicate charge, SPURA refunds <strong>100% of the duplicate payment</strong> automatically
            to the source account.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            4. Access Upon Full Refund
          </h2>
          <p>
            Once a full refund is processed, cohort enrollment and class replay access for that batch are
            automatically cancelled, and your invoice status is updated to <code>refunded</code> in your
            billing history.
          </p>
        </div>
      </section>
    </main>
  );
}
