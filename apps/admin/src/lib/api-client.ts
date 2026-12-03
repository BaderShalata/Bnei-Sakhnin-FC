import 'server-only';
import { connection } from 'next/server';

import { apiUrl } from './api-url';
import { readSession } from './session';

/**
 * Server-side client for the Sakhnin API.
 *
 * Runs only on the server. The access token never reaches the browser, and neither does
 * the API base URL, which may be an internal address unreachable from the public network.
 */

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export async function apiFetch<T>(
  path: string,
  init: RequestInit & { authenticated?: boolean } = {},
): Promise<ApiResult<T>> {
  const { authenticated = true, headers, ...rest } = init;

  // Every call to the API is for a real request, never for a page built ahead of time:
  // admin data is per operator and never served stale. Without this, a page whose first
  // request-time act is this call looks static to `next build` whenever `API_URL` is
  // unusable — `apiUrl()` below refuses it before the session cookie is ever read — and
  // the build prerenders it, fails on the misconfiguration, and stops. It also means
  // `API_URL` is read when the admin runs, not frozen at whatever the build had.
  await connection();

  // Resolved before the try below, and that placement is the whole point. `apiUrl()`
  // refuses a missing, malformed or plaintext-remote `API_URL`, and every one of those
  // errors used to be raised inside the try and swallowed by its `catch` — reported to the
  // operator as "the API is not responding", which is precisely the misdirection those
  // guards exist to prevent. Verified against a running admin: pointed at a plaintext LAN
  // address it told the operator the API or its database was probably down, while the API
  // was healthy and the fault was one line of configuration.
  //
  // The detail goes to the server log, not to the page: on the login screen an anonymous
  // visitor would otherwise be shown the API's internal address.
  let baseUrl: string;
  try {
    baseUrl = apiUrl();
  } catch (error) {
    console.error(
      '[admin] API_URL is unusable:',
      error instanceof Error ? error.message : error,
    );
    return {
      ok: false,
      error: {
        code: 'CONFIGURATION_ERROR',
        message: 'The admin is misconfigured and cannot address the API.',
      },
    };
  }

  const authHeaders: Record<string, string> = {};
  if (authenticated) {
    const session = await readSession();
    if (!session) {
      return { ok: false, error: { code: 'AUTHENTICATION_REQUIRED', message: 'No session' } };
    }
    authHeaders.Authorization = `Bearer ${session.accessToken}`;
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/v1${path}`, {
      ...rest,
      headers: { 'Content-Type': 'application/json', ...authHeaders, ...headers },
      // Admin data is never served stale: a moderator looking at a report queue must see
      // the queue as it is now.
      cache: 'no-store',
    });
  } catch {
    // A dead API must read as a handled error with a retry, not an unhandled exception.
    return {
      ok: false,
      error: { code: 'INTERNAL_ERROR', message: 'Could not reach the API' },
    };
  }

  if (response.status === 204) return { ok: true, data: undefined as T };

  const body = (await response.json().catch(() => null)) as { error?: ApiError } | T | null;

  if (!response.ok) {
    const error = (body as { error?: ApiError })?.error;
    return {
      ok: false,
      error: error ?? {
        code: 'INTERNAL_ERROR',
        message: `Request failed (${response.status})`,
      },
    };
  }

  return { ok: true, data: body as T };
}
