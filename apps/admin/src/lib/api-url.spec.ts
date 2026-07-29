import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiUrl } from './api-url';

/**
 * A missing `API_URL` in production used to be invisible: the admin fell back to
 * `127.0.0.1:3000`, found nothing, and told the operator the API was not responding —
 * sending them to investigate an API that was perfectly healthy. The cause and the symptom
 * were in different places.
 *
 * `vi.stubEnv` rather than assigning to `process.env.NODE_ENV`: Next types that property
 * as read-only, so direct assignment runs fine under vitest and fails `tsc --noEmit`. The
 * local CI runner caught it; the passing test run did not.
 */
afterEach(() => {
  vi.unstubAllEnvs();
});

describe('apiUrl', () => {
  it('uses what is configured', () => {
    vi.stubEnv('API_URL', 'https://api.sakhnin.example');
    expect(apiUrl()).toBe('https://api.sakhnin.example');
  });

  it('falls back to the local API in development', () => {
    vi.stubEnv('API_URL', '');
    vi.stubEnv('NODE_ENV', 'development');
    // 127.0.0.1 rather than localhost: Node prefers IPv6 and the API binds IPv4.
    expect(apiUrl()).toBe('http://127.0.0.1:3000');
  });

  it('refuses to guess in production, and names the variable', () => {
    vi.stubEnv('API_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => apiUrl()).toThrow(/API_URL is not set/);
  });

  it('still uses a configured value in production', () => {
    // The check must not fire when the variable is present — an over-eager guard that
    // breaks a correct deployment is worse than the silence it replaced.
    vi.stubEnv('API_URL', 'https://api.sakhnin.example');
    vi.stubEnv('NODE_ENV', 'production');
    expect(apiUrl()).toBe('https://api.sakhnin.example');
  });
});
