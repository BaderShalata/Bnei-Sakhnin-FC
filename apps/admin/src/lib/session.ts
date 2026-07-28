import 'server-only';
import { cookies } from 'next/headers';

/**
 * Session cookie handling.
 *
 * The tokens issued by the API are stored in an httpOnly cookie and never exposed to
 * client JavaScript. This is the whole reason the admin talks to the API through server
 * components and server actions rather than from the browser: a token in localStorage is
 * readable by any script that manages to run on the page, and an admin session is the
 * most valuable credential in the system.
 *
 * `cookies()` is async in Next 16 — the synchronous form was removed, not merely
 * deprecated.
 */

const COOKIE_NAME = 'sakhnin_admin_session';

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export async function createSession(tokens: SessionTokens): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, JSON.stringify(tokens), {
    httpOnly: true,
    // Not in local development, where there is no TLS and the cookie would be dropped.
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function readSession(): Promise<SessionTokens | null> {
  const raw = (await cookies()).get(COOKIE_NAME)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as SessionTokens;
    return parsed.accessToken ? parsed : null;
  } catch {
    // A malformed cookie is treated as no session rather than an error: the user should
    // land on the login page, not a stack trace.
    return null;
  }
}

export async function destroySession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
