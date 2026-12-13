import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { LoyaltyService } from './loyalty.service';
import type { PrismaService } from '@/shared/database/prisma.service';
import type { MembershipService } from '@/modules/membership/membership.service';
import { NO_MEMBERSHIP } from '@/modules/membership/benefits';

/**
 * A stub membership service. These suites are about the behaviour under test, not about
 * membership — a real one would make every expectation depend on a tier configuration that
 * has nothing to do with what is being asserted.
 */
const noMembership = {
  benefitsFor: () => Promise.resolve(NO_MEMBERSHIP),
} as unknown as MembershipService;

/**
 * The loyalty ledger, against a real database.
 *
 * Three of the phase's acceptance criteria live here: every movement is a ledger entry with
 * `balance_after`, no module writes points directly, and replaying an event with the same
 * idempotency key awards points once.
 *
 * The last one is enforced by a unique index rather than a check, for the reason it always
 * is: a retry after a timeout is the ordinary case, and two deliveries arriving together
 * both pass a check-then-insert.
 */
const service = () => new LoyaltyService(prisma as unknown as PrismaService, noMembership);
const users: string[] = [];

afterAll(async () => {
  // Neutralised, not deleted. Deleting a user cascades into loyalty_transactions, and the
  // append-only trigger refuses — the same wall audit_logs puts up, now for points too.
  // That is § Needs you 5 gaining a second cause rather than a problem with this test.
  if (users.length) {
    await prisma.user.updateMany({
      where: { id: { in: users } },
      data: { status: 'suspended', passwordHash: '$argon2id$disabled-probe-account' },
    });
  }
  await closeDatabase();
});

async function supporter(): Promise<string> {
  const id = randomUUID();
  await prisma.user.create({
    data: { id, email: `loyalty-${id}@sakhnin.test`, passwordHash: '$argon2id$disabled' },
  });
  users.push(id);
  return id;
}

describe('the ledger', () => {
  it('records balance_after on every movement', async () => {
    const user = await supporter();
    const loyalty = service();

    await loyalty.award(user, {
      points: 5,
      reason: 'prediction',
      idempotencyKey: `a-${user}`,
    });
    await loyalty.award(user, { points: 3, reason: 'poll', idempotencyKey: `b-${user}` });

    const rows = await prisma.loyaltyTransaction.findMany({
      where: { userId: user },
      orderBy: { createdAt: 'asc' },
      select: { points: true, balanceAfter: true },
    });
    expect(rows.map((r) => [r.points, r.balanceAfter])).toEqual([
      [5, 5],
      [3, 8],
    ]);
  });

  it('keeps the account balance in step with the ledger', async () => {
    const user = await supporter();
    const loyalty = service();

    await loyalty.award(user, {
      points: 7,
      reason: 'prediction',
      idempotencyKey: `c-${user}`,
    });

    expect(await loyalty.balance(user)).toBe(7);
  });

  it('awards once when the same event is replayed', async () => {
    // The criterion. A retry after a timeout must not pay twice.
    const user = await supporter();
    const loyalty = service();
    const key = `replay-${user}`;

    await loyalty.award(user, { points: 5, reason: 'prediction', idempotencyKey: key });
    const balance = await loyalty.award(user, {
      points: 5,
      reason: 'prediction',
      idempotencyKey: key,
    });

    expect(balance).toBe(5);
    expect(await prisma.loyaltyTransaction.count({ where: { userId: user } })).toBe(1);
  });

  it('awards once when the same event arrives twice at the same moment', async () => {
    // The check-then-insert version of this passes the test above and loses this one.
    const user = await supporter();
    const loyalty = service();
    const key = `race-${user}`;

    await Promise.all(
      Array.from({ length: 8 }, () =>
        loyalty.award(user, { points: 5, reason: 'prediction', idempotencyKey: key }),
      ),
    );

    expect(await prisma.loyaltyTransaction.count({ where: { userId: user } })).toBe(1);
    expect(await loyalty.balance(user)).toBe(5);
  });

  it('refuses to take a balance below zero', async () => {
    const user = await supporter();
    const loyalty = service();
    await loyalty.award(user, { points: 3, reason: 'poll', idempotencyKey: `d-${user}` });

    await expect(
      loyalty.award(user, { points: -10, reason: 'correction', idempotencyKey: `e-${user}` }),
    ).rejects.toThrow(/below zero/i);
  });

  it('cannot be edited or deleted, only appended to', async () => {
    // Append-only for the same reason audit_logs is: a balance somebody can quietly rewrite
    // is not a balance a supporter can be shown.
    const user = await supporter();
    const loyalty = service();
    await loyalty.award(user, { points: 5, reason: 'poll', idempotencyKey: `f-${user}` });
    const row = await prisma.loyaltyTransaction.findFirst({ where: { userId: user } });

    await expect(
      prisma.loyaltyTransaction.update({
        where: { id: row!.id },
        data: { points: 500 },
      }),
    ).rejects.toThrow(/append-only/i);

    await expect(prisma.loyaltyTransaction.delete({ where: { id: row!.id } })).rejects.toThrow(
      /append-only/i,
    );
  });
});

describe('the leaderboard', () => {
  it('ranks by balance and finds the caller even when they are off the page', async () => {
    const loyalty = service();
    const top = await supporter();
    const low = await supporter();
    await loyalty.award(top, { points: 90_000, reason: 'seed', idempotencyKey: `t-${top}` });
    await loyalty.award(low, { points: 1, reason: 'seed', idempotencyKey: `l-${low}` });

    const board = await loyalty.leaderboard(low, 1, 0);

    expect(board.entries[0]?.balance).toBeGreaterThanOrEqual(90_000);
    // Not on the page, and still told where they stand — otherwise it is a leaderboard they
    // stop opening.
    expect(board.me?.balance).toBe(1);
    expect(board.me?.rank).toBeGreaterThan(1);
  });

  it('leaves a suspended supporter off the board', async () => {
    // Their points survive — the ledger is a record and suspension is not a confiscation —
    // but a banned supporter at the top of the table is a moderation decision undone by a
    // scoreboard. Found by looking at a live leaderboard that was 65 suspended probes.
    const loyalty = service();
    const banned = await supporter();
    await loyalty.award(banned, {
      points: 99_999,
      reason: 'seed',
      idempotencyKey: `banned-${banned}`,
    });
    await prisma.user.update({ where: { id: banned }, data: { status: 'suspended' } });

    const board = await loyalty.leaderboard(null, 5, 0);

    expect(board.entries.some((e) => e.balance === 99_999)).toBe(false);
    // And still holds their points, which is the other half of the rule.
    expect(await loyalty.balance(banned)).toBe(99_999);
  });

  it('does not publish anybody’s email address', async () => {
    const loyalty = service();
    const user = await supporter();
    await loyalty.award(user, { points: 5, reason: 'seed', idempotencyKey: `n-${user}` });

    const board = await loyalty.leaderboard(null, 100, 0);
    const mine = board.entries.find((e) => e.balance === 5);

    expect(mine?.name).not.toContain('@');
  });
});
