import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';

import type { AuditService } from '@/shared/audit/audit.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import { closeDatabase, prisma } from '@/test/integration-setup';
import { MediaService } from '../media/media.service';
import type { StorageService } from '../media/storage.service';
import { AdminVideosService, type VideoInput } from './admin-videos.service';
import { VideosService } from './videos.service';

/**
 * Editing videos, against a real database, read back through the public service.
 *
 * The point of the round trip: an editor's "publish" means nothing unless the supporter's
 * list changes, and the two services share no code — only the table and its constraints.
 * Media is the real service over storage that only signs, because whether a picture may be
 * attached is a database question.
 */
const db = prisma as unknown as PrismaService;
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const storage = {
  signedDownloadUrl: (key: string) => Promise.resolve(`https://storage.test/${key}`),
} as unknown as StorageService;
const media = new MediaService(db, storage, audit);
const admin = new AdminVideosService(db, audit, media);
const publicVideos = new VideosService(db, media);
const actor = randomUUID();

const created: string[] = [];
const assets: string[] = [];

afterAll(async () => {
  await prisma.video.deleteMany({ where: { id: { in: created } } });
  await prisma.mediaAsset.deleteMany({ where: { id: { in: assets } } });
  await closeDatabase();
});

async function picture(status: 'ready' | 'pending' = 'ready'): Promise<string> {
  const id = randomUUID();
  await prisma.mediaAsset.create({
    data: {
      id,
      storageKey: `probe/video-${id}.jpg`,
      status,
      declaredMimeType: 'image/jpeg',
      altTextAr: 'لقطة من المباراة',
    },
  });
  assets.push(id);
  return id;
}

const input = (over: Partial<VideoInput> = {}): VideoInput => ({
  sourceUrl: `https://integration.example.test/${randomUUID()}.mp4`,
  durationSeconds: 95,
  translations: [
    { locale: 'ar', title: 'أهداف المباراة', description: 'ملخص' },
    { locale: 'en', title: 'Match highlights' },
  ],
  ...over,
});

async function make(over: Partial<VideoInput> = {}): Promise<string> {
  const { id } = await admin.create(input(over), actor);
  created.push(id);
  return id;
}

const publicIds = async () =>
  (await publicVideos.list({ locale: 'ar', limit: 50 })).items.map((v) => v.id);

describe('admin videos (integration)', () => {
  it('creates a draft that supporters cannot see', async () => {
    const id = await make();

    expect(await admin.byId(id)).toMatchObject({
      id,
      status: 'draft',
      publishedAt: null,
      durationSeconds: 95,
      isFeatured: false,
      thumbnail: null,
      translations: [
        { locale: 'ar', title: 'أهداف المباراة', description: 'ملخص' },
        { locale: 'en', title: 'Match highlights', description: null },
      ],
    });
    expect(await publicIds()).not.toContain(id);
  });

  it('publishing puts it in the public list; withdrawing takes it out and keeps its date', async () => {
    const id = await make();

    const published = await admin.setStatus(id, 'published', actor);
    expect(published.status).toBe('published');
    expect(published.publishedAt).not.toBeNull();
    expect(await publicIds()).toContain(id);

    const withdrawn = await admin.setStatus(id, 'draft', actor);
    expect(withdrawn).toMatchObject({ status: 'draft', publishedAt: published.publishedAt });
    expect(await publicIds()).not.toContain(id);

    // Back again: the original date, so an old highlight does not jump to the top.
    expect((await admin.setStatus(id, 'published', actor)).publishedAt).toBe(
      published.publishedAt,
    );
  });

  it('lists every status, titled in Arabic first, with the thumbnail signed', async () => {
    const thumbnail = await picture();
    const id = await make({ thumbnailImageId: thumbnail });

    const row = (await admin.list({ limit: 100 })).items.find((v) => v.id === id);
    expect(row).toMatchObject({
      status: 'draft',
      title: 'أهداف المباراة',
      thumbnailUrl: `https://storage.test/probe/video-${thumbnail}.jpg`,
    });
  });

  it('replaces the details as a whole, removing a language and the thumbnail left out', async () => {
    const id = await make({ thumbnailImageId: await picture() });

    await admin.update(
      id,
      {
        sourceUrl: 'https://integration.example.test/replaced.m3u8',
        durationSeconds: 300,
        isFeatured: true,
        translations: [{ locale: 'he', title: 'תקציר' }],
      },
      actor,
    );

    expect(await admin.byId(id)).toMatchObject({
      sourceUrl: 'https://integration.example.test/replaced.m3u8',
      durationSeconds: 300,
      isFeatured: true,
      thumbnail: null,
      translations: [{ locale: 'he', title: 'תקציר', description: null }],
    });
  });

  it('refuses an http:// stream, a duplicate language and an unconfirmed picture', async () => {
    await expect(
      admin.create(input({ sourceUrl: 'http://insecure.example.test/a.mp4' }), actor),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    await expect(
      admin.create(
        input({
          translations: [
            { locale: 'ar', title: 'أ' },
            { locale: 'ar', title: 'ب' },
          ],
        }),
        actor,
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    await expect(
      admin.create(input({ thumbnailImageId: await picture('pending') }), actor),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it('saves a YouTube video with no length, and an edit without one clears it', async () => {
    // Nothing can read a length from a YouTube link, as the club website's highlights show.
    const youTube = 'https://www.youtube.com/watch?v=Rpm1pksvWzA';
    const none = await make({ sourceUrl: youTube, durationSeconds: null });
    expect(await admin.byId(none)).toMatchObject({ durationSeconds: null });

    // Not through make(), which would fill the length back in.
    const withoutLength = input({ sourceUrl: 'https://youtu.be/Rpm1pksvWzA' });
    delete withoutLength.durationSeconds;
    const { id: left } = await admin.create(withoutLength, actor);
    created.push(left);
    expect(await admin.byId(left)).toMatchObject({ durationSeconds: null });

    // A length staff did type is kept, and taken away again by an edit without one, whether it
    // sends the length as null or leaves it out: an edit replaces the details as a whole.
    const typed = await make({ sourceUrl: 'https://music.youtube.com/watch?v=Rpm1pksvWzA' });
    expect(await admin.byId(typed)).toMatchObject({ durationSeconds: 95 });
    await admin.update(typed, input({ sourceUrl: youTube, durationSeconds: null }), actor);
    expect(await admin.byId(typed)).toMatchObject({ durationSeconds: null });

    await admin.update(typed, input({ sourceUrl: youTube, durationSeconds: 120 }), actor);
    expect(await admin.byId(typed)).toMatchObject({ durationSeconds: 120 });
    const leftOut = input({ sourceUrl: youTube });
    delete leftOut.durationSeconds;
    await admin.update(typed, leftOut, actor);
    expect(await admin.byId(typed)).toMatchObject({ durationSeconds: null });
  });

  it('refuses a file or a stream with no length, a YouTube look-alike included', async () => {
    for (const sourceUrl of [
      'https://integration.example.test/a.mp4',
      'https://integration.example.test/live/index.m3u8',
      'https://youtube.com.example.test/watch?v=Rpm1pksvWzA',
      'https://notyoutube.com/watch?v=Rpm1pksvWzA',
    ]) {
      await expect(
        admin.create(input({ sourceUrl, durationSeconds: null }), actor),
        sourceUrl,
      ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    }
  });

  it('lists and opens a website highlight that has no length, and shows none', async () => {
    // Written by the club website feed, which has no length for most of its highlights.
    const id = randomUUID();
    created.push(id);
    await prisma.video.create({
      data: {
        id,
        sourceUrl: 'https://www.youtube.com/watch?v=Rpm1pksvWzA',
        durationSeconds: null,
        translations: { create: [{ locale: 'he', title: 'תקציר' }] },
      },
    });

    const row = (await admin.list({ limit: 100 })).items.find((v) => v.id === id);
    expect(row).toMatchObject({ durationSeconds: null });
    expect(await admin.byId(id)).toMatchObject({ id, durationSeconds: null });
  });

  it('deletes a video, translations and all, and answers a second delete with not-found', async () => {
    const id = await make();

    expect(await admin.remove(id, actor)).toEqual({ id });
    expect(await prisma.videoTranslation.count({ where: { videoId: id } })).toBe(0);
    await expect(admin.remove(id, actor)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
