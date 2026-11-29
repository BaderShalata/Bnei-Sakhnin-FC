import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { PollsService } from './polls.service';
import type { PrismaService } from '@/shared/database/prisma.service';

/**
 * Polls, against a real database.
 *
 * Three rules carry the feature, and two of them were wrong when first written — both found
 * by driving the running API rather than by reading:
 *
 * 1. The DTO validated option ids as UUIDv4. This project issues UUIDv7, so the vote
 *    endpoint rejected every real option. A typecheck cannot show that.
 * 2. The unique index was `(poll, user, option)`, which stops the same option twice and
 *    nothing else — one supporter could vote for every player in a Man of the Match poll.
 *    That is the plan's own acceptance criterion and it did not hold.
 *
 * The slot column is what makes the third rule true without a race: each vote claims slot
 * 0..N-1 for its (poll, user), so two concurrent first votes both compute slot 0 and one
 * loses on the index. Verified live with ten simultaneous requests — one 201, nine 409s,
 * one row.
 */
const service = () => new PollsService(prisma as unknown as PrismaService);

const created: string[] = [];
const users: string[] = [];

afterAll(async () => {
  if (created.length) await prisma.poll.deleteMany({ where: { id: { in: created } } });
  if (users.length) await prisma.user.deleteMany({ where: { id: { in: users } } });
  await closeDatabase();
});

const AT = (offsetMinutes: number) =>
  new Date(Date.UTC(2026, 6, 30, 12, 0, 0) + offsetMinutes * 60_000);
const NOW = AT(0);

async function voter(verified = true): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: {
      id,
      email: `poll-probe-${id}@sakhnin.test`,
      passwordHash: '$argon2id$disabled-probe-account',
      ...(verified ? { emailVerifiedAt: new Date() } : {}),
    },
  });
  users.push(id);
  return id;
}

async function poll(
  opts: {
    status?: 'open' | 'closed' | 'draft';
    opensAt?: Date;
    closesAt?: Date;
    multiSelect?: boolean;
    maxSelections?: number;
    verifiedOnly?: boolean;
  } = {},
): Promise<{ id: string; options: string[] }> {
  const id = randomUUID();
  const optionIds = [randomUUID(), randomUUID(), randomUUID()];
  await prisma.poll.create({
    data: {
      id,
      type: 'motm',
      status: opts.status ?? 'open',
      opensAt: opts.opensAt ?? AT(-60),
      closesAt: opts.closesAt ?? AT(60),
      multiSelect: opts.multiSelect ?? false,
      maxSelections: opts.maxSelections ?? 1,
      verifiedOnly: opts.verifiedOnly ?? true,
      translations: {
        create: [{ id: randomUUID(), locale: 'ar', question: 'من هو رجل المباراة؟' }],
      },
      options: {
        create: optionIds.map((optionId, index) => ({
          id: optionId,
          sortOrder: index,
          translations: {
            create: [{ id: randomUUID(), locale: 'ar', label: `خيار ${index + 1}` }],
          },
        })),
      },
    },
  });
  created.push(id);
  return { id, options: optionIds };
}

let polls: PollsService;
beforeEach(() => {
  polls = service();
});

describe('one vote per supporter', () => {
  it('accepts the first vote', async () => {
    const p = await poll();
    const user = await voter();

    const view = await polls.vote(p.id, [p.options[0]!], user, 'ar', NOW);

    expect(view.hasVoted).toBe(true);
    expect(view.options[0]?.voteCount).toBe(1);
    expect(view.options[0]?.votedByMe).toBe(true);
  });

  it('rejects the same option twice', async () => {
    const p = await poll();
    const user = await voter();
    await polls.vote(p.id, [p.options[0]!], user, 'ar', NOW);

    await expect(polls.vote(p.id, [p.options[0]!], user, 'ar', NOW)).rejects.toThrow(
      /already voted/i,
    );
  });

  it('rejects a DIFFERENT option in a single-select poll', async () => {
    // The one that was broken. The old index only stopped the same option twice, so one
    // supporter could vote for every player on the pitch.
    const p = await poll();
    const user = await voter();
    await polls.vote(p.id, [p.options[0]!], user, 'ar', NOW);

    await expect(polls.vote(p.id, [p.options[1]!], user, 'ar', NOW)).rejects.toThrow(
      /already voted/i,
    );
  });

  it('rejects more choices than the poll allows, in one request', async () => {
    const p = await poll();
    const user = await voter();

    await expect(
      polls.vote(p.id, [p.options[0]!, p.options[1]!], user, 'ar', NOW),
    ).rejects.toThrow(/one choice/i);
  });

  it('lets a multi-select poll take its allowance, then stops', async () => {
    const p = await poll({ multiSelect: true, maxSelections: 2 });
    const user = await voter();

    await polls.vote(p.id, [p.options[0]!, p.options[1]!], user, 'ar', NOW);

    await expect(polls.vote(p.id, [p.options[2]!], user, 'ar', NOW)).rejects.toThrow(
      /already used/i,
    );
  });

  it('counts a multi-select allowance across separate requests', async () => {
    // Splitting one decision into two requests must not get past the limit.
    const p = await poll({ multiSelect: true, maxSelections: 2 });
    const user = await voter();

    await polls.vote(p.id, [p.options[0]!], user, 'ar', NOW);
    await polls.vote(p.id, [p.options[1]!], user, 'ar', NOW);

    await expect(polls.vote(p.id, [p.options[2]!], user, 'ar', NOW)).rejects.toThrow();
  });
});

describe('the clock decides, not the status', () => {
  it('refuses a vote after the closing time even while the status says open', async () => {
    // The same ordering as scheduled articles: a forgotten flag must not extend voting on
    // an award.
    const p = await poll({ status: 'open', closesAt: AT(-1) });
    const user = await voter();

    await expect(polls.vote(p.id, [p.options[0]!], user, 'ar', NOW)).rejects.toThrow(
      /closed/i,
    );
  });

  it('refuses a vote before the opening time', async () => {
    const p = await poll({ status: 'open', opensAt: AT(30), closesAt: AT(90) });
    const user = await voter();

    await expect(polls.vote(p.id, [p.options[0]!], user, 'ar', NOW)).rejects.toThrow(
      /not open/i,
    );
  });

  it('refuses a vote on a draft', async () => {
    const p = await poll({ status: 'draft' });
    const user = await voter();

    await expect(polls.vote(p.id, [p.options[0]!], user, 'ar', NOW)).rejects.toThrow();
  });
});

describe('results stay hidden until they should not', () => {
  it('hides the tally from someone who has not voted', async () => {
    // Null rather than zero: zero is a number a client renders as a result bar, and "no
    // votes yet" is not what is being said.
    const p = await poll();
    const other = await voter();
    await polls.vote(p.id, [p.options[0]!], other, 'ar', NOW);

    const view = await polls.byId(p.id, 'ar', await voter(), NOW);

    expect(view.totalVotes).toBeNull();
    expect(view.options.every((o) => o.voteCount === null)).toBe(true);
  });

  it('shows it to someone who has', async () => {
    const p = await poll();
    const user = await voter();

    const view = await polls.vote(p.id, [p.options[0]!], user, 'ar', NOW);

    expect(view.totalVotes).toBe(1);
  });

  it('shows it to everyone once voting has closed', async () => {
    const p = await poll({ status: 'open', closesAt: AT(-1) });

    const view = await polls.byId(p.id, 'ar', null, NOW);

    expect(view.open).toBe(false);
    expect(view.totalVotes).toBe(0);
  });
});

describe('who may vote', () => {
  it('turns away an unverified account', async () => {
    // A poll is exactly what a bulk-registration bot targets, and an unverified address is
    // not a person yet.
    const p = await poll({ verifiedOnly: true });
    const unverified = await voter(false);

    await expect(polls.vote(p.id, [p.options[0]!], unverified, 'ar', NOW)).rejects.toThrow(
      /Confirm your email/i,
    );
  });

  it('lets one in when the poll does not require verification', async () => {
    const p = await poll({ verifiedOnly: false });
    const unverified = await voter(false);

    await expect(
      polls.vote(p.id, [p.options[0]!], unverified, 'ar', NOW),
    ).resolves.toBeTruthy();
  });

  it('refuses an option belonging to another poll, without echoing it back', async () => {
    const p = await poll();
    const other = await poll();
    const user = await voter();

    const error = await polls
      .vote(p.id, [other.options[0]!], user, 'ar', NOW)
      .catch((e: Error) => e);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain(other.options[0]!);
  });
});
