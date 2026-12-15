import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ArticleStatus, Prisma } from '@prisma/client';

import type { PrismaService } from '@/shared/database/prisma.service';
import { ClubSitePass, TAKE_PASS_TIMEOUT_MS } from '@/test/club-site-pass';
import { closeDatabase, prisma } from '@/test/integration-setup';
import type { ClubSiteDatabase } from './club-site-database';
import { ClubSiteImportService } from './club-site-import.service';
import { ClubSiteSource } from './club-site.source';

/**
 * The news import against a real PostgreSQL: the website's side is a schema of its own holding
 * the website's tables, by the website's names and with the columns the feed reads, and the
 * import writes this API's articles as it does in production.
 *
 * A development database may hold the real website's stories, imported by a running API. They
 * are not the fixture's, and every import below would unpublish them, so they are parked as
 * drafts and put back exactly as they were. A run killed before that leaves them as drafts
 * until the feed's next read publishes them again. For the same reason the test holds the
 * feed's pass while it runs: an API reading the real website into this database waits for it.
 */
const SITE = 'club_site_news_fixture';
const CATEGORY = 'it-club-site-news';
const CLUB_SLUG = 'it-club-site-taken';

const POST = {
  live: '00000000-0000-4000-8000-00000000a001',
  hebrewOnly: '00000000-0000-4000-8000-00000000a002',
  draft: '00000000-0000-4000-8000-00000000a003',
  noTitle: '00000000-0000-4000-8000-00000000a004',
  sameSlug: '00000000-0000-4000-8000-00000000a005',
};
const refs = Object.values(POST).map((id) => `club-site:post:${id}`);

/** The website's database, as the feed reaches it: read-only, inside the fixture schema. */
const site = {
  read: <T>(work: (db: Prisma.TransactionClient) => Promise<T>) =>
    prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      await tx.$executeRawUnsafe(`SET LOCAL search_path TO ${SITE}`);
      return work(tx);
    }),
} as unknown as ClubSiteDatabase;

const importer = new ClubSiteImportService(
  prisma as unknown as PrismaService,
  site,
  new ClubSiteSource(),
);

const pass = new ClubSitePass('club-site-news-spec');

/** Website stories already in this database, published: drafts while the test runs. */
let parked: { id: string; status: ArticleStatus; version: number; updatedAt: Date }[] = [];

async function post(
  id: string,
  values: {
    slugKey: string;
    title: Record<string, string> | null;
    content?: Record<string, string>;
    status?: string;
    publishedAt?: string;
    featured?: boolean;
  },
): Promise<void> {
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."Post" (id, "slugKey", title, summary, content, status, visibility,
       "isFeatured", "publishedAt", "createdAt", "categoryId")
     VALUES ($1::uuid, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, 'PUBLIC', $7, $8::timestamp,
       now(), '00000000-0000-4000-8000-00000000c001')`,
    id,
    values.slugKey,
    JSON.stringify(values.title),
    JSON.stringify({ eng: 'Summary' }),
    JSON.stringify(values.content ?? { eng: 'Body.' }),
    values.status ?? 'PUBLISHED',
    values.featured ?? false,
    values.publishedAt ?? '2026-12-10 18:00:00',
  );
}

async function article(ref: string) {
  return prisma.article.findUnique({
    where: { externalRef: ref },
    include: { translations: { orderBy: { locale: 'asc' } }, category: true },
  });
}

async function cleanUp(): Promise<void> {
  await prisma.article.deleteMany({ where: { externalRef: { in: refs } } });
  await prisma.article.deleteMany({ where: { slug: CLUB_SLUG } });
  await prisma.category.deleteMany({ where: { slug: CATEGORY } });
  await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS ${SITE} CASCADE`);
}

beforeAll(async () => {
  await pass.take();
  await cleanUp();

  // Only the published ones: the import unpublishes nothing else, and touches nothing else of
  // theirs. Parked without a new version, so putting them back is exact.
  parked = await prisma.article.findMany({
    where: {
      externalRef: { startsWith: 'club-site:post:', notIn: refs },
      status: 'published',
      deletedAt: null,
    },
    select: { id: true, status: true, version: true, updatedAt: true },
  });
  await prisma.article.updateMany({
    where: { id: { in: parked.map((a) => a.id) } },
    data: { status: 'draft' },
  });

  await prisma.$executeRawUnsafe(`CREATE SCHEMA ${SITE}`);
  await prisma.$executeRawUnsafe(
    `CREATE TABLE ${SITE}."Server" (id uuid PRIMARY KEY, endpoint text)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE ${SITE}."Media" (id uuid PRIMARY KEY, url text, filename text, "serverId" uuid)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE ${SITE}."PostCategory" (id uuid PRIMARY KEY, key text, name jsonb)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE TABLE ${SITE}."Post" (
       id uuid PRIMARY KEY, "slugKey" text, title jsonb, summary jsonb, content jsonb,
       status text, visibility text, "isFeatured" boolean, "publishedAt" timestamp,
       "createdAt" timestamp, "heroImageUrl" text, "heroImageMediaId" uuid, "categoryId" uuid)`,
  );
  await prisma.$executeRawUnsafe(
    `INSERT INTO ${SITE}."PostCategory" VALUES
       ('00000000-0000-4000-8000-00000000c001', '${CATEGORY}', '{"ara":"أخبار","eng":"News"}')`,
  );

  // A story of the club's own already has the slug one of the website's would take.
  await prisma.article.create({
    data: {
      id: '00000000-0000-4000-8000-00000000b001',
      slug: CLUB_SLUG,
      status: 'published',
      publishedAt: new Date('2026-12-01T10:00:00Z'),
      translations: { create: { locale: 'en', title: 'Ours', body: 'Ours.' } },
    },
  });

  await post(POST.live, {
    slugKey: 'it-club-site-win',
    title: { ara: 'فوز سخنين', heb: 'ניצחון סכנין', eng: 'Sakhnin win' },
    content: {
      ara: '<p>الشوط الأول.</p><p>الشوط الثاني.</p>',
      eng: '## Report\n\n**Two** goals.',
    },
    featured: true,
  });
  await post(POST.hebrewOnly, {
    slugKey: 'it-club-site-hebrew',
    title: { ara: 'כותרת', heb: 'כותרת', eng: 'כותרת' },
  });
  await post(POST.draft, {
    slugKey: 'it-club-site-draft',
    title: { eng: 'Not yet' },
    status: 'DRAFT',
  });
  await post(POST.noTitle, { slugKey: 'it-club-site-untitled', title: null });
  await post(POST.sameSlug, { slugKey: CLUB_SLUG, title: { eng: 'Same slug' } });
}, TAKE_PASS_TIMEOUT_MS);

beforeEach(() => pass.renew());

afterAll(async () => {
  try {
    if (!pass.held) return;
    await cleanUp();
    for (const a of parked) {
      await prisma.article.update({
        where: { id: a.id },
        data: { status: a.status, version: a.version, updatedAt: a.updatedAt },
      });
    }
  } finally {
    await pass.release();
    await closeDatabase();
  }
});

describe('ClubSiteImportService.syncNews', () => {
  it("stores the website's published stories as published articles, in their own languages", async () => {
    const summary = await importer.syncNews();
    expect(summary).toMatchObject({ created: 3, updated: 0, unpublished: 0, skipped: 1 });

    const live = await article(`club-site:post:${POST.live}`);
    expect(live).toMatchObject({
      slug: 'it-club-site-win',
      status: 'published',
      isFeatured: true,
      publishedAt: new Date('2026-12-10T18:00:00Z'),
      category: { slug: CATEGORY },
    });
    expect(live!.translations.map((t) => [t.locale, t.title, t.body])).toEqual([
      ['ar', 'فوز سخنين', 'الشوط الأول.\n\nالشوط الثاني.'],
      ['en', 'Sakhnin win', 'Report\n\nTwo goals.'],
      // No Hebrew text and no Hebrew summary to stand in for it.
      ['he', 'ניצחון סכנין', ''],
    ]);

    const hebrew = await article(`club-site:post:${POST.hebrewOnly}`);
    expect(hebrew!.translations.map((t) => t.locale)).toEqual(['he']);

    expect(await article(`club-site:post:${POST.draft}`)).toBeNull();
    expect(await article(`club-site:post:${POST.noTitle}`)).toBeNull();
  });

  it("gives a story whose slug one of the club's own has a slug of its own", async () => {
    const same = await article(`club-site:post:${POST.sameSlug}`);
    expect(same!.slug).toMatch(new RegExp(`^${CLUB_SLUG}-[0-9a-f]{8}$`));
    expect(
      (await prisma.article.findUnique({ where: { slug: CLUB_SLUG } }))!.externalRef,
    ).toBeNull();
  });

  it('changes nothing when nothing changed', async () => {
    expect(await importer.syncNews()).toMatchObject({
      created: 0,
      updated: 0,
      unpublished: 0,
    });
  });

  it("follows the website's corrections, and keeps the article's slug and a new version", async () => {
    const before = await article(`club-site:post:${POST.live}`);
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Post" SET title = '{"eng":"Sakhnin win again"}', "slugKey" = 'renamed'
       WHERE id = '${POST.live}'`,
    );

    expect(await importer.syncNews()).toMatchObject({ updated: 1 });
    const after = await article(`club-site:post:${POST.live}`);
    expect(after!.slug).toBe('it-club-site-win');
    expect(after!.version).toBe(before!.version + 1);
    expect(after!.translations.find((t) => t.locale === 'en')!.title).toBe(
      'Sakhnin win again',
    );
    // A language the website no longer has is kept: it may be an editor's, added here.
    expect(after!.translations.map((t) => t.locale)).toEqual(['ar', 'en', 'he']);
  });

  it('unpublishes a story the website stops showing, and publishes it again when it is back', async () => {
    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Post" SET visibility = 'PRIVATE' WHERE id = '${POST.hebrewOnly}'`,
    );
    expect(await importer.syncNews()).toMatchObject({ unpublished: 1 });
    expect((await article(`club-site:post:${POST.hebrewOnly}`))!.status).toBe('draft');

    await prisma.$executeRawUnsafe(
      `UPDATE ${SITE}."Post" SET visibility = 'PUBLIC' WHERE id = '${POST.hebrewOnly}'`,
    );
    expect(await importer.syncNews()).toMatchObject({ updated: 1 });
    expect((await article(`club-site:post:${POST.hebrewOnly}`))!.status).toBe('published');
  });

  it('leaves an article an editor deleted here deleted', async () => {
    const ref = `club-site:post:${POST.hebrewOnly}`;
    await prisma.article.update({
      where: { externalRef: ref },
      data: { deletedAt: new Date() },
    });

    await importer.syncNews();
    expect((await article(ref))!.deletedAt).not.toBeNull();
  });
});
