import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';

import { AppError, ErrorCode } from '@/shared/errors/error-codes';
import type { PrismaService } from '@/shared/database/prisma.service';
import { closeDatabase, prisma } from '@/test/integration-setup';
import type { MediaService } from '../media/media.service';
import { VideosService } from './videos.service';

/**
 * The public video reads, against a real database.
 *
 * Shallow on purpose, like content.integration.spec.ts: the unit tests characterise the
 * behaviour, and these notice when a query, an index or a constraint stops working at all.
 * The service is the real one; only the media pipeline is stubbed, because the seed has no
 * thumbnails and signing needs storage.
 */
const media = { resolve: () => Promise.resolve(null) } as unknown as MediaService;
const videos = new VideosService(prisma as unknown as PrismaService, media);

/** Rows this file creates, removed afterwards: the database is the one a developer uses. */
const created: string[] = [];

async function createVideo(data: {
  status: 'draft' | 'published';
  publishedAt: Date | null;
  sourceUrl?: string;
  durationSeconds?: number | null;
}): Promise<string> {
  const id = randomUUID();
  created.push(id);
  await prisma.video.create({
    data: {
      id,
      status: data.status,
      publishedAt: data.publishedAt,
      sourceUrl: data.sourceUrl ?? `https://integration.example.test/${id}.mp4`,
      durationSeconds: data.durationSeconds === undefined ? 30 : data.durationSeconds,
      translations: { create: [{ locale: 'ar', title: 'فيديو اختبار التكامل' }] },
    },
  });
  return id;
}

afterAll(async () => {
  await prisma.video.deleteMany({ where: { id: { in: created } } });
  await closeDatabase();
});

describe('videos (integration)', () => {
  it('seeded videos are listed newest first, each translated and served over HTTPS', async () => {
    const page = await videos.list({ locale: 'en', limit: 50 });

    expect(page.items.length).toBeGreaterThan(0);
    for (const video of page.items) {
      expect(video.title).not.toBe('');
      expect(video.sourceUrl.startsWith('https://')).toBe(true);
      // A website highlight may have no length; one that is given is positive.
      if (video.durationSeconds !== null) expect(video.durationSeconds).toBeGreaterThan(0);
    }
    const dates = page.items.map((v) => Date.parse(v.publishedAt));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
  });

  it('walking the cursor visits every visible video exactly once, in order', async () => {
    const expected = await prisma.video.findMany({
      where: { status: 'published', publishedAt: { lte: new Date() } },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });

    const seen: string[] = [];
    let cursor: string | undefined;
    for (let pages = 0; pages < 100; pages++) {
      const page = await videos.list({
        locale: 'ar',
        limit: 2,
        ...(cursor ? { cursor } : {}),
      });
      seen.push(...page.items.map((v) => v.id));
      if (!page.nextCursor) break;
      cursor = page.nextCursor;
    }

    expect(seen).toEqual(expected.map((r) => r.id));
  });

  it('keeps drafts and future-dated videos out of the list and unreachable by id', async () => {
    const draft = await createVideo({ status: 'draft', publishedAt: null });
    const scheduled = await createVideo({
      status: 'published',
      publishedAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    const listed = (await videos.list({ locale: 'ar', limit: 50 })).items.map((v) => v.id);
    expect(listed).not.toContain(draft);
    expect(listed).not.toContain(scheduled);

    for (const id of [draft, scheduled]) {
      const error = await videos.byId(id, 'ar').catch((e: unknown) => e);
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).code).toBe(ErrorCode.NOT_FOUND);
    }
  });

  it('serves a published video by id, falling back to Arabic for an English reader', async () => {
    const id = await createVideo({ status: 'published', publishedAt: new Date() });

    expect(await videos.byId(id, 'en')).toMatchObject({
      id,
      locale: 'ar',
      isFallbackLocale: true,
      thumbnail: null,
    });
  });

  it('refuses an http:// stream and a published video with no date', async () => {
    // The CHECK constraints. Prisma cannot express them, so this is what notices if a
    // generated migration ever drops one.
    await expect(
      createVideo({
        status: 'published',
        publishedAt: new Date(),
        sourceUrl: 'http://insecure.example.test/a.mp4',
      }),
    ).rejects.toThrow(/ck_videos_source_url_https/);
    await expect(createVideo({ status: 'published', publishedAt: null })).rejects.toThrow(
      /ck_videos_published_at/,
    );
  });

  it('keeps a video without a length, and still refuses a length of zero', async () => {
    // A website highlight often has no length (20261214120000_videos_optional_duration).
    const id = await createVideo({
      status: 'published',
      publishedAt: new Date(Date.now() - 60_000),
      durationSeconds: null,
    });
    expect(await videos.byId(id, 'ar')).toMatchObject({ id, durationSeconds: null });

    await expect(
      createVideo({ status: 'published', publishedAt: new Date(), durationSeconds: 0 }),
    ).rejects.toThrow(/ck_videos_duration/);
  });

  it('a malformed id fails as P2023, which the error filter answers with a 400', async () => {
    const error = await videos.byId('not-a-uuid', 'ar').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((error as Prisma.PrismaClientKnownRequestError).code).toBe('P2023');
  });
});
