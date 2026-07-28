import { NextResponse, type NextRequest } from 'next/server';

/**
 * Route protection.
 *
 * Renamed from `middleware.ts` in Next 16; the export must be named `proxy`.
 *
 * This is a redirect convenience, **not** an access control mechanism. It only checks
 * that a session cookie exists — it does not validate it, because doing so here would
 * mean an API round trip on every asset request.
 *
 * The Next documentation is explicit that Server Actions are POST requests reachable
 * independently of routing, so anything excluded by the matcher is simply not covered.
 * Real enforcement lives in the data access layer (every page and action calls
 * requireUser/requirePermission) and, authoritatively, in the API itself.
 */
export default function proxy(request: NextRequest): NextResponse {
  const hasSessionCookie = request.cookies.has('sakhnin_admin_session');
  const isLoginPage = request.nextUrl.pathname === '/login';

  if (!hasSessionCookie && !isLoginPage) {
    const url = new URL('/login', request.nextUrl);
    return NextResponse.redirect(url);
  }

  if (hasSessionCookie && isLoginPage) {
    return NextResponse.redirect(new URL('/', request.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  // Static assets excluded: without a matcher the proxy runs on every request including
  // CSS and JS, which would redirect them to the login page and break the login page.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|woff2)$).*)'],
};
