'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { Enrollment, User } from '@/lib/types';
import { formatDate } from '@/lib/format';
import SpuraLogo from '@/components/SpuraLogo';

export default function CertificatePage() {
  const [user, setUser] = useState<User | null>(null);
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [solvedCount, setSolvedCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.me().catch(() => null),
      api.enrollments().catch(() => ({ enrollments: [] as Enrollment[] })),
      api.progress().catch(() => null),
    ])
      .then(([meRes, enrRes, progRes]) => {
        if (!active) return;
        setUser(meRes?.user ?? null);
        const list = enrRes.enrollments ?? [];
        const activeEnr =
          list.find((e: Enrollment) => e.state === 'active') ?? list[0] ?? null;
        setEnrollment(activeEnr);
        const rawProg = progRes?.progress;
        const completed = Array.isArray(rawProg)
          ? rawProg.reduce((acc, item) => acc + (Number((item as { solved?: number }).solved) || 0), 0)
          : 0;
        setSolvedCount(completed);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const certId = user
    ? `SPURA-B2-${user.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`
    : 'SPURA-B2-PREVIEW';
  const recipientName = user?.fullName || user?.email || 'SPURA Scholar';
  const issueDate = formatDate(new Date().toISOString());
  const isEnrolled = enrollment?.state === 'active';

  const linkedInUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
    'Complete Placement Preparation — Java 21 DSA (Batch 2.0)',
  )}&organizationName=${encodeURIComponent('SPURA')}&certId=${encodeURIComponent(certId)}`;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="print:hidden flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <Link href="/my" className="text-xs font-semibold text-stone-500 hover:text-amber-500">
            ← Back to Dashboard
          </Link>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-950 dark:text-white">
            Official SPURA Certificate
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-slate-400">
            Download your verified PDF certificate or add it directly to your LinkedIn profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!isEnrolled}
            onClick={() => window.print()}
            className="h-10 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-stone-950 text-xs font-extrabold transition-colors"
          >
            ⬇ Download / Print PDF
          </button>
          <a
            href={linkedInUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex h-10 items-center px-4 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0D1117] text-xs font-bold text-stone-900 dark:text-white hover:border-amber-500 transition-colors ${
              !isEnrolled ? 'pointer-events-none opacity-40' : ''
            }`}
          >
            Add to LinkedIn ↗
          </a>
        </div>
      </div>

      {!loading && !isEnrolled && (
        <div className="print:hidden mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-medium text-amber-900 dark:text-amber-200">
            This is a live preview. Enroll in <strong>Batch 2.0</strong> to unlock your official
            downloadable PDF certificate &amp; LinkedIn credential ID.
          </p>
          <Link
            href="/courses"
            className="shrink-0 rounded-xl bg-amber-500 hover:bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-950"
          >
            Enroll Now →
          </Link>
        </div>
      )}

      {/* Printable Obsidian-Gold Official Certificate Canvas */}
      <section
        aria-label="Certificate Preview"
        className="relative overflow-hidden rounded-3xl border-2 border-amber-500/50 bg-gradient-to-br from-[#070B14] via-[#0F172A] to-[#1A1329] p-8 sm:p-14 text-white shadow-2xl"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-2xl border border-amber-400/25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-500/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col items-center text-center">
          <SpuraLogo size="lg" />

          <p className="mt-6 font-mono text-xs font-bold uppercase tracking-[0.28em] text-amber-400">
            Certificate of Achievement
          </p>

          <p className="mt-5 text-sm text-slate-300">This certifies that</p>

          <h2 className="mt-2 text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            {loading ? 'Loading…' : recipientName}
          </h2>

          <p className="mt-5 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-300">
            has successfully trained in{' '}
            <strong className="text-amber-300">
              Complete Placement Preparation — Java 21 Data Structures &amp; Algorithms (Batch 2.0)
            </strong>
            , demonstrating mastery across arrays, sliding window, binary search, linked lists,
            trees, graphs, recursion, and dynamic programming.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full max-w-2xl pt-6 border-t border-white/10 text-xs">
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[10px]">Credential ID</p>
              <p className="mt-1 font-mono font-bold text-amber-300">{certId}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[10px]">Issued On</p>
              <p className="mt-1 font-semibold text-white">{issueDate}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase tracking-wider text-[10px]">Authorized By</p>
              <p className="mt-1 font-semibold text-white">Kosnam Vinay · Founder, SPURA</p>
            </div>
          </div>

          {solvedCount > 0 && (
            <p className="mt-4 text-[11px] font-mono text-emerald-300">
              Verified SPURA Platform Activity: {solvedCount} completed milestones
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
