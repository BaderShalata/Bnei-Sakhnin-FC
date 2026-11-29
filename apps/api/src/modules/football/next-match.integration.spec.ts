import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';

/**
 * Which match leads, against a real database.
 *
 * The case that matters is the one nobody thinks to check: kick-off has passed and the
 * operator has not pressed "Kick off" yet. That gap is minutes long and it happens every
 * match day — and it is exactly when every supporter opens the app.
 *
 * The selection is reproduced here rather than called through the service, because the
 * `where` clause *is* the behaviour.
 */
const PREFIX = 'next-match-test-';
const GRACE_MS = 3 * 60 * 60 * 1000;

async function scheduled(minutesFromNow: number, slugPart: string): Promise<string> {
  const teams = await prisma.team.findMany({ take: 2, select: { id: true } });
  if (teams.length < 2) throw new Error('Need two teams — run db:seed-football first');
  const id = randomUUID();
  const season = await prisma.season.findFirst({ select: { id: true } });
  await prisma.match.create({
    data: {
      id,
      seasonId: season!.id,
      homeTeamId: teams[0]!.id,
      awayTeamId: teams[1]!.id,
      status: 'scheduled',
      kickoffAt: new Date(Date.now() + minutesFromNow * 60 * 1000),
      venueName: `${PREFIX}${slugPart}`,
    },
  });
  return id;
}

/** The selection as football.service.ts builds it. */
async function nextMatchId(): Promise<string | null> {
  const live = await prisma.match.findFirst({
    where: { status: { in: ['live', 'half_time'] } },
    orderBy: { kickoffAt: 'asc' },
    select: { id: true },
  });
  if (live) return live.id;

  const upcoming = await prisma.match.findFirst({
    where: {
      status: 'scheduled',
      kickoffAt: { gte: new Date(Date.now() - GRACE_MS) },
    },
    orderBy: { kickoffAt: 'asc' },
    select: { id: true },
  });
  return upcoming?.id ?? null;
}

/**
 * Seeded fixtures are moved out of the way so these tests decide the answer, and moved
 * back afterwards. Restoring matters: this suite runs against the same database a
 * developer is using, and a test that quietly leaves every fixture 400 days out is a test
 * that breaks the next thing somebody looks at.
 */
const originalKickoffs = new Map<string, Date>();

beforeAll(async () => {
  const seeded = await prisma.match.findMany({
    where: { status: 'scheduled' },
    select: { id: true, kickoffAt: true },
  });
  for (const m of seeded) originalKickoffs.set(m.id, m.kickoffAt);
});

afterAll(async () => {
  await prisma.match.deleteMany({ where: { venueName: { startsWith: PREFIX } } });
  for (const [id, kickoffAt] of originalKickoffs) {
    await prisma.match.update({ where: { id }, data: { kickoffAt } });
  }
  await closeDatabase();
});

describe('next match selection (integration)', () => {
  beforeEach(async () => {
    await prisma.match.deleteMany({ where: { venueName: { startsWith: PREFIX } } });
    await prisma.match.updateMany({
      where: { status: 'scheduled', venueName: { not: { startsWith: PREFIX } } },
      data: { kickoffAt: new Date(Date.now() + 400 * 24 * 60 * 60 * 1000) },
    });
  });

  it('keeps a match whose kick-off has just passed', async () => {
    // The bug this exists for: at 20:00:01 the card used to jump to the fixture a
    // fortnight away, and jump back whenever someone in the ground pressed "Kick off".
    const today = await scheduled(-2, 'just-started');
    await scheduled(60 * 24 * 6, 'next-week');

    expect(await nextMatchId()).toBe(today);
  });

  it('still prefers the sooner of two upcoming matches', async () => {
    const sooner = await scheduled(60, 'sooner');
    await scheduled(60 * 48, 'later');

    expect(await nextMatchId()).toBe(sooner);
  });

  it('gives up on a match nobody ever started', async () => {
    // Beyond the window it is not "next" — it is a data problem, and advertising it
    // would hide that.
    await scheduled(-(GRACE_MS / 60_000) - 30, 'abandoned');
    const real = await scheduled(60 * 24, 'real-next');

    expect(await nextMatchId()).toBe(real);
  });

  it('a live match outranks one that kicks off sooner on the clock', async () => {
    // During a game that is the only fixture a supporter cares about.
    const late = await scheduled(-2, 'live-one');
    await prisma.match.update({ where: { id: late }, data: { status: 'live' } });
    await scheduled(-1, 'scheduled-one');

    expect(await nextMatchId()).toBe(late);
  });
});
