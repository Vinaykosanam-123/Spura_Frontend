import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy — SPURA',
  description: 'How SPURA collects, protects, and uses student account, progress, and billing data.',
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-12 space-y-8">
      <div>
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25">
          Legal &amp; Compliance
        </span>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-stone-900 dark:text-stone-50">
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          Effective date: December 2026 · Applies to all SPURA web services and cohorts
        </p>
      </div>

      <section className="card-calm rounded-2xl p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-stone-700 dark:text-stone-300">
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            1. Information We Collect
          </h2>
          <p>
            When you create a SPURA account or enroll in a cohort, we collect your name, email address,
            optional phone number, encrypted password credentials, lesson watch progress, code submissions,
            and live-session attendance records so we can deliver your learning workspace and track your progress.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            2. Payment Processing &amp; Financial Security
          </h2>
          <p>
            All payments are processed securely through PCI-DSS compliant payment gateways including{' '}
            <strong>Razorpay</strong>. SPURA never stores raw credit/debit card numbers, CVV codes, UPI PINs,
            or net-banking credentials on our servers. We store only transaction reference IDs, order states,
            and GST/tax invoice records required for accounting and student support.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            3. Cookies &amp; Session Security
          </h2>
          <p>
            SPURA uses strictly necessary HTTP-only session cookies to keep you signed in securely and
            local browser storage to save your theme preferences and unsaved code drafts. We do not sell
            or rent personal data to third-party advertisers.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            4. Code Execution &amp; AI Complexity Analysis
          </h2>
          <p>
            Code submitted in the Practice Bank, Contests, or Compiler is executed inside isolated sandboxes
            solely to compute test verdicts and execution traces. When you explicitly request AI Complexity
            Analysis on a solution, only the problem statement and your submitted code snippet are sent to our
            configured language model provider.
          </p>
        </div>

        <div className="space-y-2">
          <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            5. Your Rights &amp; Contact
          </h2>
          <p>
            You may update your profile details or revoke active sessions anytime from{' '}
            <Link href="/my/settings" className="text-amber-600 dark:text-amber-400 underline underline-offset-4">
              Account Settings
            </Link>
            . For account deletion, data export, or privacy inquiries, email us at{' '}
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
