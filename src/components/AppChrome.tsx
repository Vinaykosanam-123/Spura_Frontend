'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ThemeToggle from '@/components/ThemeToggle';
import LogoutButton from '@/components/LogoutButton';
import SpuraLogo from '@/components/SpuraLogo';
import CommandPalette from '@/components/CommandPalette';
import { GoogleOneTap } from '@/components/GoogleOneTap';
import { api, AUTH_CHANGED_EVENT } from '@/lib/api';
import type { User } from '@/lib/types';

const STUDENT_PREFIXES = ['/my', '/practice', '/bank', '/contests', '/visualize', '/courses', '/coding', '/notes'];
// Routes that hard-require a session. /bank, /contests, /visualize, /courses and /coding
// switch to the student dashboard shell once signed in so students never get kicked out of their dashboard.
const AUTH_REQUIRED_PREFIXES = ['/my', '/practice'];

function matchesPrefix(path: string, prefixes: readonly string[]): boolean {
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

function isStudentPath(path: string): boolean {
  return matchesPrefix(path, STUDENT_PREFIXES);
}

function isAuthRequiredPath(path: string): boolean {
  return matchesPrefix(path, AUTH_REQUIRED_PREFIXES);
}

function isPracticeIdePath(path: string): boolean {
  return /^\/practice\/(?!mock(?:\/|$))[^/]+/.test(path);
}

const TABS = [
  { href: '/my', label: 'Dashboard', match: ['/my', '/my/progress', '/my/notifications', '/my/announcements'] },
  { href: '/my/courses', label: 'My Classroom', match: ['/my/courses', '/my/curriculum', '/my/lessons', '/my/questions'] },
  { href: '/my/live', label: 'Live & Recordings', match: ['/my/live', '/my/recordings'] },
  { href: '/bank', label: 'Practice & 450+ Sheet', match: ['/practice', '/bank', '/contests'] },
  { href: '/visualize', label: 'DSA Visualizers', match: ['/visualize'] },
  { href: '/notes', label: 'Java 21 Cheatsheets', match: ['/notes'] },
  { href: '/my/certificate', label: 'Certificate', match: ['/my/certificate'] },
  { href: '/my/orders', label: 'Orders & Billing', match: ['/my/orders'] },
  { href: '/my/settings', label: 'Settings', match: ['/my/settings'] },
  { href: '/my/feedback', label: 'Support & Feedback', match: ['/my/feedback'] },
] as const;

function getRoleBadge(roles?: string[]): string {
  if (!roles || roles.length === 0) return 'Student';
  if (roles.includes('admin')) return 'Admin';
  if (roles.includes('mentor') || roles.includes('instructor')) return 'Instructor';
  return 'Student';
}

function getInitials(name?: string, email?: string): string {
  const src = (name || email || 'U').trim();
  const parts = src.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return src.slice(0, 2).toUpperCase();
}

function StudentShell({
  children,
  user,
  authChecked,
}: {
  children: React.ReactNode;
  user: User | null;
  authChecked: boolean;
}) {
  const pathname = usePathname();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const isIdeRoute = pathname.startsWith('/coding') || isPracticeIdePath(pathname);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(!isIdeRoute);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('spura_sidebar_open');
      if (saved === 'true') setSidebarOpen(true);
      else if (saved === 'false') setSidebarOpen(false);
    } catch {
      // Ignore storage errors
    }
  }, []);
  const toggleSidebar = () => {
    setSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('spura_sidebar_open', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };
  const menuOpen = openMenuPath === pathname;
  const setMenuOpen = (next: boolean) => setOpenMenuPath(next ? pathname : null);
  const linkCls = (active: boolean) =>
    `flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
      active
        ? 'bg-amber-500 text-stone-950 font-semibold'
        : 'text-stone-600 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/5'
    }`;
  const isActive = (t: (typeof TABS)[number]) =>
    t.href === '/my'
      ? pathname === '/my' ||
        pathname.startsWith('/my/progress') ||
        pathname.startsWith('/my/notifications') ||
        pathname.startsWith('/my/announcements')
      : t.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));

  const isAdmin = Boolean(user?.roles?.includes('admin'));
  const isStaff =
    isAdmin ||
    Boolean(user?.roles?.includes('mentor') || user?.roles?.includes('instructor'));

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuPath(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#090C10] text-stone-900 dark:text-slate-50">
      {/* Desktop top header (fixed to viewport) */}
      <header className="hidden md:block fixed top-0 left-0 right-0 z-50 border-b border-stone-200 dark:border-white/10 bg-white dark:bg-[#080B11]">
        <nav className="px-4 h-16 flex items-center gap-3" aria-label="Brand">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50 dark:bg-white/[0.04] text-stone-700 dark:text-slate-200 hover:border-amber-500/50 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link href="/my" className="flex items-center gap-2.5 shrink-0" aria-label="SPURA Dashboard">
            <SpuraLogo size="md" />
          </Link>
          <div className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-stone-200 dark:border-white/10 text-xs font-medium">
            <Link
              href="/courses"
              className="px-3 py-1.5 rounded-lg text-stone-600 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
            >
              Courses
            </Link>
            <Link
              href="/coding"
              className="px-3 py-1.5 rounded-lg text-stone-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
            >
              Coding Compiler
            </Link>
            <Link
              href="/visualize"
              className="px-3 py-1.5 rounded-lg text-stone-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
            >
              Visual Lab (14 Ch)
            </Link>
            <Link
              href="/bank"
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                pathname.startsWith('/bank')
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-semibold'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/5'
              }`}
            >
              450+ Sheet
            </Link>
            <Link
              href="/contests"
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                pathname.startsWith('/contests')
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-semibold'
                  : 'text-stone-600 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/5'
              }`}
            >
              Contests
            </Link>
          </div>
          <div className="flex-1" />
          <CommandPalette />
          <ThemeToggle />
          {user ? (
            <div className="flex items-center gap-2.5 ml-2 pl-2 border-l border-stone-200 dark:border-white/10">
              <div
                className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10"
                title={`Verified session: ${user.email}`}
              >
                <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-bold">
                  {getInitials(user.fullName, user.email)}
                  <span
                    className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 ring-2 ring-white dark:ring-[#080B11]"
                    title="Verified User"
                  />
                </span>
                <span className="text-xs font-medium text-stone-800 dark:text-slate-200 max-w-[130px] truncate">
                  {user.fullName || user.email}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                  {getRoleBadge(user.roles)}
                </span>
              </div>
              <LogoutButton />
            </div>
          ) : authChecked ? (
            <div className="flex items-center gap-2 ml-2">
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-stone-700 dark:text-slate-200 hover:text-stone-950 dark:hover:text-white border border-stone-300 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 transition-colors"
              >
                Sign up
              </Link>
            </div>
          ) : null}
        </nav>
      </header>
      {/* Mobile top bar (fixed to viewport) */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-50 border-b border-stone-200 dark:border-white/10 bg-white dark:bg-[#080B11]">
        <nav className="px-4 h-16 flex items-center" aria-label="Student">
          <Link href="/my" className="flex items-center gap-2" aria-label="SPURA Dashboard">
            <SpuraLogo size="sm" />
          </Link>
          <div className="flex-1" />
          <CommandPalette />
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            className="ml-1 flex h-10 w-10 items-center justify-center rounded-xl text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10 text-xl"
          >
            ☰
          </button>
        </nav>
      </header>
      <div className="flex-1 md:flex min-h-0 pt-16">
        {menuOpen && (
          <div className="md:hidden fixed inset-0 z-[60]" role="dialog" aria-label="Menu">
            <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} />
            <div className="absolute left-0 top-0 bottom-0 w-64 bg-white dark:bg-[#0F1319] border-r border-stone-200 dark:border-white/10 p-4 flex flex-col gap-1 overflow-y-auto">
              <div className="flex items-center justify-between px-2 py-2 mb-1">
                <SpuraLogo size="sm" />
                <button
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/10 text-xl"
                >
                  ✕
                </button>
              </div>
              {user && (
                <div className="mb-2 px-3 py-2 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10">
                  <p className="text-xs font-semibold text-stone-900 dark:text-white truncate">{user.fullName}</p>
                  <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate">{user.email}</p>
                </div>
              )}
              {TABS.map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isActive(t) ? 'page' : undefined}
                  className={linkCls(isActive(t))}
                >
                  {t.label}
                </Link>
              ))}
              <div className="mt-3 pt-3 border-t border-stone-200 dark:border-white/10 flex flex-col gap-1">
                <Link href="/coding" onClick={() => setMenuOpen(false)} className={linkCls(pathname.startsWith('/coding'))}>
                  Coding Compiler
                </Link>
                <Link href="/courses" onClick={() => setMenuOpen(false)} className={linkCls(pathname.startsWith('/courses'))}>
                  Courses
                </Link>
                {isStaff && (
                  <Link href="/studio" onClick={() => setMenuOpen(false)} className={linkCls(pathname.startsWith('/studio'))}>
                    Course Studio
                  </Link>
                )}
                {isAdmin && (
                  <Link href="/admin" onClick={() => setMenuOpen(false)} className={linkCls(pathname.startsWith('/admin'))}>
                    Admin Console
                  </Link>
                )}
              </div>
              <div className="flex-1" />
              <div className="px-2 py-2">
                {user ? (
                  <LogoutButton />
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/login"
                      onClick={() => setMenuOpen(false)}
                      className="w-full py-2 text-center rounded-xl text-xs font-semibold border border-stone-300 dark:border-white/15 text-stone-900 dark:text-white"
                    >
                      Log in
                    </Link>
                    <Link
                      href="/register"
                      onClick={() => setMenuOpen(false)}
                      className="w-full py-2 text-center rounded-xl text-xs font-bold bg-amber-500 text-stone-950"
                    >
                      Sign up
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {/* Desktop left sidebar (collapsible via top-left toggle so students can expand/collapse anytime) */}
        <aside
          aria-hidden={!sidebarOpen}
          className={`hidden md:flex md:fixed md:top-16 md:left-0 md:bottom-0 md:z-40 w-60 shrink-0 flex-col border-r border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319] p-4 gap-1 overflow-y-auto transition-transform duration-200 ease-out ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
          }`}
        >
          <nav className="flex flex-col gap-1" aria-label="Student">
            {TABS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                aria-current={isActive(t) ? 'page' : undefined}
                className={linkCls(isActive(t))}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 pt-4 border-t border-stone-200 dark:border-white/10 flex flex-col gap-1">
            <p className="px-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-500">
              Interactive Labs
            </p>
            <Link href="/coding" className={linkCls(pathname.startsWith('/coding'))}>
              Coding Compiler
            </Link>
            <Link href="/courses" className={linkCls(pathname.startsWith('/courses'))}>
              Courses
            </Link>
            {isStaff && (
              <Link href="/studio" className={linkCls(pathname.startsWith('/studio'))}>
                Course Studio
              </Link>
            )}
            {isAdmin && (
              <Link href="/admin" className={linkCls(pathname.startsWith('/admin'))}>
                Admin Console
              </Link>
            )}
          </div>
        </aside>
        <div
          className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 ease-out ${
            sidebarOpen ? 'md:pl-60' : 'md:pl-0'
          }`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const SITE_NAV_ITEMS = [
  { href: '/#batch-2', label: 'Batch 2.0', match: [], cls: 'hidden xl:inline-flex' },
  { href: '/courses', label: 'Courses', match: ['/courses'], cls: 'hidden md:inline-flex' },
  { href: '/coding', label: 'Compiler', match: ['/coding'], cls: 'hidden md:inline-flex' },
  { href: '/visualize', label: 'Visualizers', match: ['/visualize'], cls: 'hidden md:inline-flex' },
  { href: '/bank', label: '450+ Sheet', match: ['/bank', '/practice'], cls: 'hidden lg:inline-flex' },
  { href: '/contests', label: 'Contests', match: ['/contests'], cls: 'hidden lg:inline-flex' },
] as const;

function SiteHeader({ user, authChecked }: { user: User | null; authChecked: boolean }) {
  const pathname = usePathname();
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const mobileMenuOpen = openMenuPath === pathname;
  const setMobileMenuOpen = (next: boolean) => setOpenMenuPath(next ? pathname : null);
  const isAdmin = Boolean(user?.roles?.includes('admin'));
  const isStaff =
    isAdmin ||
    Boolean(user?.roles?.includes('mentor') || user?.roles?.includes('instructor'));

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuPath(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-50 border-b border-stone-200 dark:border-white/10 bg-white dark:bg-[#080B11]">
      <nav
        className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2"
        aria-label="Main"
      >
        <Link href="/" className="flex items-center gap-2 group shrink-0" aria-label="SPURA home">
          <SpuraLogo size="md" badge="Batch 2.0" />
        </Link>

        <div className="flex items-center gap-1 sm:gap-1.5">
          {SITE_NAV_ITEMS.map((item) => {
            const active = item.match.some((m) => pathname === m || pathname.startsWith(`${m}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`${item.cls} px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 font-semibold'
                    : 'text-stone-600 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/5 border border-transparent'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <ThemeToggle />

          {user ? (
            <div className="flex items-center gap-1.5 ml-1">
              {isStaff && (
                <Link
                  href="/studio"
                  className="hidden lg:inline-flex h-9 items-center px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 hover:bg-amber-500/20 transition-colors"
                >
                  Studio
                </Link>
              )}
              <Link
                href="/my"
                title={`Signed in as ${user.fullName} (${user.email})`}
                className="inline-flex h-9 items-center gap-1.5 px-2.5 sm:px-3 rounded-xl bg-stone-100 dark:bg-white/[0.06] hover:bg-stone-200/80 dark:hover:bg-white/[0.1] border border-stone-200 dark:border-white/15 text-xs font-semibold text-stone-900 dark:text-white transition-colors"
              >
                <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-stone-950 text-[10px] font-extrabold">
                  {getInitials(user.fullName, user.email)}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 ring-2 ring-white dark:ring-[#080B11]" />
                </span>
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {user.fullName || 'My Space'}
                </span>
              </Link>
              <span className="hidden sm:inline-flex">
                <LogoutButton />
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 ml-1">
              <Link
                href="/login"
                className="inline-flex h-9 items-center px-2.5 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold text-stone-700 dark:text-slate-200 hover:text-stone-950 dark:hover:text-white border border-stone-300 dark:border-white/15 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="glow-btn inline-flex h-9 items-center px-2.5 sm:px-3.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950 text-xs sm:text-sm font-bold shadow-lg shadow-amber-500/25 hover:opacity-95 transition-opacity"
              >
                Sign up
              </Link>
            </div>
          )}

          {/* Mobile & Tablet Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden ml-0.5 flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200 dark:border-white/10 text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/10 text-lg"
          >
            ☰
          </button>
          {!authChecked && <span className="sr-only">Checking session</span>}
        </div>
      </nav>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-[70]" role="dialog" aria-label="Navigation menu">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed right-0 top-0 bottom-0 w-72 max-w-[85vw] bg-white dark:bg-[#0F1319] border-l border-stone-200 dark:border-white/10 p-4 flex flex-col gap-1.5 overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-stone-200 dark:border-white/10">
              <div className="flex items-center gap-2">
                <SpuraLogo size="sm" />
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            {user && (
              <div className="mb-2 px-3 py-2.5 rounded-xl bg-stone-100 dark:bg-white/[0.04] border border-stone-200 dark:border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-stone-900 dark:text-white truncate">{user.fullName}</p>
                  <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    {getRoleBadge(user.roles)}
                  </span>
                </div>
                <p className="text-[11px] text-stone-500 dark:text-slate-400 truncate mt-0.5">{user.email}</p>
              </div>
            )}

            <Link
              href="/courses"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              Courses
            </Link>
            <Link
              href="/coding"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              Coding Compiler &amp; Tracer
            </Link>
            <Link
              href="/visualize"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              14-Chapter Visual DSA Lab
            </Link>
            <Link
              href="/bank"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              450+ Company Problem Sheet
            </Link>
            <Link
              href="/contests"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              Live Contests Arena
            </Link>

            {user && (
              <Link
                href="/my"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/25"
              >
                My Study Space →
              </Link>
            )}
            {isStaff && (
              <Link
                href="/studio"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                Course Studio
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-stone-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                Admin Console
              </Link>
            )}

            <div className="flex-1" />
            <div className="pt-3 mt-3 border-t border-stone-200 dark:border-white/10">
              {user ? (
                <LogoutButton />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 text-center rounded-xl text-xs font-semibold border border-stone-300 dark:border-white/15 text-stone-900 dark:text-white hover:bg-stone-100 dark:hover:bg-white/5"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 text-center rounded-xl text-xs font-bold bg-amber-500 text-stone-950"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function SiteFooter({ user }: { user: User | null }) {
  const roles = user?.roles ?? [];
  const isAdmin = roles.includes('admin');
  const isInstructor = isAdmin || roles.includes('mentor') || roles.includes('instructor');

  return (
    <footer className="border-t border-stone-200 dark:border-stone-800/80 bg-stone-100 dark:bg-[#080B11] py-12 text-stone-600 dark:text-stone-400">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <SpuraLogo size="md" />
            </div>
            <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              India&apos;s first visual algorithmic learning platform. Placement bootcamp in Telugu
              &amp; English with live classes and diagrammatic compiler.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-stone-300 mb-3">
              Platform
            </h4>
            <div className="flex flex-col gap-2 text-xs">
              <Link href="/login" className="hover:text-stone-950 dark:hover:text-white">
                Student Login
              </Link>
              <Link href="/register" className="hover:text-stone-950 dark:hover:text-white">
                Create Account (Sign Up)
              </Link>
              <Link href="/courses" className="hover:text-stone-950 dark:hover:text-white">
                16-Week Curriculum
              </Link>
              <Link href="/visualize" className="hover:text-stone-950 dark:hover:text-white">
                Interactive Visualizer
              </Link>
              <Link href="/bank" className="hover:text-stone-950 dark:hover:text-white">
                450+ Problem Sheet
              </Link>
            </div>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-stone-300 mb-3">
              Visualizers
            </h4>
            <div className="flex flex-col gap-2 text-xs">
              <Link href="/visualize?tab=sorting" className="hover:text-stone-950 dark:hover:text-white">
                Sorting &amp; Arrays
              </Link>
              <Link href="/visualize?tab=linked-list" className="hover:text-stone-950 dark:hover:text-white">
                Linked List Inversion
              </Link>
              <Link href="/visualize?tab=bst" className="hover:text-stone-950 dark:hover:text-white">
                Binary Search Tree
              </Link>
              <Link href="/visualize?tab=stack-queue" className="hover:text-stone-950 dark:hover:text-white">
                Stack &amp; Queue LIFO
              </Link>
              <Link href="/visualize?tab=graph" className="hover:text-stone-950 dark:hover:text-white">
                Graph BFS/DFS
              </Link>
            </div>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-800 dark:text-stone-300 mb-3">
              Support &amp; Policies
            </h4>
            <div className="flex flex-col gap-2 text-xs">
              <Link href="/contact" className="hover:text-stone-950 dark:hover:text-white">
                Contact &amp; Support
              </Link>
              <Link href="/refund-policy" className="hover:text-stone-950 dark:hover:text-white">
                Refund &amp; Cancellation Policy
              </Link>
              <a href="mailto:noreply@spura.co.in" className="text-stone-500 hover:text-stone-900 dark:hover:text-white">
                noreply@spura.co.in
              </a>
              {isInstructor && (
                <Link href="/studio" className="text-amber-700 dark:text-amber-400 hover:text-amber-600 dark:hover:text-amber-300 font-semibold">
                  Course Studio →
                </Link>
              )}
              {isAdmin && (
                <Link href="/admin" className="hover:text-stone-950 dark:hover:text-white font-semibold">
                  Admin Console →
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="pt-6 border-t border-stone-200 dark:border-stone-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
          <p>© 2026 SPURA. All rights reserved. Crafted for engineers.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/privacy" className="hover:text-stone-900 dark:hover:text-stone-300">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-stone-900 dark:hover:text-stone-300">
              Terms of Service
            </Link>
            <Link href="/refund-policy" className="hover:text-stone-900 dark:hover:text-stone-300">
              Refund Policy
            </Link>
            <Link href="/contact" className="hover:text-stone-900 dark:hover:text-stone-300">
              Contact Us
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

let cachedUser: User | null = null;
let cachedHasPaidAccess = false;
let cachedAt = 0;
const AUTH_CACHE_TTL_MS = 60_000;

function isStaffUser(u: User | null): boolean {
  if (!u?.roles) return false;
  return (
    u.roles.includes('admin') ||
    u.roles.includes('mentor') ||
    u.roles.includes('instructor')
  );
}

function isUnpaidLockedDashboardPath(pathname: string): boolean {
  if (!pathname.startsWith('/my')) return false;
  if (
    pathname.startsWith('/my/orders') ||
    pathname.startsWith('/my/settings') ||
    pathname.startsWith('/my/feedback')
  ) {
    return false;
  }
  return true;
}

function LockedDashboardGate({ user }: { user: User }) {
  return (
    <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-14 sm:py-20">
      <div className="rounded-3xl border border-stone-200 dark:border-white/10 bg-white dark:bg-[#0D1117] p-7 sm:p-10 text-center shadow-xl">
        <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 border border-amber-500/30 text-2xl">
          🔒
        </div>
        <p className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">
          Enrolled Students Only
        </p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-stone-950 dark:text-white">
          Unlock Your Full SPURA Dashboard
        </h1>
        <p className="mt-2.5 max-w-xl mx-auto text-sm leading-relaxed text-stone-600 dark:text-slate-400">
          Hi <strong>{user.fullName || user.email}</strong> — your account is signed in, but you
          don&apos;t have an active paid Batch 2.0 enrollment yet. Enroll to unlock your full
          classroom, left sidebar, live classes, recordings, and certificate.
        </p>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left max-w-lg mx-auto text-xs">
          {[
            '🔒 My Classroom & 16-Week Roadmap',
            '🔒 Live Classes & 1080p HD Recordings',
            '🔒 480+ Company OA Sheet & Auto-Judge',
            '🔒 Official SPURA PDF Certificate',
          ].map((item) => (
            <div
              key={item}
              className="rounded-xl border border-stone-200/80 dark:border-white/10 bg-stone-50 dark:bg-[#080B10] px-3.5 py-2.5 font-medium text-stone-700 dark:text-slate-300"
            >
              {item}
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/courses/complete-placement-batch-2#enroll"
            className="w-full sm:w-auto inline-flex h-11 items-center justify-center rounded-xl bg-amber-500 hover:bg-amber-400 px-6 text-sm font-extrabold text-stone-950 shadow-sm transition-colors"
          >
            Enroll Now — ₹2,399 (1 Yr) or ₹750/mo →
          </Link>
          <Link
            href="/my/orders"
            className="w-full sm:w-auto inline-flex h-11 items-center justify-center rounded-xl border border-stone-300 dark:border-white/15 bg-white dark:bg-[#0F1319] px-5 text-sm font-semibold text-stone-800 dark:text-slate-200 hover:border-amber-500 transition-colors"
          >
            Check My Orders &amp; Billing
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(() => cachedUser);
  const [hasPaidAccess, setHasPaidAccess] = useState<boolean>(() => cachedHasPaidAccess);
  const [authChecked, setAuthChecked] = useState(() => cachedAt > 0);

  const refreshEnrollmentAccess = async (nextUser: User | null): Promise<boolean> => {
    if (!nextUser) return false;
    if (isStaffUser(nextUser)) return true;
    try {
      const enrRes = await api.enrollments();
      const now = Date.now();
      return (enrRes.enrollments ?? []).some(
        (e) =>
          e.state === 'active' &&
          (!e.accessExpiresAt || new Date(e.accessExpiresAt).getTime() > now),
      );
    } catch {
      return false;
    }
  };

  useEffect(() => {
    const onAuthChanged = (event: Event) => {
      const nextUser = (event as CustomEvent<{ user: User | null }>).detail?.user ?? null;
      cachedUser = nextUser;
      cachedAt = Date.now();
      setUser(nextUser);
      setAuthChecked(true);
      void refreshEnrollmentAccess(nextUser).then((paid) => {
        cachedHasPaidAccess = paid;
        setHasPaidAccess(paid);
      });
    };
    window.addEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
    return () => window.removeEventListener(AUTH_CHANGED_EVENT, onAuthChanged);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const isAuthBoundary =
      pathname === '/login' ||
      pathname === '/register' ||
      pathname.startsWith('/my/orders') ||
      pathname.startsWith('/my/settings') ||
      pathname.startsWith('/admin');
    const isFresh = cachedAt > 0 && Date.now() - cachedAt < AUTH_CACHE_TTL_MS;

    if (isFresh && !isAuthBoundary) {
      if (!cachedUser && isAuthRequiredPath(pathname)) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      }
      return;
    }

    api
      .meOptional()
      .then(async (res) => {
        if (cancelled) return;
        const nextUser = res.user ?? null;
        const paid = await refreshEnrollmentAccess(nextUser);
        if (cancelled) return;
        cachedUser = nextUser;
        cachedHasPaidAccess = paid;
        cachedAt = Date.now();
        setUser(nextUser);
        setHasPaidAccess(paid);
        setAuthChecked(true);
        if (!nextUser && isAuthRequiredPath(pathname)) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          cachedUser = null;
          cachedHasPaidAccess = false;
          cachedAt = Date.now();
          setUser(null);
          setHasPaidAccess(false);
          setAuthChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  // ONLY paid enrolled students (plus Admin/Mentor staff) get the StudentShell Dashboard & left sidebar.
  // Non-paid logged-in students see only the top ribbon (SiteHeader), with /my/* dashboard routes locked.
  const fullScreenIde = pathname.startsWith('/coding') || isPracticeIdePath(pathname);
  const useStudentShell = isStudentPath(pathname) && Boolean(user) && hasPaidAccess;

  if (useStudentShell) {
    return (
      <StudentShell user={user} authChecked={authChecked}>
        {children}
      </StudentShell>
    );
  }
  const isAuthScreen =
    pathname === '/login' || pathname === '/register' || pathname.startsWith('/auth/');

  if (isAuthScreen) {
    return <div className="min-h-screen flex flex-col">{children}</div>;
  }

  const showLockedDashboard =
    authChecked && Boolean(user) && !hasPaidAccess && isUnpaidLockedDashboardPath(pathname);

  return (
    <>
      <GoogleOneTap enabled={authChecked && !user} />
      <SiteHeader user={user} authChecked={authChecked} />
      <div className="flex-1 flex flex-col">
        {showLockedDashboard && user ? <LockedDashboardGate user={user} /> : children}
      </div>
      {!fullScreenIde &&
        !pathname.startsWith('/admin') &&
        !pathname.startsWith('/studio') && <SiteFooter user={user} />}
    </>
  );
}
