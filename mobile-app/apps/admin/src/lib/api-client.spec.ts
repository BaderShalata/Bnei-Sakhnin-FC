import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Outside a Next request there is nothing for `connection()` to wait for, and the real one
// throws for want of a request store; here every call is a request.
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: () =>
        ({
          value: JSON.stringify({ accessToken: 'a.b.c', refreshToken: 'r' }),
        }) as { value: string },
    }),
}));

import { apiFetch } from './api-client';
import { getSessionState } from './dal';

/**
 * A configuration fault must not be reported as an outage.
 *
 * `apiUrl()` refuses a missing, malformed or plaintext-remote `API_URL`, and each of those
 * errors was raised inside the `try` around `fetch` and swallowed by its `catch`. The
 * operator was told "the API is not responding" and sent to investigate an API that was
 * healthy — the exact misdirection those guards were written to prevent. Confirmed against
 * a running admin before this test existed.
 */
const fetchSpy = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchSpy);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchSpy.mockReset();
});

describe('apiFetch with an unusable API_URL', () => {
  it('says the admin is misconfigured, not that the API is down', async () => {
    vi.stubEnv('API_URL', 'http://api.internal.example:3000');
    vi.stubEnv('NODE_ENV', 'production');

    const result = await apiFetch('/auth/me');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('CONFIGURATION_ERROR');
  });

  it('does not attempt the request at all', async () => {
    // Not incidental. "The API is probably down" is a reasonable thing to say after a call
    // failed; it is never reasonable when no call was made.
    vi.stubEnv('API_URL', 'not-a-url');

    await apiFetch('/auth/me');

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('puts the reason in the server log and not in the returned message', async () => {
    // The panel this reaches also renders for someone who is not signed in, and the value
    // is usually an internal address.
    vi.stubEnv('API_URL', 'http://api.internal.example:3000');
    vi.stubEnv('NODE_ENV', 'production');

    const result = await apiFetch('/auth/me');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.message).not.toContain('api.internal.example');
    expect(vi.mocked(console.error).mock.calls[0]?.join(' ')).toContain(
      'api.internal.example',
    );
  });

  it('still reports a genuine outage as an outage', async () => {
    // The distinction is only worth anything if it works in both directions.
    vi.stubEnv('API_URL', 'https://api.sakhnin.example');
    vi.stubEnv('NODE_ENV', 'production');
    fetchSpy.mockRejectedValue(new Error('ECONNREFUSED'));

    const result = await apiFetch('/auth/me');

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error.code).toBe('INTERNAL_ERROR');
  });
});

describe('the session state a page actually sees', () => {
  it('is misconfigured, not unavailable', async () => {
    // The whole chain: without this the layout renders "the API or its database is
    // probably down" over a one-line deployment mistake.
    vi.stubEnv('API_URL', 'http://api.internal.example:3000');
    vi.stubEnv('NODE_ENV', 'production');

    expect(await getSessionState()).toEqual({ status: 'misconfigured' });
  });
});
