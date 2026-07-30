import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { MembershipService } from '../membership/membership.service';
import { multiplyPoints } from '../membership/benefits';

export interface LoyaltyMovement {
  points: number;
  reason: string;
  /** What caused it, so a supporter asking "where did these come from" can be answered. */
  sourceEntityType?: string;
  sourceEntityId?: string;
  /**
   * Makes replay safe. The same event delivered twice awards points once, because this is
   * unique in the database — not because a check ran first, which two concurrent deliveries
   * would both pass.
   */
  idempotencyKey: string;
}

/**
 * The loyalty ledger.
 *
 * **No module writes points directly.** Everything goes through `award`, which appends a
 * row and moves the balance in one transaction, so the two cannot disagree about anything
 * that committed. `balanceAfter` is stored rather than recomputed, so a disagreement about
 * a total can be traced to the exact movement that caused it rather than re-derived from a
 * ledger that has since grown.
 *
 * The table is append-only, enforced by a trigger for the same reason `audit_logs` is: a
 * balance somebody can quietly rewrite is not a balance a supporter can be shown. A mistake
 * is corrected by appending a reversing entry, which leaves the history intact.
 */
/**
 * Who appears on the leaderboard.
 *
 * A suspended account keeps its points — the ledger is a record and suspension is not a
 * confiscation — but it does not appear on a public board. A banned supporter at the top of
 * the table is a moderation decision undone by a scoreboard, and the same filter has to
 * apply to the rank arithmetic or someone below them is told they are one place lower than
 * they are.
 */
const VISIBLE_ON_BOARD = {
  user: { status: 'active' as const, deletedAt: null },
};

@Injectable()
export class LoyaltyService {
  private readonly logger = new Logger(LoyaltyService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly membership: MembershipService,
  ) {}

  async balance(userId: string): Promise<number> {
    const account = await this.prisma.loyaltyAccount.findUnique({
      where: { userId },
      select: { balance: true },
    });
    return account?.balance ?? 0;
  }

  /**
   * Append a movement. Returns the balance afterwards.
   *
   * Replaying the same `idempotencyKey` is not an error — it returns the balance and
   * changes nothing. A retry after a timeout is the ordinary case, and making it fail would
   * push callers towards not retrying.
   */
  async award(userId: string, movement: LoyaltyMovement): Promise<number> {
    if (movement.points === 0) {
      throw AppError.validation('A loyalty movement of zero points is not a movement.');
    }

    // The membership multiplier is applied here, once, at the single place points enter the
    // ledger — rather than at each of the callers that award them. A multiplier applied at
    // the call site is one a new caller forgets, and the supporter who paid for it never
    // finds out.
    //
    // Deductions are deliberately untouched by `multiplyPoints`: spending 100 points must
    // cost 100, not 150, or membership punishes the member for using it. The stored `points`
    // is the multiplied figure because that is what the balance actually moved by — a ledger
    // that records the base and shows the multiple is a ledger that does not reconcile.
    const benefits = await this.membership.benefitsFor(userId);
    const points = multiplyPoints(movement.points, benefits);

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Upsert first so the balance row exists to be locked and updated. A supporter's
        // first ever award and their tenth take the same path.
        const account = await tx.loyaltyAccount.upsert({
          where: { userId },
          create: { id: uuidv7(), userId, balance: 0 },
          update: {},
          select: { balance: true },
        });

        const balanceAfter = account.balance + points;
        if (balanceAfter < 0) {
          // The CHECK constraint would catch this too. Doing it here means the caller gets
          // a message about points rather than a database error about a constraint.
          throw AppError.validation(
            'That would take the balance below zero. Points are earned, not owed.',
          );
        }

        await tx.loyaltyTransaction.create({
          data: {
            id: uuidv7(),
            userId,
            points,
            balanceAfter,
            reason: movement.reason,
            ...(movement.sourceEntityType
              ? { sourceEntityType: movement.sourceEntityType }
              : {}),
            ...(movement.sourceEntityId ? { sourceEntityId: movement.sourceEntityId } : {}),
            idempotencyKey: movement.idempotencyKey,
          },
        });

        await tx.loyaltyAccount.update({
          where: { userId },
          data: { balance: balanceAfter },
        });

        return balanceAfter;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Already awarded. The unique index on idempotency_key is what makes this safe, and
        // returning the current balance is what makes a retry harmless.
        this.logger.debug(
          { userId, key: movement.idempotencyKey },
          'Loyalty movement replayed — already awarded',
        );
        return this.balance(userId);
      }
      throw error;
    }
  }

  /** A supporter's own history: what they earned, when, and for what. */
  async history(userId: string, limit = 50) {
    return this.prisma.loyaltyTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 100),
      select: {
        points: true,
        balanceAfter: true,
        reason: true,
        createdAt: true,
      },
    });
  }

  /**
   * The leaderboard, and the caller's own place in it.
   *
   * The rank is computed by counting balances strictly above the caller's rather than by
   * scanning the page for them: someone in 4,000th place is not on the first page, and a
   * leaderboard that cannot tell them where they stand is a leaderboard they stop opening.
   */
  async leaderboard(userId: string | null, limit = 20, offset = 0) {
    const [rows, total] = await Promise.all([
      this.prisma.loyaltyAccount.findMany({
        where: { balance: { gt: 0 }, ...VISIBLE_ON_BOARD },
        orderBy: [{ balance: 'desc' }, { userId: 'asc' }],
        take: Math.min(limit, 100),
        skip: offset,
        select: {
          balance: true,
          user: { select: { id: true, profile: { select: { displayName: true } } } },
        },
      }),
      this.prisma.loyaltyAccount.count({ where: { balance: { gt: 0 }, ...VISIBLE_ON_BOARD } }),
    ]);

    let me: { rank: number; balance: number } | null = null;
    if (userId) {
      const account = await this.prisma.loyaltyAccount.findUnique({
        where: { userId },
        select: { balance: true },
      });
      if (account && account.balance > 0) {
        const above = await this.prisma.loyaltyAccount.count({
          where: { balance: { gt: account.balance }, ...VISIBLE_ON_BOARD },
        });
        me = { rank: above + 1, balance: account.balance };
      }
    }

    return {
      total,
      entries: rows.map((row, index) => ({
        rank: offset + index + 1,
        // Falls back to a neutral label rather than an email address. A leaderboard that
        // publishes the addresses of everyone on it is a data leak with a scoreboard.
        name: row.user.profile?.displayName ?? 'Supporter',
        isMe: userId !== null && row.user.id === userId,
        balance: row.balance,
      })),
      me,
    };
  }
}
