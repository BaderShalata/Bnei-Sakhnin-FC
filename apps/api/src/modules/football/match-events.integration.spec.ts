import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';

/**
 * Match timeline ordering, against a real database.
 *
 * A timeline that contradicts what happened is the fastest way to make a match page
 * untrustworthy, and the case that breaks it is ordinary: an operator catching up during
 * stoppage time enters the 45+2 substitution and then remembers the 45' card. The events
 * are stored correctly; only the order they come back in was wrong.
 *
 * This asserts the ordering clause directly rather than through the service, because the
 * clause *is* the behaviour — and because Postgres sorting NULLs last by default is the
 * exact trap it has to avoid.
 */
const NOTE = 'ordering-integration';

async function clubMatch(): Promise<{ id: string; teamId: string }> {
  const match = await prisma.match.findFirst({ select: { id: true, homeTeamId: true } });
  if (!match) throw new Error('No match seeded — run db:seed-football first');
  return { id: match.id, teamId: match.homeTeamId };
}

async function event(minute: number, stoppage: number | null, type: string) {
  const { id: matchId, teamId } = await clubMatch();
  await prisma.matchEvent.create({
    data: {
      id: randomUUID(),
      matchId,
      type: type as never,
      minute,
      stoppageMinute: stoppage,
      teamId,
      note: NOTE,
    },
  });
  // Distinct createdAt values, so the tie-break is doing the work rather than luck.
  await new Promise((r) => setTimeout(r, 5));
}

async function ordered(): Promise<string[]> {
  const rows = await prisma.matchEvent.findMany({
    where: { note: NOTE, deletedAt: null },
    orderBy: [
      { minute: 'asc' },
      { stoppageMinute: { sort: 'asc', nulls: 'first' } },
      { createdAt: 'asc' },
    ],
    select: { minute: true, stoppageMinute: true },
  });
  return rows.map((r) =>
    r.stoppageMinute === null ? `${r.minute}` : `${r.minute}+${r.stoppageMinute}`,
  );
}

afterAll(async () => {
  await prisma.matchEvent.deleteMany({ where: { note: NOTE } });
  await closeDatabase();
});

describe('match timeline ordering (integration)', () => {
  beforeEach(async () => {
    await prisma.matchEvent.deleteMany({ where: { note: NOTE } });
  });

  it('puts the start of a minute before its stoppage time', async () => {
    // Entered in the wrong order on purpose: this is what an operator catching up does.
    await event(45, 2, 'substitution');
    await event(45, null, 'yellow_card');

    expect(await ordered()).toEqual(['45', '45+2']);
  });

  it('orders stoppage minutes among themselves', async () => {
    await event(90, 4, 'goal');
    await event(90, 1, 'yellow_card');
    await event(90, null, 'substitution');

    expect(await ordered()).toEqual(['90', '90+1', '90+4']);
  });

  it('still falls back to entry order within the same instant of the match', async () => {
    // Two events genuinely at 63' — a substitution and the card that caused it. Nothing
    // in the data distinguishes them, so the order they were entered in is the best
    // available answer and must be stable rather than arbitrary.
    await event(63, null, 'yellow_card');
    await event(63, null, 'substitution');

    const rows = await prisma.matchEvent.findMany({
      where: { note: NOTE },
      orderBy: [
        { minute: 'asc' },
        { stoppageMinute: { sort: 'asc', nulls: 'first' } },
        { createdAt: 'asc' },
      ],
      select: { type: true },
    });
    expect(rows.map((r) => r.type)).toEqual(['yellow_card', 'substitution']);
  });

  it('keeps minutes in order regardless of stoppage', async () => {
    await event(46, null, 'goal');
    await event(45, 3, 'yellow_card');

    expect(await ordered()).toEqual(['45+3', '46']);
  });
});
