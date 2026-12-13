import { afterAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';

import { closeDatabase, prisma } from '@/test/integration-setup';
import { LoyaltyService } from './loyalty.service';
import { PredictionsService } from './predictions.service';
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
 * Predictions, against a real database.
 *
 * The phase's hardest acceptance criterion is here: **editing a future round's rules does
 * not change any already-scored historical round**. It holds because a round carries a
 * snapshot rather than a reference, and because the snapshot is frozen by a database
 * trigger the moment it scores anything — not by a service remembering to.
 */
const loyalty = () => new LoyaltyService(prisma as unknown as PrismaService, noMembership);
const service = () => new PredictionsService(prisma as unknown as PrismaService, loyalty());

const users: string[] = [];
const rounds: string[] = [];
const rules: string[] = [];

afterAll(async () => {
  if (rounds.length)
    await prisma.predictionRound.deleteMany({ where: { id: { in: rounds } } });
  if (rules.length) {
    // Unfreeze first — the trigger only guards the rules themselves, not the row's life.
    await prisma.predictionRules.deleteMany({ where: { id: { in: rules } } });
  }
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
    data: { id, email: `pred-${id}@sakhnin.test`, passwordHash: '$argon2id$disabled' },
  });
  users.push(id);
  return id;
}

let versionCounter = 90_000;

async function round(opts: {
  deadlineAt?: Date;
  status?: 'draft' | 'open' | 'locked' | 'scored';
  exactScore?: number;
}): Promise<{ id: string; rulesId: string; questionId: string }> {
  const match = await prisma.match.findFirst({ select: { id: true } });
  if (!match) throw new Error('Seed football data first');

  const rulesId = randomUUID();
  await prisma.predictionRules.create({
    data: {
      id: rulesId,
      version: (versionCounter += 1),
      rules: {
        exactScore: opts.exactScore ?? 5,
        correctWinner: 2,
        goalDifference: 1,
      },
    },
  });
  rules.push(rulesId);

  const id = randomUUID();
  const questionId = randomUUID();
  await prisma.predictionRound.create({
    data: {
      id,
      label: 'Probe round',
      status: opts.status ?? 'open',
      opensAt: new Date(Date.now() - 3_600_000),
      deadlineAt: opts.deadlineAt ?? new Date(Date.now() + 3_600_000),
      rulesId,
      questions: {
        create: [{ id: questionId, matchId: match.id, type: 'exact_score' }],
      },
    },
  });
  rounds.push(id);
  return { id, rulesId, questionId };
}

describe('the deadline decides', () => {
  it('accepts an answer before it', async () => {
    const r = await round({});
    const user = await supporter();

    await expect(service().answer(r.questionId, { home: 2, away: 1 }, user)).resolves.toEqual({
      accepted: true,
    });
  });

  it('lets a supporter change their mind before it', async () => {
    // The deadline is the commitment, not the first submission.
    const r = await round({});
    const user = await supporter();
    await service().answer(r.questionId, { home: 2, away: 1 }, user);
    await service().answer(r.questionId, { home: 3, away: 0 }, user);

    const rows = await prisma.predictionAnswer.findMany({
      where: { questionId: r.questionId, userId: user },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.answer).toEqual({ home: 3, away: 0 });
  });

  it('refuses an answer after it, even while the status still says open', async () => {
    // The criterion, and the same ordering as scheduled articles: a forgotten flag must not
    // let someone predict a result they have already watched.
    const r = await round({ status: 'open', deadlineAt: new Date(Date.now() - 1000) });
    const user = await supporter();

    await expect(service().answer(r.questionId, { home: 2, away: 1 }, user)).rejects.toThrow(
      /deadline/i,
    );
  });

  it('rejects a scoreline that is not one', async () => {
    const r = await round({});
    const user = await supporter();

    await expect(service().answer(r.questionId, { home: -1, away: 1 }, user)).rejects.toThrow(
      /score/i,
    );
  });
});

describe('scoring under the rules the round was judged by', () => {
  it('pays out and moves the ledger', async () => {
    const r = await round({});
    const user = await supporter();
    await service().answer(r.questionId, { home: 2, away: 1 }, user);
    await prisma.predictionQuestion.update({
      where: { id: r.questionId },
      data: { correctAnswer: { home: 2, away: 1 }, resolvedAt: new Date() },
    });

    const result = await service().scoreRound(r.id);

    expect(result.pointsAwarded).toBe(5);
    expect(await loyalty().balance(user)).toBe(5);
  });

  it('pays once when the scorer is run twice', async () => {
    // Re-running is the obvious response to a partial failure and must not be expensive.
    const r = await round({});
    const user = await supporter();
    await service().answer(r.questionId, { home: 2, away: 1 }, user);
    await prisma.predictionQuestion.update({
      where: { id: r.questionId },
      data: { correctAnswer: { home: 2, away: 1 }, resolvedAt: new Date() },
    });

    await service().scoreRound(r.id);
    await service().scoreRound(r.id);

    expect(await loyalty().balance(user)).toBe(5);
  });

  it('freezes the rules once they have scored something', async () => {
    const r = await round({});
    const user = await supporter();
    await service().answer(r.questionId, { home: 1, away: 1 }, user);
    await prisma.predictionQuestion.update({
      where: { id: r.questionId },
      data: { correctAnswer: { home: 1, away: 1 }, resolvedAt: new Date() },
    });
    await service().scoreRound(r.id);

    // The database refuses, not the service. A rules edit made through psql or a future
    // admin screen would otherwise rewrite what this round paid out.
    await expect(
      prisma.predictionRules.update({
        where: { id: r.rulesId },
        data: { rules: { exactScore: 999, correctWinner: 2, goalDifference: 1 } },
      }),
    ).rejects.toThrow(/immutable/i);
  });

  it('does not change a scored round when a NEW rule version is created', async () => {
    // The criterion in full. A later round scoring 10 for an exact score leaves the earlier
    // round's supporters on the 5 they were awarded.
    const early = await round({ exactScore: 5 });
    const earlyUser = await supporter();
    await service().answer(early.questionId, { home: 2, away: 1 }, earlyUser);
    await prisma.predictionQuestion.update({
      where: { id: early.questionId },
      data: { correctAnswer: { home: 2, away: 1 }, resolvedAt: new Date() },
    });
    await service().scoreRound(early.id);

    const later = await round({ exactScore: 10 });
    const laterUser = await supporter();
    await service().answer(later.questionId, { home: 2, away: 1 }, laterUser);
    await prisma.predictionQuestion.update({
      where: { id: later.questionId },
      data: { correctAnswer: { home: 2, away: 1 }, resolvedAt: new Date() },
    });
    await service().scoreRound(later.id);

    expect(await loyalty().balance(earlyUser)).toBe(5);
    expect(await loyalty().balance(laterUser)).toBe(10);

    // And re-running the old round still pays what it always did.
    await service().scoreRound(early.id);
    expect(await loyalty().balance(earlyUser)).toBe(5);
  });
});
