import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiFootballClient, FeedError, classifyErrors } from './api-football.client';

/**
 * The one piece of code that talks to API-Football.
 *
 * What matters is what reaches the provider (the key in a header, never the address) and
 * how its answers are read — above all that a refusal sent as HTTP 200 is a refusal, not an
 * empty season.
 */

// Obviously fake, and plain enough that the secret scan does not take it for a real key.
const KEY = 'testkeytestkeytestkeytestkey';

function stubEnv(key: string = KEY): void {
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@localhost:5433/db');
  vi.stubEnv('REDIS_URL', 'redis://localhost:6380');
  vi.stubEnv('JWT_SECRET', 'x'.repeat(48));
  vi.stubEnv('S3_ACCESS_KEY', 'key');
  vi.stubEnv('S3_SECRET_KEY', 'secret');
  vi.stubEnv('FOOTBALL_API_KEY', key);
  vi.stubEnv('FOOTBALL_API_URL', 'https://feed.example.test');
}

function answer(body: unknown, init: { status?: number; remaining?: string } = {}): Response {
  const headers = new Headers({ 'content-type': 'application/json' });
  if (init.remaining !== undefined)
    headers.set('x-ratelimit-requests-remaining', init.remaining);
  return new Response(JSON.stringify(body), { status: init.status ?? 200, headers });
}

describe('ApiFootballClient', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    stubEnv();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('is off without a key, and says so rather than calling out', async () => {
    stubEnv('');
    const client = new ApiFootballClient();
    expect(client.enabled).toBe(false);
    await expect(client.fixture(1)).rejects.toMatchObject({ kind: 'auth' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the key in a header and never in the address', async () => {
    fetchMock.mockResolvedValue(answer({ errors: [], response: [] }, { remaining: '97' }));
    const res = await new ApiFootballClient().teamFixtures(4481, 2026);

    const [url, init] = fetchMock.mock.calls[0]!;
    const href = (url as URL).href;
    expect(href).toBe('https://feed.example.test/fixtures?team=4481&season=2026');
    expect(href).not.toContain(KEY);
    expect((init?.headers as Record<string, string>)['x-apisports-key']).toBe(KEY);
    expect(res.remainingToday).toBe(97);
  });

  it('treats a refusal sent as HTTP 200 as a refusal', async () => {
    fetchMock.mockResolvedValue(
      answer({
        errors: {
          plan: 'Free plans do not have access to this season, try from 2021 to 2023.',
        },
        response: [],
      }),
    );
    await expect(new ApiFootballClient().standings(383, 2026)).rejects.toMatchObject({
      kind: 'plan',
    });
  });

  it('reports a network failure as worth retrying, without the key in the message', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const error = await new ApiFootballClient().fixture(5).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(FeedError);
    expect((error as FeedError).kind).toBe('transient');
    expect((error as FeedError).message).not.toContain(KEY);
  });

  it('reads a rejected key from the status code too', async () => {
    fetchMock.mockResolvedValue(answer({}, { status: 403 }));
    await expect(new ApiFootballClient().fixture(5)).rejects.toMatchObject({ kind: 'auth' });
  });
});

describe('classifyErrors', () => {
  it('sorts the provider’s messages by what the feed should do', () => {
    expect(classifyErrors([])).toBeNull();
    expect(classifyErrors({})).toBeNull();
    expect(
      classifyErrors({ requests: 'You have reached the request limit for the day' })?.kind,
    ).toBe('quota');
    expect(classifyErrors({ token: 'Error/Missing application key.' })?.kind).toBe('auth');
    expect(classifyErrors({ rateLimit: 'Too many requests' })?.kind).toBe('transient');
  });
});
