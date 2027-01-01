import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const SESSION_COOKIE = 'learnandlearn_session';

export async function proxy(req: NextRequest) {
  if (
    process.env.NODE_ENV !== 'production' &&
    process.env.NEXT_PUBLIC_DEV_BYPASS === 'true'
  ) {
    return NextResponse.next();
  }

  const { pathname, search } = req.nextUrl;
  const fullPath = `${pathname}${search}`;
  const isAuthPage = pathname === '/login' || pathname === '/register';
  const isPublicRoute =
    pathname === '/' ||
    pathname === '/courses' ||
    pathname.startsWith('/courses/') ||
    pathname === '/notes' ||
    pathname.startsWith('/auth/') ||
    pathname === '/contact' ||
    pathname === '/privacy' ||
    pathname === '/refund-policy' ||
    pathname === '/terms';
  const isPrivilegedRoute = pathname.startsWith('/admin') || pathname.startsWith('/studio');
  const session = req.cookies.get(SESSION_COOKIE)?.value;

  if (isPublicRoute) {
    return NextResponse.next();
  }

  if (!session) {
    if (isAuthPage) {
      return NextResponse.next();
    }
    const loginUrl = new URL('/login', req.url);
    if (fullPath && fullPath !== '/') {
      loginUrl.searchParams.set('next', fullPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Validate session token against backend /api/v1/auth/me
  const apiBase = (
    process.env.API_INTERNAL_URL ||
    process.env.API_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'http://localhost:4000'
  ).replace(/\/+$/, '');
  try {
    const meRes = await fetch(`${apiBase}/api/v1/auth/me`, {
      headers: { Cookie: `${SESSION_COOKIE}=${session}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    if (meRes.status === 401 || meRes.status === 403) {
      if (isAuthPage) {
        const res = NextResponse.next();
        res.cookies.delete(SESSION_COOKIE);
        return res;
      }
      const loginUrl = new URL('/login', req.url);
      if (fullPath && fullPath !== '/') {
        loginUrl.searchParams.set('next', fullPath);
      }
      const res = NextResponse.redirect(loginUrl);
      res.cookies.delete(SESSION_COOKIE);
      return res;
    }

    if (!meRes.ok) {
      if (isPrivilegedRoute) {
        const loginUrl = new URL('/login', req.url);
        loginUrl.searchParams.set('next', fullPath);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.next();
    }

    const data = (await meRes.json().catch(() => null)) as {
      user?: { id: string; roles?: string[] };
    } | null;

    if (!data?.user?.id) {
      if (isPrivilegedRoute) {
        const loginUrl = new URL('/login', req.url);
        loginUrl.searchParams.set('next', fullPath);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.next();
    }

    if (isAuthPage) {
      const nextParam = req.nextUrl.searchParams.get('next');
      let targetUrl = new URL('/', req.url);
      if (
        nextParam &&
        nextParam.startsWith('/') &&
        !nextParam.startsWith('//') &&
        !nextParam.startsWith('/\\')
      ) {
        try {
          const candidate = new URL(nextParam, req.url);
          if (candidate.origin === req.nextUrl.origin) {
            targetUrl = candidate;
          }
        } catch {
          // Fall back to /my
        }
      }
      return NextResponse.redirect(targetUrl);
    }

    if (pathname.startsWith('/admin')) {
      const roles = data.user.roles ?? [];
      if (!roles.includes('admin')) {
        return NextResponse.redirect(new URL('/my', req.url));
      }
    } else if (pathname.startsWith('/studio')) {
      const roles = data.user.roles ?? [];
      const allowed =
        roles.includes('admin') ||
        roles.includes('mentor') ||
        roles.includes('instructor');
      if (!allowed) {
        return NextResponse.redirect(new URL('/my', req.url));
      }
    }
  } catch {
    if (isPrivilegedRoute) {
      const loginUrl = new URL('/login', req.url);
      loginUrl.searchParams.set('next', fullPath);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon\\.ico|icon\\.png|apple-icon\\.png|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|woff2?)$).*)',
  ],
};
