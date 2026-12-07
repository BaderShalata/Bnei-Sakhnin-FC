import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';

import type { AuditService } from '@/shared/audit/audit.service';
import { PERMISSIONS_KEY } from '@/shared/authz/authz.decorators';
import { PERMISSIONS, ROLE_DEFINITIONS } from '@/shared/authz/permissions';
import type { PrismaService } from '@/shared/database/prisma.service';
import { closeDatabase, prisma } from '@/test/integration-setup';
import { MediaService } from '../media/media.service';
import type { StorageService } from '../media/storage.service';
import { PostgresSearchProvider } from '../search/postgres-search.provider';
import { AdminContentController } from './admin-content.controller';
import { AdminContentService } from './admin-content.service';
import { ContentService } from './content.service';

/**
 * Deleting an article, against a real database, read back through every place a supporter or
 * an editor could still meet it: the editorial list, the public feed, the article's own page
 * and search.
 *
 * The row is kept (deleted_at) so the audit log still points at something. That makes the
 * risk the opposite of a hard delete's: not a broken reference, but a read path that forgot
 * the filter and quietly serves a deleted article. Each path is asked here.
 */
const db = prisma as unknown as PrismaService;
const recorded: { action: string; entityId?: string }[] = [];
const audit = {
  record: (entry: { action: string; entityId?: string }) => {
    recorded.push(entry);
    return Promise.resolve();
  },
} as unknown as AuditService;
const storage = {
  signedDownloadUrl: (key: string) => Promise.resolve(`https://storage.test/${key}`),
} as unknown as StorageService;
const media = new MediaService(db, storage, audit);

const admin = new AdminContentService(db, audit, media);
const site = new ContentService(db, media);
const search = new PostgresSearchProvider(db);

const users: string[] = [];
const articles: string[] = [];

afterAll(async () => {
  if (articles.length) await prisma.article.deleteMany({ where: { id: { in: articles } } });
  if (users.length) {
    // Disabled rather than deleted, as in the other specs: audit rows may point here.
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

let editor: string | undefined;
async function editorId(): Promise<string> {
  if (editor) return editor;
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `article-delete-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$x',
    },
  });
  users.push(id);
  editor = id;
  return id;
}

/** A published article with a word nothing else in the database uses, so search can find it. */
async function published(): Promise<{ id: string; slug: string }> {
  const slug = `probe-delete-${randomUUID().slice(0, 8)}`;
  const actor = await editorId();
  const created = await admin.create(
    {
      slug,
      translations: [
        {
          locale: 'ar',
          title: 'Heliotrope probe announcement',
          body: 'A probe article about heliotrope, written to be deleted.',
        },
      ],
    },
    actor,
  );
  articles.push(created.id);
  await admin.setStatus(created.id, 'published', actor);
  return { id: created.id, slug };
}

const inAdminList = async (id: string) =>
  (await admin.list({ limit: 100 })).items.some((a) => a.id === id);
const inPublicFeed = async (slug: string) =>
  (await site.list({ locale: 'ar', limit: 50 })).items.some((a) => a.slug === slug);
const inSearch = async (slug: string) =>
  (await search.search({ term: 'heliotrope', locale: 'ar', limit: 50 })).some(
    (h) => h.kind === 'article' && h.slug === slug,
  );

describe('who may delete an article', () => {
  it('the route asks for article.delete, not the publish permission', () => {
    const method = Object.getOwnPropertyDescriptor(AdminContentController.prototype, 'remove')
      ?.value as object;
    expect(Reflect.getMetadata(PERMISSIONS_KEY, method)).toEqual([PERMISSIONS.ARTICLE_DELETE]);
  });

  it('a content editor is refused (403); the club admins are not', () => {
    // The guard answers 403 to an account without the permission the route declares, so
    // holding it is the whole question.
    const holds = (role: string) =>
      ROLE_DEFINITIONS.find((r) => r.key === role)?.permissions.includes(
        PERMISSIONS.ARTICLE_DELETE,
      );

    expect(holds('content_editor')).toBe(false);
    expect(holds('store_manager')).toBe(false);
    expect(holds('club_admin')).toBe(true);
    expect(holds('super_admin')).toBe(true);
  });
});

describe('deleting an article (integration)', () => {
  it('is everywhere before it is deleted, so the checks below are not vacuous', async () => {
    const { id, slug } = await published();

    expect(await inAdminList(id)).toBe(true);
    expect(await inPublicFeed(slug)).toBe(true);
    expect(await inSearch(slug)).toBe(true);
    await expect(site.bySlug(slug, 'ar')).resolves.toMatchObject({ slug });
  });

  it('is gone from the editorial list, the feed, its page and search', async () => {
    const { id, slug } = await published();

    await expect(admin.remove(id, await editorId())).resolves.toEqual({ ok: true });

    expect(await inAdminList(id)).toBe(false);
    expect(await inPublicFeed(slug)).toBe(false);
    expect(await inSearch(slug)).toBe(false);
    await expect(site.bySlug(slug, 'ar')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('cannot be opened, edited or republished in the editor afterwards', async () => {
    const { id } = await published();
    const actor = await editorId();
    await admin.remove(id, actor);

    await expect(admin.byId(id)).rejects.toMatchObject({ code: 'NOT_FOUND' });
    await expect(admin.setStatus(id, 'published', actor)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('keeps the row, marked, with its words intact', async () => {
    const { id } = await published();
    await admin.remove(id, await editorId());

    const row = await prisma.article.findUnique({
      where: { id },
      include: { translations: true },
    });
    expect(row?.deletedAt).toBeInstanceOf(Date);
    expect(row?.status).toBe('published');
    expect(row?.translations).toHaveLength(1);
  });

  it('answers a second delete with not-found, and records only the first', async () => {
    const { id } = await published();
    const actor = await editorId();

    await admin.remove(id, actor);
    await expect(admin.remove(id, actor)).rejects.toMatchObject({ code: 'NOT_FOUND' });

    expect(
      recorded.filter((e) => e.action === 'article.delete' && e.entityId === id),
    ).toHaveLength(1);
  });

  it('answers an unknown article with not-found', async () => {
    await expect(admin.remove(randomUUID(), await editorId())).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('says why its slug is still taken', async () => {
    const { id, slug } = await published();
    await admin.remove(id, await editorId());

    await expect(
      admin.create(
        { slug, translations: [{ locale: 'ar', title: 'Again', body: 'Again.' }] },
        await editorId(),
      ),
    ).rejects.toThrow(/deleted article/i);
  });
});
