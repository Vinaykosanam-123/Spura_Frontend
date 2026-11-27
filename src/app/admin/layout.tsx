'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import SpuraLogo from '@/components/SpuraLogo';

const ADMIN_NAV = [
  { href: '/admin', label: 'Overview', exact: true },
  { href: '/admin/users', label: 'Users & RBAC' },
  { href: '/admin/courses', label: 'Courses & Pricing' },
  { href: '/admin/batches', label: 'Batches & Mentors' },
  { href: '/admin/enrollments', label: 'Enrollments' },
  { href: '/admin/curriculum', label: 'Curriculum' },
  { href: '/admin/live', label: 'Live & Recordings' },
  { href: '/admin/questions', label: 'Questions' },
  { href: '/admin/announcements', label: 'Announcements' },
  { href: '/admin/contests', label: 'Contests' },
  { href: '/admin/commerce', label: 'Commerce & Refunds' },
  { href: '/admin/feedback', label: 'Feedback Inbox' },
] as const;

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isActive = (item: { href: string; exact?: boolean }) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const linkCls = (active: boolean) =>
    `flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
      active
        ? 'bg-amber-500 text-stone-950 font-semibold'
        : 'text-stone-600 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-200/60 dark:hover:bg-white/5'
    }`;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Mobile horizontal admin nav */}
      <nav
        aria-label="Admin sections"
        className="md:hidden sticky top-16 z-40 flex items-center gap-1.5 overflow-x-auto px-4 py-2.5 border-b border-stone-200 dark:border-white/10 bg-white/95 dark:bg-[#0F1319]/95 backdrop-blur-md"
      >
        {ADMIN_NAV.map((item) => {
          const active = isActive(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                active
                  ? 'bg-amber-500 text-stone-950 font-semibold'
                  : 'border border-stone-200 dark:border-white/10 text-stone-600 dark:text-slate-300'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="flex-1 md:flex min-h-0">
        {/* Desktop fixed left sidebar */}
        <aside className="hidden md:flex md:fixed md:top-16 md:left-0 md:bottom-0 md:z-40 w-60 shrink-0 flex-col border-r border-stone-200 dark:border-white/10 bg-white dark:bg-[#0F1319]/95 backdrop-blur-md p-4 gap-1 overflow-y-auto">
          <div className="flex items-center gap-2 px-3.5 pb-2 mb-1 border-b border-stone-200/70 dark:border-white/10">
            <SpuraLogo variant="icon" size="sm" />
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500 dark:text-slate-400">
              Admin Console
            </p>
          </div>
          <nav className="flex flex-col gap-1" aria-label="Admin">
            {ADMIN_NAV.map((item) => {
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={linkCls(active)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-4 pt-4 border-t border-stone-200 dark:border-white/10 flex flex-col gap-1">
            <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-500">
              Workspaces
            </p>
            <Link href="/studio" className={linkCls(false)}>
              Course Studio →
            </Link>
            <Link href="/my" className={linkCls(false)}>
              Student Dashboard →
            </Link>
          </div>
        </aside>

        <div className="flex-1 flex flex-col min-w-0 md:pl-60">{children}</div>
      </div>
    </div>
  );
}
