import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';
import { adminConfig, SESSION_COOKIE } from './lib/admin/config';
import { verifySessionToken } from './lib/admin/token';

/**
 * Locale negotiation. Next 16 renamed this convention from `middleware` to
 * `proxy`; next-intl's factory is unchanged.
 */
const intl = createMiddleware(routing);

/**
 * The admin has no locale, so it must not reach next-intl, which would
 * redirect /admin to /en/admin. This check is only the early redirect: the
 * pages verify the session again themselves (lib/admin/session.ts).
 */
async function adminGate(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
    adminConfig(),
  );
  const isLogin = pathname === '/admin/login';

  if (isLogin && signedIn) return NextResponse.redirect(new URL('/admin', request.url));
  if (!isLogin && !signedIn) {
    const login = new URL('/admin/login', request.url);
    if (pathname !== '/admin') login.searchParams.set('next', pathname);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return adminGate(request);
  return intl(request);
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
