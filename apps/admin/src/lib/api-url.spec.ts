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

/**
 * Being set was the whole of the old check. A production admin pointed at
 * `http://api.internal:3000` was accepted, and every request it makes carries
 * `Authorization: Bearer <access token>` while the login form carries an administrator's
 * password — both in the clear, on a deployment that looks entirely healthy.
 */
describe('apiUrl refuses to send credentials in the clear', () => {
  it('rejects plaintext http to another host in production', () => {
    vi.stubEnv('API_URL', 'http://api.internal.example:3000');
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => apiUrl()).toThrow(/plaintext http to api\.internal\.example/);
  });

  it('rejects it for an IP address too, not just a name', () => {
    // The API had exactly this hole the other way round: a guard written as a substring
    // test for "localhost", which 127.0.0.1 walked straight past. Match on the host.
    vi.stubEnv('API_URL', 'http://10.0.0.5:3000');
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => apiUrl()).toThrow(/plaintext http/);
  });

  it('allows plaintext to this machine, where there is no wire to read', () => {
    // An admin and an API on one host is a normal deployment. Refusing it would push
    // operators towards a self-signed certificate for no gain.
    for (const host of ['127.0.0.1', 'localhost', '[::1]']) {
      vi.stubEnv('API_URL', `http://${host}:3000`);
      vi.stubEnv('NODE_ENV', 'production');
      expect(apiUrl()).toBe(`http://${host}:3000`);
    }
  });

  it('allows plaintext to anywhere in development', () => {
    vi.stubEnv('API_URL', 'http://192.168.1.40:3000');
    vi.stubEnv('NODE_ENV', 'development');
    expect(apiUrl()).toBe('http://192.168.1.40:3000');
  });

  it('names the value when it is not a URL at all', () => {
    // Without this, `fetch` throws and apiFetch reports "Could not reach the API" — the
    // operator goes to look at an API that is fine, for a typo in their own configuration.
    vi.stubEnv('API_URL', 'api.sakhnin.example');
    vi.stubEnv('NODE_ENV', 'development');
    expect(() => apiUrl()).toThrow(/not a URL: "api\.sakhnin\.example"/);
  });

  it('refuses a scheme that is neither http nor https', () => {
    vi.stubEnv('API_URL', 'ftp://api.sakhnin.example');
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => apiUrl()).toThrow(/must be http or https/);
  });
});
