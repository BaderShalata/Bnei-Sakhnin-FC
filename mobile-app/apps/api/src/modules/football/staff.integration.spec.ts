import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';

/**
 * The coaching staff, against a real database.
 *
 * The property that matters is the one an editor relies on without thinking about it:
 * unticking "currently on the staff" has to actually remove someone from the club page.
 * A coach who has left and still appears is the club publishing something untrue about a
 * person, which is a different order of mistake from a stale fixture list.
 */
const SLUG = 'integration-test-coach';

async function club(): Promise<string> {
  const team = await prisma.team.findFirst({ where: { isClub: true }, select: { id: true } });
  if (!team) throw new Error('No club team seeded — run db:seed-football first');
  return team.id;
}

/** The public query, reproduced as squad.service.ts builds it. */
async function publicStaffSlugs(): Promise<string[]> {
  const rows = await prisma.staffMember.findMany({
    where: { isActive: true, team: { isClub: true } },
    orderBy: [{ sortOrder: 'asc' }],
    select: { slug: true },
  });
  return rows.map((r) => r.slug);
}

async function create(isActive: boolean, sortOrder = 50): Promise<string> {
  await prisma.staffMember.deleteMany({ where: { slug: SLUG } });
  const id = randomUUID();
  await prisma.staffMember.create({
    data: {
      id,
      slug: SLUG,
      teamId: await club(),
      role: 'fitness_coach',
      sortOrder,
      isActive,
      translations: {
        create: [
          { locale: 'ar', fullName: 'مدرب لياقة', roleName: 'مدرب اللياقة' },
          { locale: 'en', fullName: 'Fitness Coach', roleName: 'Fitness Coach' },
        ],
      },
    },
  });
  return id;
}

afterAll(async () => {
  await prisma.staffMember.deleteMany({ where: { slug: SLUG } });
  await closeDatabase();
});

describe('coaching staff (integration)', () => {
  beforeEach(async () => {
    await prisma.staffMember.deleteMany({ where: { slug: SLUG } });
  });

  it('an active staff member appears on the club page', async () => {
    await create(true);
    expect(await publicStaffSlugs()).toContain(SLUG);
  });

  it('deactivating one removes them', async () => {
    const id = await create(true);
    await prisma.staffMember.update({ where: { id }, data: { isActive: false } });
    expect(await publicStaffSlugs()).not.toContain(SLUG);
  });

  it('orders by sortOrder, which is what the field is for', async () => {
    // Asserted between two rows this test owns, not against absolute position: the seed
    // already places a head coach at 0, and a test that assumed first place would be
    // measuring the seed rather than the ordering.
    const other = `${SLUG}-2`;
    await prisma.staffMember.deleteMany({ where: { slug: other } });
    await create(true, 90);
    await prisma.staffMember.create({
      data: {
        id: randomUUID(),
        slug: other,
        teamId: await club(),
        role: 'analyst',
        sortOrder: 10,
        isActive: true,
        translations: { create: [{ locale: 'ar', fullName: 'محلل', roleName: 'محلل' }] },
      },
    });

    try {
      const slugs = await publicStaffSlugs();
      expect(slugs.indexOf(other)).toBeLessThan(slugs.indexOf(SLUG));
    } finally {
      await prisma.staffMember.deleteMany({ where: { slug: other } });
    }
  });

  it('every active staff member has a name in at least one language', async () => {
    // A row with no translation resolves to nothing and would render as a blank line on
    // the club page — a person with no name, which reads as a broken screen.
    const rows = await prisma.staffMember.findMany({
      where: { isActive: true },
      select: { slug: true, translations: { select: { locale: true } } },
    });
    const nameless = rows.filter((r) => r.translations.length === 0).map((r) => r.slug);
    expect(nameless).toEqual([]);
  });

  it('slugs are unique, so a URL cannot mean two people', async () => {
    await create(true);
    await expect(
      prisma.staffMember.create({
        data: {
          id: randomUUID(),
          slug: SLUG,
          teamId: await club(),
          role: 'analyst',
          translations: { create: [{ locale: 'ar', fullName: 'آخر', roleName: 'محلل' }] },
        },
      }),
    ).rejects.toThrow();
  });
});
