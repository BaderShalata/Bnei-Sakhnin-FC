import 'server-only';
import { readSession } from './session';

/**
 * Server-side client for the Sakhnin API.
 *
 * Runs only on the server. The access token never reaches the browser, and neither does
 * the API base URL, which may be an internal address unreachable from the public network.
 */

const API_URL = process.env.API_URL ?? 'http://127.0.0.1:3000';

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
    response = await fetch(`${API_URL}/api/v1${path}`, {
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
