import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { MembershipService } from './membership.service';
import { needsRenewalReminder, RENEWAL_REMINDER_DAYS } from './benefits';

/**
 * Expires lapsed memberships and queues renewal reminders.
 *
 * Two jobs in one pass because they read the same rows and neither is urgent. Same shape as
 * every other relay here: skipped entirely under `NODE_ENV=test` so a suite never races a
 * background writer, bounded per run, and taking an injectable `now`.
 *
 * It does **not** decide entitlement. `benefitsFor` already checks the clock, so a sweeper
 * that has not run yet cannot hand out a discount — this keeps the status column honest for
 * the admin screens and for the reminder, which is a reporting concern rather than a
 * correctness one.
 */
@Injectable()
export class MembershipSweeper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MembershipSweeper.name);

  // Memberships turn over on a day boundary, not a minute one. Polling faster is noise on a
  // table that changes a handful of times a day.
  private static readonly POLL_INTERVAL_MS = 15 * 60 * 1000;

  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly memberships: MembershipService,
  ) {}

  onModuleInit(): void {
    // Not started under test: a background timer outliving a run hangs the suite, and `sweep`
    // is called directly by the tests that matter. Same rule as every other relay here.
    if (process.env.NODE_ENV === 'test') return;

    this.timer = setInterval(() => void this.tick(), MembershipSweeper.POLL_INTERVAL_MS);
    this.logger.log(
      `Membership sweeper polling every ${MembershipSweeper.POLL_INTERVAL_MS / 60_000} minutes`,
    );
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    // Overlap guard: a slow pass must not have a second start on top of it and queue the same
    // reminder twice from two transactions that both saw a null stamp.
    if (this.running) return;
    this.running = true;
    try {
      await this.sweep();
    } catch (error) {
      this.logger.error({ error }, 'Membership sweep failed');
    } finally {
      this.running = false;
    }
  }

  /** Exposed without the decorator so a test can drive it at an exact moment. */
  async sweep(now = new Date()): Promise<{ expired: number; reminded: number }> {
    const expired = await this.memberships.expireLapsed(now);
    const reminded = await this.queueRenewalReminders(now);
    return { expired, reminded };
  }

  /**
   * A reminder a fortnight out, sent once.
   *
   * `renewalRemindedAt` is stamped in the same transaction as the outbox row, so a crash
   * between the two cannot produce a reminder nobody recorded or a record with no reminder.
   * A renewal notice arriving nightly for a fortnight is how a supporter learns to filter the
   * club's email — and then misses the one that matters.
   */
  private async queueRenewalReminders(now: Date): Promise<number> {
    const due = await this.prisma.membership.findMany({
      where: {
        status: 'active',
        renewalRemindedAt: null,
        endsAt: {
          gt: now,
          lte: new Date(now.getTime() + RENEWAL_REMINDER_DAYS * 86_400_000),
        },
      },
      include: {
        user: { select: { email: true, preferredLocale: true } },
        tier: { include: { translations: true } },
      },
      take: 100,
    });

    let queued = 0;
    for (const membership of due) {
      // Re-checked against the pure function rather than trusting the query. The two should
      // agree; if they ever stop agreeing, the function is the one with the tests.
      if (!needsRenewalReminder(membership, now)) continue;
      if (!membership.user.email) continue;

      try {
        await this.prisma.$transaction(async (tx) => {
          await tx.outboxMessage.create({
            data: {
              id: uuidv7(),
              topic: 'membership.renewal_due',
              payload: {
                to: membership.user.email,
                locale: membership.user.preferredLocale,
                cardNumber: membership.cardNumber,
                endsAt: membership.endsAt.toISOString(),
                tier:
                  membership.tier.translations.find(
                    (t) => t.locale === membership.user.preferredLocale,
                  )?.name ?? membership.tier.key,
              },
            },
          });

          // Stamped inside the same transaction as the message. A crash between the two would
          // otherwise mean either a reminder nobody recorded, or a record with no reminder —
          // and the second is silent.
          await tx.membership.update({
            where: { id: membership.id },
            data: { renewalRemindedAt: now },
          });
        });
        queued += 1;
      } catch (error) {
        this.logger.error(
          { membershipId: membership.id, error },
          'Could not queue a renewal reminder',
        );
      }
    }

    if (queued > 0) this.logger.log({ queued }, 'Renewal reminders queued');
    return queued;
  }
}
