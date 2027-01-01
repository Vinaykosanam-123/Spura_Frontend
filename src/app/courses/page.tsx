'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, normalizeCatalog } from '@/lib/api';
import { Course } from '@/lib/types';
import CourseCard from '@/components/CourseCard';

export default function CatalogPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [levelFilter, setLevelFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');

  const reloadCourses = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.catalog();
      setCourses(normalizeCatalog(data));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to load courses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    api
      .catalog()
      .then((data) => {
        if (!active) return;
        setCourses(normalizeCatalog(data));
        setError(null);
      })
      .catch((e: unknown) => {
        if (!active) return;
        setError(e instanceof Error ? e.message : 'Failed to load courses');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.title.toLowerCase().includes(search.toLowerCase()) ||
      (course.description ?? '').toLowerCase().includes(search.toLowerCase());
    const matchesLevel = levelFilter === 'all' || course.level === levelFilter;
    return matchesSearch && matchesLevel;
  });

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
      {/* Page Hero */}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
            ● Batch 2.0 Admissions Open
          </span>
          <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight text-stone-950 dark:text-white">
            SPURA Live Courses
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-stone-600 dark:text-slate-400">
            Java-first DSA &amp; placement cohorts taught in Telugu + English — powered by our
            interactive 2.5D Visual Lab, live compiler, and 480+ company-tagged sheet.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            href="/visualize"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0D1117] px-3.5 py-2 font-semibold text-stone-800 dark:text-slate-200 hover:border-amber-500 transition-colors"
          >
            ✦ Try 2.5D Visual Lab
          </Link>
          <Link
            href="/coding"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0D1117] px-3.5 py-2 font-semibold text-stone-800 dark:text-slate-200 hover:border-amber-500 transition-colors"
          >
            &lt;/&gt; Open Java 21 Compiler
          </Link>
        </div>
      </div>

      {courses.length > 2 && (
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div className="relative flex-1">
            <input
              type="search"
              placeholder="Search by title or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full px-4 py-2.5 border border-stone-300 dark:border-white/10 rounded-xl bg-white dark:bg-[#0F1319] text-stone-900 dark:text-stone-100 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
              aria-label="Search courses"
            />
          </div>
          <select
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as typeof levelFilter)}
            className="px-4 py-2.5 border border-stone-300 dark:border-white/10 rounded-xl bg-white dark:bg-[#0F1319] text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
            aria-label="Filter by level"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-400" role="alert">
          <p>{error}</p>
          <button onClick={reloadCourses} className="mt-2 text-sm text-amber-500 underline hover:no-underline">Retry</button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7" aria-busy="true">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="border border-stone-200 dark:border-white/10 rounded-2xl overflow-hidden animate-pulse bg-white dark:bg-[#0D1117]">
              <div className="aspect-[16/9] bg-stone-200 dark:bg-white/10" />
              <div className="p-5 space-y-3">
                <div className="h-5 bg-stone-200 dark:bg-white/10 rounded w-3/4" />
                <div className="h-4 bg-stone-200 dark:bg-white/10 rounded w-full" />
                <div className="h-4 bg-stone-200 dark:bg-white/10 rounded w-2/3" />
                <div className="h-10 bg-stone-200 dark:bg-white/10 rounded-xl w-full mt-4" />
              </div>
            </div>
          ))}
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="text-center py-12">
          <h3 className="mt-2 text-lg font-medium text-stone-900 dark:text-stone-100">No courses found</h3>
          <p className="mt-1 text-stone-500 dark:text-stone-400">Try adjusting your search or filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7" role="list" aria-label="Courses">
          {filteredCourses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}

      {/* Included Platform Ecosystem Strip */}
      <section className="mt-14 rounded-2xl border border-stone-200/90 dark:border-white/10 bg-stone-50 dark:bg-[#0B1018] p-6 sm:p-8">
        <div className="mb-5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Included With Every Cohort
          </p>
          <h2 className="mt-1 text-xl sm:text-2xl font-bold text-stone-950 dark:text-white">
            More Than Videos — Your Complete Interactive DSA Workspace
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: '14-Chapter 2.5D Visual Lab',
              desc: 'Step-by-step visual walkthroughs with EN + Tenglish mentor explanations.',
              href: '/visualize',
            },
            {
              title: 'Java 21 Live Compiler',
              desc: 'Animate your own code with live Stack/Heap memory, pointers & DP tables.',
              href: '/coding',
            },
            {
              title: '480+ Company OA Sheet',
              desc: 'Curated basics-to-advanced roadmap with auto-judge testcases.',
              href: '/bank',
            },
            {
              title: 'Weekly Live Contests',
              desc: 'Timed placement-style contests to beat interview pressure.',
              href: '/contests',
            },
          ].map((tool) => (
            <Link
              key={tool.title}
              href={tool.href}
              className="group rounded-xl border border-stone-200/80 dark:border-white/10 bg-white dark:bg-[#0D1117] p-4 hover:border-amber-500/45 transition-colors"
            >
              <h3 className="text-sm font-bold text-stone-950 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                {tool.title} →
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600 dark:text-slate-400">
                {tool.desc}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
