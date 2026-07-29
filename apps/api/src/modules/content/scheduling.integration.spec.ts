import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { ScheduledPublisher } from './scheduled-publisher';
import { AuditService } from '@/shared/audit/audit.service';
import type { PrismaService } from '@/shared/database/prisma.service';

/**
 * Scheduling, against a real database.
 *
 * The property that matters most is not "it publishes on time" — it is that a scheduled
 * article is invisible until its moment *even if the promoter never runs*. The public
 * query gates on published_at independently of status, so a broken promoter delays an
 * article rather than leaking it. These assert both halves.
 */
const service = prisma as unknown as PrismaService;
const publisher = new ScheduledPublisher(service, new AuditService(service));

const SLUG = 'integration-scheduled-article';

/**
 * Fixtures are scheduled into the future and judged with a clock the test moves forward,
 * rather than being backdated.
 *
 * A backdated fixture is due *now*, which means the relay running inside a development API
 * on the same database will promote it — and then this suite fails intermittently for a
 * reason that looks like nothing. `promoteDue` takes an injectable `now` precisely so the
 * test can be the only thing that considers a row due.
 */
const FUTURE_MINUTES = 60;
const AFTER = () => new Date(Date.now() + (FUTURE_MINUTES + 5) * 60 * 1000);

async function createScheduled(publishedAt: Date): Promise<string> {
  await prisma.article.deleteMany({ where: { slug: SLUG } });
  const id = randomUUID();
  await prisma.article.create({
    data: {
      id,
      slug: SLUG,
      status: 'scheduled',
      publishedAt,
      translations: {
        create: [{ locale: 'ar', title: 'مقال مجدول', body: 'نص.' }],
      },
    },
  });
  return id;
}

/** The public list query, reproduced exactly as content.service.ts builds it. */
async function publiclyVisible(slug: string): Promise<boolean> {
  const row = await prisma.article.findFirst({
    where: { slug, status: 'published', deletedAt: null, publishedAt: { lte: new Date() } },
    select: { id: true },
  });
  return row !== null;
}

afterAll(async () => {
  await prisma.article.deleteMany({ where: { slug: SLUG } });
  await closeDatabase();
});

describe('article scheduling (integration)', () => {
  beforeEach(async () => {
    await prisma.article.deleteMany({ where: { slug: SLUG } });
  });

  it('a future article is invisible even before the promoter runs', async () => {
    await createScheduled(new Date(Date.now() + 60 * 60 * 1000));
    expect(await publiclyVisible(SLUG)).toBe(false);
  });

  it('the promoter leaves a future article alone', async () => {
    const id = await createScheduled(new Date(Date.now() + 60 * 60 * 1000));
    expect(await publisher.promoteDue()).toBe(0);
    const row = await prisma.article.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe('scheduled');
  });

  it('promotes an article once its time has passed', async () => {
    // The one test that must use a genuinely past time, because it also checks the article
    // becomes *publicly* visible — and the public query uses the real clock, not the one
    // this test controls.
    //
    // That leaves it racing a relay running in a development API on the same database, so
    // it asserts the outcome rather than the count: whichever of the two promoted it, the
    // article ends up published and readable, which is the property that matters. Counting
    // promotions here would fail intermittently and prove nothing extra.
    const id = await createScheduled(new Date(Date.now() - 60 * 1000));
    await publisher.promoteDue();

    const row = await prisma.article.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe('published');
    expect(await publiclyVisible(SLUG)).toBe(true);
  });

  it('is idempotent — a second pass promotes nothing', async () => {
    // Matters because more than one API process may be polling.
    await createScheduled(new Date(Date.now() + FUTURE_MINUTES * 60 * 1000));
    expect(await publisher.promoteDue(AFTER())).toBe(1);
    expect(await publisher.promoteDue(AFTER())).toBe(0);
  });

  it('records the promotion in the audit log without an actor', async () => {
    const id = await createScheduled(new Date(Date.now() + FUTURE_MINUTES * 60 * 1000));
    await publisher.promoteDue(AFTER());

    const entry = await prisma.auditLog.findFirst({
      where: { entityType: 'article', entityId: id, action: 'article.published' },
    });
    expect(entry).not.toBeNull();
    // No actor: the schedule fired, not a person. Attributing it to the editor who
    // scheduled it would name someone who was probably asleep.
    expect(entry?.actorUserId).toBeNull();
    expect(entry?.reason).toContain('scheduled for');
  });

  it('keeps the publish time it was given rather than the promotion time', async () => {
    // The feed is ordered by published_at. Overwriting it at promotion would push the
    // article to the top of the feed at a different moment than the editor chose.
    const chosen = new Date(Date.now() + FUTURE_MINUTES * 60 * 1000);
    const id = await createScheduled(chosen);
    await publisher.promoteDue(AFTER());

    const row = await prisma.article.findUniqueOrThrow({ where: { id } });
    expect(row.publishedAt?.getTime()).toBe(chosen.getTime());
  });
});
