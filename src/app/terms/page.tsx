import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms of Service — SPURA',
  description: 'Terms and conditions governing SPURA accounts, cohort enrollments, and platform usage.',
};

export default function TermsOfServicePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-12 space-y-8">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
          Legal &amp; Compliance
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Effective date: December 2026 · Please read carefully before enrolling
        </p>
      </div>

      <section className="card-calm rounded-2xl p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            1. Account Eligibility &amp; Single-User License
          </h2>
          <p>
            Your SPURA account is personal and non-transferable. Sharing login credentials, redistributing
            recorded cohort lectures, or scraping the proprietary OA &amp; company question bank is strictly
            prohibited and may result in immediate account suspension without refund.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            2. Cohort Access &amp; Entitlements
          </h2>
          <p>
            Upon confirmed payment for an open batch, your enrollment activates immediately for the access
            duration specified on your selected pricing plan (12 months for Full Cohort or 1 month for Monthly unless stated otherwise).
            Access includes curriculum modules, live sessions, class recordings, and the Practice &amp; Company Bank.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            3. Acceptable Use of Code Execution Sandboxes
          </h2>
          <p>
            SPURA provides online code execution for educational algorithm practice. Attempting to attack
            sandbox infrastructure, mine cryptocurrency, perform network scanning, or exhaust server resources
            is strictly prohibited.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            4. Pricing, Taxes &amp; Refunds
          </h2>
          <p>
            All prices are displayed clearly prior to checkout, and official invoices are issued automatically
            upon payment confirmation. Refunds and cancellations are governed by our{' '}
            <Link href="/refund-policy" className="text-amber-600 dark:text-amber-400 underline underline-offset-4">
              Refund &amp; Cancellation Policy
            </Link>
            .
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            5. Educational Disclaimer &amp; Governing Law
          </h2>
          <p>
            SPURA provides rigorous engineering and interview preparation; while we train students for top
            product engineering roles, specific job offers depend on individual performance and employer hiring
            decisions. These terms are governed by the laws of India. Questions may be directed to{' '}
            <a href="mailto:noreply@spura.co.in" className="text-amber-600 dark:text-amber-400 underline underline-offset-4">
              noreply@spura.co.in
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}
