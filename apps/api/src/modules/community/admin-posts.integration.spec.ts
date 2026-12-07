import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';

import type { AuditService } from '@/shared/audit/audit.service';
import { PERMISSIONS_KEY } from '@/shared/authz/authz.decorators';
import { PERMISSIONS, ROLE_DEFINITIONS } from '@/shared/authz/permissions';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { FeatureFlagService } from '@/shared/flags/feature-flag.service';
import { closeDatabase, prisma } from '@/test/integration-setup';
import { ContentService } from '../content/content.service';
import { MediaService } from '../media/media.service';
import type { StorageService } from '../media/storage.service';
import { AdminPostsController } from './admin-posts.controller';
import { AdminPostsService } from './admin-posts.service';
import { bodyFingerprint } from './content-rules';
import { CommunityService } from './community.service';

/**
 * The club's own posts on the fan page, against a real database, read back through the
 * supporters' feed.
 *
 * Two properties carry the feature: the club can prepare posts while the fan page is closed,
 * and once it opens, what the club pinned is the first thing a supporter sees — photo and
 * all. The same file covers the public article filter the Sakhnin Junior page depends on.
 */
const db = prisma as unknown as PrismaService;
const audit = { record: () => Promise.resolve() } as unknown as AuditService;
const storage = {
  signedDownloadUrl: (key: string) => Promise.resolve(`https://storage.test/${key}`),
} as unknown as StorageService;
const media = new MediaService(db, storage, audit);

const flags = (on: boolean) =>
  ({ isEnabled: () => Promise.resolve(on) }) as unknown as FeatureFlagService;

const closed = new AdminPostsService(db, audit, media, flags(false));
const open = new AdminPostsService(db, audit, media, flags(true));
const feed = new CommunityService(db, flags(true), media);

const users: string[] = [];
const posts: string[] = [];
const assets: string[] = [];
const articles: string[] = [];

afterAll(async () => {
  if (posts.length) {
    await prisma.contentReport.deleteMany({ where: { postId: { in: posts } } });
    await prisma.post.deleteMany({ where: { id: { in: posts } } });
  }
  if (articles.length) await prisma.article.deleteMany({ where: { id: { in: articles } } });
  if (assets.length) await prisma.mediaAsset.deleteMany({ where: { id: { in: assets } } });
  if (users.length) {
    // As in the community spec: disabled rather than deleted, because audit rows point here.
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function person(name: string): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `official-post-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$x',
      emailVerifiedAt: new Date(),
      profile: { create: { id: randomUUID(), displayName: name } },
    },
  });
  users.push(id);
  return id;
}

async function picture(status: 'ready' | 'pending' = 'ready'): Promise<string> {
  const id = randomUUID();
  await prisma.mediaAsset.create({
    data: {
      id,
      storageKey: `probe/post-${id}.jpg`,
      status,
      declaredMimeType: 'image/jpeg',
      altTextAr: 'الجماهير في المدرج',
    },
  });
  assets.push(id);
  return id;
}

let editor: string;
const editorId = async () => (editor ??= await person('Club editor'));

async function official(
  input: { body?: string; imageAssetId?: string | null; pinned?: boolean } = {},
  service: AdminPostsService = closed,
) {
  const row = await service.create(
    { body: input.body ?? `Matchday ${randomUUID().slice(0, 6)}`, ...input },
    await editorId(),
  );
  posts.push(row.id);
  return row;
}

describe('who may post as the club', () => {
  const handlers = ['list', 'byId', 'create', 'update', 'remove'] as const;

  it('every route asks for article.publish', () => {
    for (const handler of handlers) {
      // The decorator stores its list on the method itself, which is what the guard reads.
      const method = Object.getOwnPropertyDescriptor(AdminPostsController.prototype, handler)
        ?.value as object;
      expect(Reflect.getMetadata(PERMISSIONS_KEY, method), handler).toEqual([
        PERMISSIONS.ARTICLE_PUBLISH,
      ]);
    }
  });

  it('the content team has it; the shop and the moderators do not', () => {
    const holds = (role: string) =>
      ROLE_DEFINITIONS.find((r) => r.key === role)?.permissions.includes(
        PERMISSIONS.ARTICLE_PUBLISH,
      );

    expect(holds('content_editor')).toBe(true);
    expect(holds('club_admin')).toBe(true);
    expect(holds('super_admin')).toBe(true);
    expect(holds('store_manager')).toBe(false);
    expect(holds('community_moderator')).toBe(false);
  });
});

describe('official posts (integration)', () => {
  it('works while the fan page is closed, and says that it is', async () => {
    const row = await official({ body: '  Tickets for Saturday are on sale.  ' });

    expect(row).toMatchObject({
      body: 'Tickets for Saturday are on sale.',
      image: null,
      pinned: false,
      status: 'visible',
      likeCount: 0,
      commentCount: 0,
    });
    const stored = await prisma.post.findUniqueOrThrow({ where: { id: row.id } });
    expect(stored.isOfficial).toBe(true);
    expect(stored.authorId).toBe(await editorId());
    expect(stored.bodyHash).toBe(bodyFingerprint('Tickets for Saturday are on sale.'));

    const page = await closed.list({ limit: 100 });
    expect(page).toMatchObject({ feedOpen: false, fansCanPost: false });
    expect(page.items.map((p) => p.id)).toContain(row.id);
  });

  it('once the page opens, a pinned post with a photo is the first thing supporters see', async () => {
    const photo = await picture();
    const row = await official({
      body: 'Welcome to the fan page!',
      imageAssetId: photo,
      pinned: true,
    });

    expect(row.image).toEqual({
      id: photo,
      url: `https://storage.test/probe/post-${photo}.jpg`,
      altText: 'الجماهير في المدرج',
    });
    expect(row.pinned).toBe(true);

    const { posts: page } = await feed.feed(null);
    expect(page[0]).toMatchObject({
      id: row.id,
      body: 'Welcome to the fan page!',
      pinned: true,
      isOfficial: true,
      author: { isOfficial: true },
      image: {
        url: `https://storage.test/probe/post-${photo}.jpg`,
        altText: 'الجماهير في المدرج',
      },
    });

    // The editor's list is in the same order.
    const admin = await open.list({ limit: 100 });
    expect(admin.feedOpen).toBe(true);
    expect(admin.items[0]?.id).toBe(row.id);

    // And the single-post view carries the photo too.
    expect((await feed.post(row.id, null)).post.image).toEqual({
      url: `https://storage.test/probe/post-${photo}.jpg`,
      altText: 'الجماهير في المدرج',
    });
  });

  it('a supporter post without a photo says so', async () => {
    const supporter = await person('Supporter probe');
    const id = randomUUID();
    await prisma.post.create({
      data: {
        id,
        authorId: supporter,
        body: 'Yalla Sakhnin',
        bodyHash: bodyFingerprint(`x${id}`),
      },
    });
    posts.push(id);

    expect((await feed.post(id, null)).post).toMatchObject({ isOfficial: false, image: null });
  });

  it('saving replaces the post: the photo left out is gone, unpinning unpins', async () => {
    const row = await official({ imageAssetId: await picture(), pinned: true });

    const saved = await closed.update(
      row.id,
      { body: 'Corrected wording', imageAssetId: null, pinned: false },
      await editorId(),
    );
    expect(saved).toMatchObject({ body: 'Corrected wording', image: null, pinned: false });

    const stored = await prisma.post.findUniqueOrThrow({ where: { id: row.id } });
    expect(stored.pinnedAt).toBeNull();
    expect(stored.editedAt).not.toBeNull();
    expect(stored.bodyHash).toBe(bodyFingerprint('Corrected wording'));
  });

  it('a pinned post keeps its place when saved again, and is not marked edited for it', async () => {
    const row = await official({ pinned: true });
    const before = await prisma.post.findUniqueOrThrow({ where: { id: row.id } });

    await closed.update(row.id, { body: row.body, pinned: true }, await editorId());

    const after = await prisma.post.findUniqueOrThrow({ where: { id: row.id } });
    expect(after.pinnedAt?.toISOString()).toBe(before.pinnedAt?.toISOString());
    expect(after.editedAt).toBeNull();
  });

  it('refuses an empty post and a photo that has not finished uploading', async () => {
    await expect(closed.create({ body: '   ' }, await editorId())).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    await expect(
      closed.create(
        { body: 'Hello', imageAssetId: await picture('pending') },
        await editorId(),
      ),
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
  });

  it("a supporter's post is not the club's to edit or delete here", async () => {
    const supporter = await person('Another supporter');
    const id = randomUUID();
    await prisma.post.create({
      data: {
        id,
        authorId: supporter,
        body: 'My own words',
        bodyHash: bodyFingerprint(`y${id}`),
      },
    });
    posts.push(id);

    await expect(closed.byId(id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(
      closed.update(id, { body: 'Rewritten', pinned: true }, await editorId()),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(closed.remove(id, await editorId())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    expect(await prisma.post.count({ where: { id } })).toBe(1);
  });

  it('deletes a post, and answers a second delete with not-found', async () => {
    const row = await official();

    expect(await closed.remove(row.id, await editorId())).toEqual({ ok: true });
    expect(await prisma.post.count({ where: { id: row.id } })).toBe(0);
    await expect(closed.remove(row.id, await editorId())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('a post a moderator hid is listed as hidden; a removed one is not listed', async () => {
    const hidden = await official();
    const removed = await official();
    await prisma.post.update({
      where: { id: hidden.id },
      data: { status: 'hidden', hiddenReason: 'Probe: taken down by a moderator' },
    });
    await prisma.post.update({
      where: { id: removed.id },
      data: { status: 'removed', hiddenReason: 'Probe: removed by a moderator' },
    });

    const items = (await closed.list({ limit: 100 })).items;
    expect(items.find((p) => p.id === hidden.id)?.status).toBe('hidden');
    expect(items.map((p) => p.id)).not.toContain(removed.id);
    await expect(closed.byId(removed.id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('the Sakhnin Junior filter on public articles (integration)', () => {
  const content = new ContentService(db, media);

  async function article(categorySlug: string | null): Promise<string> {
    const id = randomUUID();
    const category = categorySlug
      ? await prisma.category.findUniqueOrThrow({ where: { slug: categorySlug } })
      : null;
    await prisma.article.create({
      data: {
        id,
        slug: `junior-filter-probe-${id}`,
        status: 'published',
        // Just now: newer than every seeded article, so these head the list.
        publishedAt: new Date(Date.now() - 1000 + articles.length),
        ...(category ? { categoryId: category.id } : {}),
        translations: { create: { locale: 'ar', title: 'خبر تجريبي', body: 'نص' } },
      },
    });
    articles.push(id);
    return id;
  }

  it('the category exists, named in all three languages', async () => {
    const row = await prisma.category.findUniqueOrThrow({
      where: { slug: 'sakhnin-junior' },
      include: { translations: true },
    });
    expect(row.isActive).toBe(true);
    expect(Object.fromEntries(row.translations.map((t) => [t.locale, t.name]))).toEqual({
      ar: 'سخنين جونيور',
      he: 'סכנין ג׳וניור',
      en: 'Sakhnin Junior',
    });
  });

  it('category=sakhnin-junior lists only junior articles; excludeCategory leaves them out and keeps the rest', async () => {
    const junior = await article('sakhnin-junior');
    const news = await article('news');
    const uncategorised = await article(null);

    const juniorPage = (
      await content.list({ locale: 'ar', limit: 50, categorySlug: 'sakhnin-junior' })
    ).items;
    expect(juniorPage.map((a) => a.id)).toContain(junior);
    expect(juniorPage.every((a) => a.category?.slug === 'sakhnin-junior')).toBe(true);

    const main = (
      await content.list({ locale: 'ar', limit: 50, excludeCategorySlug: 'sakhnin-junior' })
    ).items.map((a) => a.id);
    expect(main).not.toContain(junior);
    expect(main).toContain(news);
    // An article with no category is news like any other, not collateral of the filter.
    expect(main).toContain(uncategorised);
  });

  it('pages through the filtered list without repeating or skipping', async () => {
    await article('sakhnin-junior');
    await article('news');

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await content.list({
        locale: 'ar',
        limit: 2,
        excludeCategorySlug: 'sakhnin-junior',
        ...(cursor ? { cursor } : {}),
      });
      seen.push(...page.items.map((a) => a.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor && seen.length < 500);

    const all = (
      await content.list({ locale: 'ar', limit: 50, excludeCategorySlug: 'sakhnin-junior' })
    ).items.map((a) => a.id);
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen.slice(0, all.length)).toEqual(all);
  });
});
