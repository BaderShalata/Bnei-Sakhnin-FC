import { NextResponse, type NextRequest } from 'next/server';

import { apiUrl } from './lib/api-url';

/**
 * Route protection, and the one place the session is kept alive.
 *
 * Renamed from `middleware.ts` in Next 16; the export must be named `proxy`.
 *
 * The redirect half is a convenience, **not** an access control mechanism. It only checks
 * that a session cookie exists — validating it on every asset request would mean an API
 * round trip per request. The Next documentation is explicit that Server Actions are POST
 * requests reachable independently of routing, so anything excluded by the matcher is
 * simply not covered. Real enforcement lives in the data access layer (every page and
 * action calls requireUser/requirePermission) and, authoritatively, in the API itself.
 *
 * ## Why refreshing happens here
 *
 * The access token lives fifteen minutes; the session cookie lives thirty days. Nothing
 * refreshed it, so **fifteen minutes after signing in every page entered an infinite
 * redirect loop**: the page's `requireUser` got a 401, redirected to /login, and this
 * proxy — seeing a session cookie still present — redirected straight back. The operator
 * was shown Chrome's "redirected you too many times. Try deleting your cookies", with a
 * perfectly good refresh token sitting in that very cookie, unused.
 *
 * It has to happen here because a Server Component cannot set a cookie during render;
 * only middleware and Server Actions can. Refreshing inside `apiFetch` would obtain a new
 * token and have nowhere to keep it, so the next request would refresh again — and since
 * the API rotates refresh tokens and revokes the family when an already-rotated one is
 * presented, that is not merely wasteful. It is how an operator gets signed out of every
 * device at once.
 */

const COOKIE_NAME = 'sakhnin_admin_session';

/**
 * Refresh this far ahead of expiry.
 *
 * A token that expires midway through a render is a 401 that render cannot recover from,
 * so the margin has to comfortably exceed the slowest page.
 */
const REFRESH_MARGIN_SECONDS = 60;

interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

function parse(raw: string | undefined): SessionTokens | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SessionTokens;
    return parsed.accessToken && parsed.refreshToken ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Seconds until expiry, from the token's own `exp`.
 *
 * Decoded, not verified. Verifying would need the API's signing key in the admin, and
 * would prove nothing — the API verifies every request regardless. This only decides when
 * to ask for a new token, and anything unparseable counts as expired so it is refreshed
 * rather than used and rejected.
 */
function secondsUntilExpiry(accessToken: string): number {
  const payload = accessToken.split('.')[1];
  if (!payload) return 0;
  try {
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(json) as { exp?: number };
    if (typeof claims.exp !== 'number') return 0;
    return Math.max(0, claims.exp - Math.floor(Date.now() / 1000));
  } catch {
    return 0;
  }
}

type RefreshOutcome =
  | { status: 'fresh'; tokens: SessionTokens }
  | { status: 'rejected' }
  | { status: 'unavailable' };

async function refresh(refreshToken: string): Promise<RefreshOutcome> {
  // Outside the try, like the one in `api-client.ts`: a refusal from `apiUrl()` is a
  // configuration fault, and reporting it as an unreachable API is what sends an operator
  // to stare at a healthy one. Still `unavailable` — a bad address is emphatically not a
  // rejected session, and signing the operator out over it would be the worst answer — but
  // the reason reaches the log instead of vanishing.
  let baseUrl: string;
  try {
    baseUrl = apiUrl();
  } catch (error) {
    console.error(
      '[admin] API_URL is unusable:',
      error instanceof Error ? error.message : error,
    );
    return { status: 'unavailable' };
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      cache: 'no-store',
    });
  } catch {
    // The API is unreachable. Deliberately *not* treated as a rejected session: signing
    // an operator out because the network hiccuped would lose their place for no reason,
    // and their token is most likely still perfectly valid.
    return { status: 'unavailable' };
  }

  if (response.status === 401 || response.status === 403) return { status: 'rejected' };
  if (!response.ok) return { status: 'unavailable' };

  const body = (await response.json().catch(() => null)) as SessionTokens | null;
  return body?.accessToken && body.refreshToken
    ? { status: 'fresh', tokens: body }
    : { status: 'unavailable' };
}

function toLogin(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL('/login', request.nextUrl));
  // Clearing the cookie is what stops the loop. Redirecting to /login while leaving
  // behind a cookie this proxy will bounce back on is precisely the bug above.
  response.cookies.delete(COOKIE_NAME);
  return response;
}

export default async function proxy(request: NextRequest): Promise<NextResponse> {
  // The route that clears the cookie must be reachable while a cookie still exists, or it
  // can never be reached at all.
  if (request.nextUrl.pathname === '/logout') return NextResponse.next();

  const isLoginPage = request.nextUrl.pathname === '/login';
  const session = parse(request.cookies.get(COOKIE_NAME)?.value);

  if (!session) {
    // No cookie, or a malformed one. Deleted rather than merely redirected past, so a
    // corrupt cookie cannot bounce forever either.
    return isLoginPage ? NextResponse.next() : toLogin(request);
  }

  if (secondsUntilExpiry(session.accessToken) > REFRESH_MARGIN_SECONDS) {
    return isLoginPage
      ? NextResponse.redirect(new URL('/', request.nextUrl))
      : NextResponse.next();
  }

  const outcome = await refresh(session.refreshToken);

  // Genuinely signed out: expired beyond recovery, or the family was revoked.
  if (outcome.status === 'rejected') return toLogin(request);

  // The API is down. Let the request through with the token it has, so the page shows its
  // own error state — which says something true and offers a retry — rather than bouncing
  // the operator to a login page that cannot log them in either.
  if (outcome.status === 'unavailable') return NextResponse.next();

  const response = isLoginPage
    ? NextResponse.redirect(new URL('/', request.nextUrl))
    : NextResponse.next();

  const value = JSON.stringify(outcome.tokens);
  response.cookies.set(COOKIE_NAME, value, {
    httpOnly: true,
    // Not in local development, where there is no TLS and the cookie would be dropped.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });

  // The cookie on the *request* is what this render will read, so it has to be updated
  // too — otherwise the page fetches with the token that was just rotated away, gets a
  // 401, and the whole exercise achieves nothing.
  request.cookies.set(COOKIE_NAME, value);

  return response;
}

export const config = {
  // Static assets excluded: without a matcher the proxy runs on every request including
  // CSS and JS, which would redirect them to the login page and break the login page.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|woff2)$).*)'],
};
