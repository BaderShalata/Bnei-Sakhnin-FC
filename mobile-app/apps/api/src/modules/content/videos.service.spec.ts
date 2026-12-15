import { describe, expect, it, vi } from 'vitest';

import { AppError, ErrorCode } from '@/shared/errors/error-codes';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { MediaService } from '../media/media.service';
import { VideosService } from './videos.service';

/**
 * The public video reads, over a fake database.
 *
 * The `where` clause is the behaviour — published, dated, not dated in the future — so the
 * tests read what the service asked Prisma for as well as what it made of the answer.
 * videos.integration.spec.ts runs the same queries against Postgres.
 */

interface Row {
  id: string;
  sourceUrl: string;
  thumbnailImageId: string | null;
  durationSeconds: number | null;
  publishedAt: Date | null;
  isFeatured: boolean;
  translations: { locale: string; title: string; description: string | null }[];
}

function row(id: string, overrides: Partial<Row> = {}): Row {
  return {
    id,
    sourceUrl: `https://cdn.example.test/${id}.m3u8`,
    thumbnailImageId: null,
    durationSeconds: 90,
    publishedAt: new Date('2026-11-01T18:00:00.000Z'),
    isFeatured: false,
    translations: [
      { locale: 'ar', title: `عنوان ${id}`, description: 'وصف' },
      { locale: 'he', title: `כותרת ${id}`, description: null },
      { locale: 'en', title: `Title ${id}`, description: 'A description' },
    ],
    ...overrides,
  };
}

function service(
  rows: Row[],
  resolveImage: MediaService['resolve'] = () => Promise.resolve(null),
) {
  const findMany = vi.fn((_args: unknown) => Promise.resolve(rows));
  const findFirst = vi.fn((_args: unknown) => Promise.resolve(rows[0] ?? null));
  const resolve = vi.fn(resolveImage);
  const prisma = { video: { findMany, findFirst } } as unknown as PrismaService;
  const media = { resolve } as unknown as MediaService;
  return { videos: new VideosService(prisma, media), findMany, findFirst, resolve };
}

/** What the service handed Prisma: the parts these tests assert on. */
interface FindArgs {
  where: { id?: string; status?: string; publishedAt?: { lte?: Date } };
  orderBy?: unknown;
  take?: number;
  cursor?: { id: string };
  skip?: number;
}

/** The first argument of the first call. */
function argsOf(fn: { mock: { calls: unknown[][] } }): FindArgs {
  return fn.mock.calls[0]?.[0] as FindArgs;
}

describe('VideosService.list', () => {
  it('asks only for published videos dated no later than now, newest first', async () => {
    const { videos, findMany } = service([]);
    const before = Date.now();

    await videos.list({ locale: 'ar', limit: 20 });

    const args = argsOf(findMany);
    expect(args.where.status).toBe('published');
    // A future date is how a video is scheduled, so "now" bounds the list.
    const bound = args.where.publishedAt?.lte?.getTime() ?? Number.NaN;
    expect(bound).toBeGreaterThanOrEqual(before);
    expect(bound).toBeLessThanOrEqual(Date.now());
    // The id breaks ties between videos published in the same millisecond, so a page
    // boundary cannot fall between two rows the database may return in either order.
    expect(args.orderBy).toEqual([{ publishedAt: 'desc' }, { id: 'desc' }]);
  });

  it('fetches one extra row and hands back the last of the page as the cursor', async () => {
    const { videos, findMany } = service([row('a'), row('b'), row('c')]);

    const page = await videos.list({ locale: 'en', limit: 2 });

    expect(argsOf(findMany).take).toBe(3);
    expect(page.items.map((v) => v.id)).toEqual(['a', 'b']);
    expect(page.nextCursor).toBe('b');
  });

  it('has no next cursor on the last page', async () => {
    const { videos } = service([row('a'), row('b')]);
    expect((await videos.list({ locale: 'en', limit: 2 })).nextCursor).toBeNull();
  });

  it('continues after the cursor row rather than repeating it', async () => {
    const { videos, findMany } = service([]);

    await videos.list({ locale: 'en', limit: 20, cursor: 'b' });

    expect(argsOf(findMany)).toMatchObject({ cursor: { id: 'b' }, skip: 1 });
  });

  it('serves the requested language and says so', async () => {
    const { videos } = service([row('a')]);

    const [video] = (await videos.list({ locale: 'en', limit: 20 })).items;

    expect(video).toMatchObject({
      title: 'Title a',
      description: 'A description',
      locale: 'en',
      isFallbackLocale: false,
    });
  });

  it('falls back to Arabic, and reports the fallback, when the language is missing', async () => {
    const arabicOnly = row('a', {
      translations: [{ locale: 'ar', title: 'عنوان', description: null }],
    });
    const { videos } = service([arabicOnly]);

    const [video] = (await videos.list({ locale: 'he', limit: 20 })).items;

    expect(video).toMatchObject({ title: 'عنوان', locale: 'ar', isFallbackLocale: true });
  });

  it('leaves out a video with no translation at all instead of sending a blank card', async () => {
    const { videos } = service([row('a'), row('b', { translations: [] }), row('c')]);

    const page = await videos.list({ locale: 'en', limit: 3 });

    expect(page.items.map((v) => v.id)).toEqual(['a', 'c']);
  });

  it('moves the cursor past a dropped row, so the next page does not fetch it again', async () => {
    const { videos } = service([row('a'), row('b', { translations: [] }), row('c')]);

    const page = await videos.list({ locale: 'en', limit: 2 });

    expect(page.items.map((v) => v.id)).toEqual(['a']);
    expect(page.nextCursor).toBe('b');
  });

  it('passes the stream address, length, date and featured flag through', async () => {
    const { videos } = service([row('a', { isFeatured: true, durationSeconds: 634 })]);

    const [video] = (await videos.list({ locale: 'ar', limit: 20 })).items;

    expect(video).toMatchObject({
      sourceUrl: 'https://cdn.example.test/a.m3u8',
      durationSeconds: 634,
      publishedAt: '2026-11-01T18:00:00.000Z',
      isFeatured: true,
    });
  });

  it('serves a website highlight without a length, and a YouTube address, as stored', async () => {
    const { videos } = service([
      row('a', {
        sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
        durationSeconds: null,
      }),
    ]);

    const [video] = (await videos.list({ locale: 'ar', limit: 20 })).items;

    expect(video).toMatchObject({
      sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
      durationSeconds: null,
    });
  });

  it('has no thumbnail, and asks for none, when the video has no picture', async () => {
    const { videos, resolve } = service([row('a')]);

    const [video] = (await videos.list({ locale: 'ar', limit: 20 })).items;

    expect(video?.thumbnail).toBeNull();
    expect(resolve).not.toHaveBeenCalled();
  });

  it('resolves a thumbnail through the media pipeline, in the reader’s language', async () => {
    const { videos, resolve } = service([row('a', { thumbnailImageId: 'asset-1' })], () =>
      Promise.resolve({ url: 'https://media.example.test/signed', altText: 'Goal' }),
    );

    const [video] = (await videos.list({ locale: 'en', limit: 20 })).items;

    expect(resolve).toHaveBeenCalledWith('asset-1', 'en');
    expect(video?.thumbnail).toEqual({
      url: 'https://media.example.test/signed',
      altText: 'Goal',
    });
  });

  it('shows no thumbnail when the asset is not ready, rather than a broken image', async () => {
    // MediaService.resolve answers null for a pending or rejected asset.
    const { videos } = service([row('a', { thumbnailImageId: 'pending-asset' })]);

    const [video] = (await videos.list({ locale: 'en', limit: 20 })).items;

    expect(video?.thumbnail).toBeNull();
  });
});

describe('VideosService.byId', () => {
  it('looks the video up only among the visible ones', async () => {
    const { videos, findFirst } = service([row('a')]);

    await videos.byId('a', 'ar');

    const args = argsOf(findFirst);
    expect(args.where.id).toBe('a');
    // A draft must be as unreachable by its id as it is from the list.
    expect(args.where.status).toBe('published');
    expect(args.where.publishedAt?.lte).toBeInstanceOf(Date);
  });

  it('returns the video in the requested language', async () => {
    const { videos } = service([row('a')]);
    expect(await videos.byId('a', 'he')).toMatchObject({
      id: 'a',
      title: 'כותרת a',
      description: null,
      locale: 'he',
    });
  });

  it('answers NOT_FOUND for a video that is missing, a draft, or not yet published', async () => {
    const { videos } = service([]);

    const error = await videos.byId('missing', 'ar').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(ErrorCode.NOT_FOUND);
  });

  it('answers NOT_FOUND for a video with no translation, rather than an empty page', async () => {
    const { videos } = service([row('a', { translations: [] })]);

    const error = await videos.byId('a', 'ar').catch((e: unknown) => e);

    expect((error as AppError).code).toBe(ErrorCode.NOT_FOUND);
  });
});
