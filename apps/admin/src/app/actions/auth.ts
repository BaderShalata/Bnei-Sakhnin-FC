'use server';

import { redirect } from 'next/navigation';

import { apiFetch } from '@/lib/api-client';
import type { ApiOk } from '@/lib/contract';
import { createSession, destroySession, readSession } from '@/lib/session';

export interface LoginState {
  error?: string;
}

/**
 * Sign in.
 *
 * The error message is deliberately the same whatever went wrong — wrong password,
 * unknown address, locked account, unverified email. The API already returns an
 * indistinguishable response for all of these; repeating that discipline here means a
 * future change to the API cannot accidentally make the admin more informative than the
 * API intended.
 */
export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!email || !password) {
    return { error: 'Enter your email address and password.' };
  }

  const result = await apiFetch<ApiOk<'/auth/login', 'post'>>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    authenticated: false,
  });

  if (!result.ok) {
    return { error: 'Those details did not work. Please try again.' };
  }

  await createSession({
    accessToken: result.data.accessToken,
    refreshToken: result.data.refreshToken,
  });

  // Outside any try/catch: redirect() signals by throwing, so catching around it would
  // swallow the navigation and leave the operator on the login page after a successful
  // sign-in.
  redirect('/');
}

export async function logout(): Promise<void> {
  const session = await readSession();

  // Revoke server-side first. Deleting only the cookie would leave a live session that a
  // stolen token could still use.
  if (session) {
    await apiFetch('/auth/logout', { method: 'POST' });
  }

  await destroySession();
  redirect('/login');
}
