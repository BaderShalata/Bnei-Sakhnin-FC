import { describe, expect, it, vi } from 'vitest';

import type { MatchDetailView } from '../match-detail.service';
import { MatchPageCache } from './match-page-cache';

const page = (id: string): MatchDetailView => ({ id }) as unknown as MatchDetailView;

/**
 * The match page in the seconds after a goal, when every supporter watching asks for it at
 * once — and the guarantee that makes caching it safe: a change drops it.
 */
describe('MatchPageCache', () => {
  it('builds the page once for everyone asking at the same moment', async () => {
    const cache = new MatchPageCache();
    let finish!: (p: MatchDetailView) => void;
    const build = vi.fn(() => new Promise<MatchDetailView>((resolve) => (finish = resolve)));

    const asks = [0, 5, 10].map((at) => cache.get('m1', 'ar', build, at));
    finish(page('m1'));
    const pages = await Promise.all(asks);

    expect(build).toHaveBeenCalledTimes(1);
    // One object, so one serialization and one ETag for all of them.
    expect(new Set(pages).size).toBe(1);
  });

  it('keeps each language apart', async () => {
    const cache = new MatchPageCache();
    const build = vi.fn((lang: string) => Promise.resolve(page(lang)));

    await cache.get('m1', 'ar', () => build('ar'), 0);
    await cache.get('m1', 'he', () => build('he'), 0);

    expect(build).toHaveBeenCalledTimes(2);
  });

  it('builds the page again once it is TTL_MS old', async () => {
    const cache = new MatchPageCache();
    const build = vi.fn(() => Promise.resolve(page('m1')));

    await cache.get('m1', 'ar', build, 0);
    await cache.get('m1', 'ar', build, MatchPageCache.TTL_MS - 1);
    expect(build).toHaveBeenCalledTimes(1);

    await cache.get('m1', 'ar', build, MatchPageCache.TTL_MS);
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('drops every language of a match that changed, and only that match', async () => {
    const cache = new MatchPageCache();
    const build = vi.fn(() => Promise.resolve(page('x')));
    for (const [id, lang] of [
      ['m1', 'ar'],
      ['m1', 'en'],
      ['m2', 'ar'],
    ] as const) {
      await cache.get(id, lang, build, 0);
    }
    expect(build).toHaveBeenCalledTimes(3);

    cache.invalidate('m1');
    await cache.get('m1', 'ar', build, 1);
    await cache.get('m1', 'en', build, 1);
    await cache.get('m2', 'ar', build, 1);

    expect(build).toHaveBeenCalledTimes(5);
  });

  it('does not keep a build that failed', async () => {
    const cache = new MatchPageCache();
    const build = vi
      .fn<() => Promise<MatchDetailView>>()
      .mockRejectedValueOnce(new Error('Match not found'))
      .mockResolvedValueOnce(page('m1'));

    await expect(cache.get('m1', 'ar', build, 0)).rejects.toThrow('Match not found');
    await expect(cache.get('m1', 'ar', build, 1)).resolves.toEqual(page('m1'));
    expect(build).toHaveBeenCalledTimes(2);
  });

  it('holds at most MAX_PAGES, letting the oldest go', async () => {
    const cache = new MatchPageCache();
    const build = vi.fn(() => Promise.resolve(page('x')));
    for (let i = 0; i <= MatchPageCache.MAX_PAGES; i += 1) {
      await cache.get(`m${i}`, 'ar', build, 0);
    }
    expect(build).toHaveBeenCalledTimes(MatchPageCache.MAX_PAGES + 1);

    // The newest is still there; the first one in was let go.
    await cache.get(`m${MatchPageCache.MAX_PAGES}`, 'ar', build, 1);
    expect(build).toHaveBeenCalledTimes(MatchPageCache.MAX_PAGES + 1);
    await cache.get('m0', 'ar', build, 1);
    expect(build).toHaveBeenCalledTimes(MatchPageCache.MAX_PAGES + 2);
  });
});
