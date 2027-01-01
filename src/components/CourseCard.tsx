import Link from 'next/link';
import type { Course } from '@/lib/types';
import { courseDurationLabel } from '@/lib/format';

interface CourseCardProps {
  course: Course;
}

export default function CourseCard({ course }: CourseCardProps) {
  const isFlagship = course.slug.includes('placement') || course.slug.includes('batch-2');
  const duration = courseDurationLabel(course);

  return (
    <Link href={`/courses/${course.slug}`} className="block group h-full">
      <article className="h-full flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-white dark:bg-[#0D1117] shadow-sm hover:shadow-xl hover:border-amber-500/45 transition-all duration-200">
        {/* 16:9 Flagship SPURA Visual Banner */}
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-[#090D16] via-[#0F172A] to-[#1E1B4B] p-5 flex flex-col justify-between">
          {/* Subtle dot-matrix blueprint overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -bottom-10 h-40 w-40 rounded-full bg-amber-500/20 blur-2xl"
          />

          {/* Top Corner Badges */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-md bg-rose-600 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-white shadow-sm">
              60% OFF
            </span>
            {isFlagship && (
              <span className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wide text-slate-950 shadow-sm">
                ★ Featured · Live
              </span>
            )}
          </div>

          {/* Center Banner Artwork */}
          <div className="relative z-10 my-auto pt-2">
            <p className="font-mono text-[10.5px] font-bold uppercase tracking-widest text-amber-400">
              SPURA Flagship Cohort
            </p>
            <p className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-white leading-tight">
              Java 21 DSA &amp; Placements
            </p>
          </div>

          {/* Bottom Tech Pills (single clean row) */}
          <div className="relative z-10 flex items-center gap-1.5 pt-2 whitespace-nowrap overflow-hidden">
            {['Java 21', '480+ Problems', 'Telugu + English'].map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-white/10 backdrop-blur-xs border border-white/15 px-2 py-0.5 text-[10px] font-semibold text-slate-200"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Card Body */}
        <div className="p-5 flex-1 flex flex-col">
          <h3 className="text-[18px] font-bold tracking-tight leading-snug text-stone-950 dark:text-white line-clamp-2 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
            {course.title}
          </h3>

          <p className="mt-2 text-[13.5px] leading-relaxed text-stone-600 dark:text-slate-400 line-clamp-2 min-h-[42px]">
            {course.description}
          </p>

          {/* 2-Row Icon Metadata (matches high-converting EdTech card anatomy) */}
          <div className="mt-4 space-y-1.5 text-[12px] text-stone-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-slate-300">
                <span aria-hidden="true" className="text-amber-500">●</span>
                SPURA Mentors
              </span>
              <span className="inline-flex items-center gap-1.5 capitalize">
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    course.level === 'beginner'
                      ? 'bg-emerald-500'
                      : course.level === 'intermediate'
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                  }`}
                />
                <span className="capitalize">{course.level}</span> → Advanced
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {duration} · 100+ Live Hrs
              </span>
              <span className="inline-flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                </svg>
                Telugu + English
              </span>
            </div>
          </div>

          {/* Pricing + Full-Width CTA */}
          <div className="mt-auto pt-5">
            <div className="flex items-baseline justify-between gap-2 pb-3 border-t border-stone-200/80 dark:border-white/10 pt-3.5">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-stone-950 dark:text-white">
                  ₹2,399
                </span>
                <span className="text-xs font-medium line-through text-stone-400 dark:text-slate-500">
                  ₹5,999
                </span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                or ₹750/month
              </span>
            </div>

            <div className="w-full h-10 rounded-xl bg-stone-950 dark:bg-amber-500 text-white dark:text-slate-950 group-hover:bg-amber-500 group-hover:text-slate-950 dark:group-hover:bg-amber-400 font-bold text-sm flex items-center justify-center gap-1.5 transition-colors">
              <span>View Syllabus &amp; Enroll</span>
              <span aria-hidden="true">→</span>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
