import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';

import { apiFetch } from './api-client';
import type { ApiOk } from './contract';

/**
 * Data access layer.
 *
 * Every page and every server action calls into this rather than reading the session
 * cookie directly. Two reasons, and the second is the important one:
 *
 * 1. `cache()` dedupes the /auth/me call within a single render pass.
 * 2. It puts the authorisation check in one place that is hard to forget. The Next docs
 *    are explicit that Server Actions are POST endpoints reachable independently of
 *    routing, so a proxy matcher is not an access control mechanism. Every action must
 *    verify for itself. `requirePermission` is how it does that.
 *
 * The permissions come from the API on every request, not from the cookie. A cookie is
 * something the client holds; trusting a permission set stored there would let a user
 * grant themselves any role by editing it.
 */

export type CurrentUser = ApiOk<'/auth/me'>;

/**
 * Raised when the API cannot answer whether there is a session.
 *
 * Distinct from "there is no session", and the distinction is the whole point. Treating
 * them the same meant a database outage redirected the operator to /login, which the proxy
 * bounced straight back — an infinite redirect loop, and the operator told to delete their
 * cookies, over a blip that had nothing to do with their session.
 */
export class ApiUnavailableError extends Error {
  constructor() {
    super('The administration API could not be reached.');
    this.name = 'ApiUnavailableError';
  }
}

/**
 * Raised when the admin's own configuration is what is wrong.
 *
 * Kept apart from `ApiUnavailableError` for one reason: they send the operator to different
 * places. An outage means wait, or go and look at the API. A bad `API_URL` means the API is
 * very likely fine and no amount of looking at it will help. Collapsing the two is what
 * made a one-line configuration mistake read as a database failure.
 */
export class ApiMisconfiguredError extends Error {
  constructor() {
    super('The admin cannot address the API. See the server log.');
    this.name = 'ApiMisconfiguredError';
  }
}

export type SessionState =
  | { status: 'ok'; user: CurrentUser }
  | { status: 'anonymous' }
  | { status: 'unavailable' }
  | { status: 'misconfigured' };

export const getSessionState = cache(async (): Promise<SessionState> => {
  const result = await apiFetch<CurrentUser>('/auth/me');
  if (result.ok) return { status: 'ok', user: result.data };

  // Only these mean "not signed in". Anything else — a 500, an unreachable API — means
  // we do not know, and guessing "signed out" is the expensive guess.
  if (result.error.code === 'AUTHENTICATION_REQUIRED' || result.error.code === 'FORBIDDEN') {
    return { status: 'anonymous' };
  }
  return result.error.code === 'CONFIGURATION_ERROR'
    ? { status: 'misconfigured' }
    : { status: 'unavailable' };
});

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const state = await getSessionState();
  return state.status === 'ok' ? state.user : null;
});

/**
 * Redirects to the login page when there is genuinely no session.
 *
 * When the API cannot say, this throws instead, so the segment's error boundary renders
 * something true — the admin cannot reach the API — and the operator keeps their session.
 * The proxy clears the cookie before sending anyone here, so the redirect cannot bounce.
 */
export async function requireUser(): Promise<CurrentUser> {
  const state = await getSessionState();
  if (state.status === 'misconfigured') throw new ApiMisconfiguredError();
  if (state.status === 'unavailable') throw new ApiUnavailableError();
  // Via /logout, not straight to /login: the cookie has to go with them. A render cannot
  // delete a cookie, and redirecting to /login while leaving one behind is what the proxy
  // bounces on — an invalid-but-unexpired token (a revoked session, a tampered cookie)
  // would loop forever otherwise.
  if (state.status === 'anonymous') redirect('/logout');
  return state.user;
}

/**
 * Requires a specific permission.
 *
 * Note this is defence in depth, not the enforcement point — the API independently
 * rejects any request whose caller lacks the permission. This exists so the admin fails
 * early with a clear message rather than rendering a page whose every request then 403s.
 */
export async function requirePermission(permission: string): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.permissions.includes(permission)) redirect('/forbidden');
  return user;
}

export async function hasPermission(permission: string): Promise<boolean> {
  const user = await getCurrentUser();
  return user?.permissions.includes(permission) ?? false;
}
