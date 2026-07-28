import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';

import { apiFetch } from './api-client';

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

export interface CurrentUser {
  id: string;
  permissions: string[];
}

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const result = await apiFetch<CurrentUser>('/auth/me');
  return result.ok ? result.data : null;
});

/** Redirects to the login page when there is no valid session. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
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
