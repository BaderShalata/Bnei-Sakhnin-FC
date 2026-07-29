import { NextResponse, type NextRequest } from 'next/server';

/**
 * Clears the session cookie and sends the operator to the login page.
 *
 * It exists because a Server Component cannot delete a cookie during render, and
 * `requireUser` needs to. Redirecting straight to /login while leaving the cookie in place
 * produced an infinite loop: the proxy saw a session cookie, bounced back to the page, the
 * page found the session invalid, redirected to /login again.
 *
 * A route handler can set cookies, so this is the one place a render can hand off to when
 * it needs the session gone. It is a GET rather than a POST on purpose — a redirect
 * target has to be reachable by navigation — which is safe here because it destroys only
 * the caller's own cookie and grants nothing.
 */
export function GET(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(new URL('/login', request.nextUrl));
  response.cookies.delete('sakhnin_admin_session');
  return response;
}
