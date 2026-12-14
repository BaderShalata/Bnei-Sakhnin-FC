import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { SIGNING_WINDOW_SECONDS, StorageService } from './storage.service';

/**
 * Download links that stay the same for a while, and still last as long as asked.
 *
 * A link that changed on every request made every page that shows an uploaded photo different
 * bytes each time, so its ETag never matched, and made the app's image cache, keyed by the
 * link, download the same photo again and again.
 */
describe('StorageService.signedDownloadUrl', () => {
  beforeAll(() => {
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@localhost:5433/db');
    vi.stubEnv('REDIS_URL', 'redis://localhost:6380');
    vi.stubEnv('JWT_SECRET', 'x'.repeat(48));
    vi.stubEnv('S3_ACCESS_KEY', 'key');
    vi.stubEnv('S3_SECRET_KEY', 'secret');
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  const windowStart = Date.UTC(2026, 11, 13, 20, 0, 0);
  const windowMs = SIGNING_WINDOW_SECONDS * 1000;

  it('gives the same object the same link for the whole window', async () => {
    const storage = new StorageService();
    const first = await storage.signedDownloadUrl('media/a.jpg', 3600, windowStart + 1_000);
    const last = await storage.signedDownloadUrl(
      'media/a.jpg',
      3600,
      windowStart + windowMs - 1,
    );

    expect(last).toBe(first);
  });

  it('gives a new link in the next window', async () => {
    const storage = new StorageService();
    const now = await storage.signedDownloadUrl('media/a.jpg', 3600, windowStart);
    const next = await storage.signedDownloadUrl('media/a.jpg', 3600, windowStart + windowMs);

    expect(next).not.toBe(now);
  });

  it('is still good for at least as long as asked, however late in the window it is handed out', async () => {
    const storage = new StorageService();
    const link = new URL(
      await storage.signedDownloadUrl('media/a.jpg', 3600, windowStart + windowMs - 1),
    );

    // Signed as of the window's start, lasting the window longer than asked.
    expect(link.searchParams.get('X-Amz-Date')).toBe('20261213T200000Z');
    expect(Number(link.searchParams.get('X-Amz-Expires'))).toBe(3600 + SIGNING_WINDOW_SECONDS);
  });
});
