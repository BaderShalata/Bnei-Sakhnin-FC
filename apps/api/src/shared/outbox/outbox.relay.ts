import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { MailService } from '@/shared/mail/mail.service';
import { loadEnv } from '@/config/env';
import {
  OUTBOX_TOPICS,
  type DuplicateRegistrationPayload,
  type PasswordChangedPayload,
  type PasswordResetPayload,
  type EmailVerificationPayload,
} from './outbox.service';

/**
 * Publishes outbox messages.
 *
 * A polling relay, not BullMQ. That is a deliberate Phase 1 choice: polling one small
 * indexed table every few seconds is simple enough to reason about and has no failure mode
 * beyond "runs late", whereas a queue adds a second source of truth for in-flight work.
 * When throughput demands it, this is replaced by a BullMQ producer — the outbox table
 * stays, because it is what makes the handoff atomic.
 *
 * Failure handling:
 *   - transient failures retry with exponential backoff, up to MAX_RETRIES
 *   - after that the message is marked `failed` and left in place for inspection
 *   - a message is never silently dropped, and never marked published unless the send
 *     actually returned successfully
 *   - `failed` is terminal and counted by `/health/work`, because "left in place for
 *     inspection" is only true if something is inspecting
 */

const POLL_INTERVAL_MS = 3000;
const MAX_RETRIES = 5;

/**
 * Is this message due for another attempt?
 *
 * A plain function of two timestamps, so the schedule can be asserted without a clock or a
 * database. Getting it wrong is invisible: messages still retry, still get marked `failed`
 * at five attempts, and the only thing that changes is how much time the budget covers.
 *
 * It used to measure from `createdAt`, which works only while the message is younger than
 * the longest wait — about 96 seconds. **A message queued while the relay was down is far
 * older than that on its very first attempt**, so every wait was trivially satisfied and
 * all five retries burned across four consecutive polls. Verified against the running
 * stack: an aged message went from retry=1 to `failed` in twelve seconds.
 *
 * That is exactly the moment backoff exists for. A relay restart means everything is
 * recovering at once and SMTP most likely still is, so the message spends its whole budget
 * in the first fifteen seconds and is then permanently failed. For a verification email
 * that means someone who registered during a deploy can never use their account.
 */
export function isDueForRetry(
  retryCount: number,
  lastAttemptAt: Date | null,
  createdAt: Date,
  now: Date,
): boolean {
  if (retryCount <= 0) return true;
  // Falls back to `createdAt` only for rows written before `last_attempt_at` existed, so
  // they behave as they did rather than being treated as never attempted.
  const since = lastAttemptAt ?? createdAt;
  const waitMs = POLL_INTERVAL_MS * 2 ** retryCount;
  return now.getTime() - since.getTime() >= waitMs;
}
@Injectable()
export class OutboxRelay implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelay.name);
  private readonly env = loadEnv();

  private static readonly POLL_INTERVAL_MS = POLL_INTERVAL_MS;
  private static readonly BATCH_SIZE = 20;
  private static readonly MAX_RETRIES = MAX_RETRIES;

  private timer: NodeJS.Timeout | undefined;
  private running = false;
  private stopped = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  onModuleInit(): void {
    // Not started under test: a background timer that outlives a test run causes the
    // suite to hang, and every relay behaviour worth asserting is tested by calling
    // processBatch() directly.
    if (this.env.NODE_ENV === 'test') return;

    this.timer = setInterval(() => {
      void this.tick();
    }, OutboxRelay.POLL_INTERVAL_MS);
    this.logger.log(`Outbox relay polling every ${OutboxRelay.POLL_INTERVAL_MS}ms`);
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    // Overlap guard: a slow batch must not have a second pass start on top of it and
    // deliver the same message twice.
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      await this.processBatch();
    } catch (error) {
      this.logger.error({ err: error }, 'Outbox relay batch failed');
    } finally {
      this.running = false;
    }
  }

  /**
   * Exposed for tests. Returns how many messages were handled.
   *
   * `now` is injectable for the same reason it is elsewhere: a test that wants to prove a
   * message is *not* yet due must not depend on the wall clock, and one that wants to prove
   * it *is* due must not sleep for 48 seconds to find out.
   */
  async processBatch(now: Date = new Date()): Promise<number> {
    const messages = await this.prisma.outboxMessage.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: OutboxRelay.BATCH_SIZE,
    });

    let handled = 0;
    for (const message of messages) {
      if (this.stopped) break;

      // Exponential backoff from the last attempt: 6s, 12s, 24s, 48s, 96s.
      if (!isDueForRetry(message.retryCount, message.lastAttemptAt, message.createdAt, now)) {
        continue;
      }

      try {
        await this.dispatch(message.topic, message.payload);
        await this.prisma.outboxMessage.update({
          where: { id: message.id },
          data: { status: 'published', publishedAt: new Date(), errorMessage: null },
        });
        handled += 1;
      } catch (error) {
        const retryCount = message.retryCount + 1;
        const exhausted = retryCount >= OutboxRelay.MAX_RETRIES;
        const errorMessage = error instanceof Error ? error.message : String(error);

        await this.prisma.outboxMessage.update({
          where: { id: message.id },
          data: {
            retryCount,
            errorMessage,
            // Stamped on every attempt, successful or not — this is what the next wait is
            // measured from, and leaving it unset is what made the backoff a no-op.
            lastAttemptAt: now,
            ...(exhausted ? { status: 'failed' as const } : {}),
          },
        });

        this.logger[exhausted ? 'error' : 'warn'](
          { messageId: message.id, topic: message.topic, retryCount, err: error },
          exhausted
            ? 'Outbox message failed permanently — left in place for inspection'
            : 'Outbox message failed, will retry',
        );
      }
    }

    return handled;
  }

  private async dispatch(topic: string, payload: unknown): Promise<void> {
    switch (topic) {
      case OUTBOX_TOPICS.EMAIL_VERIFICATION: {
        const p = payload as EmailVerificationPayload;
        await this.mail.sendVerification(p.to, p.locale, p.token);
        return;
      }
      case OUTBOX_TOPICS.EMAIL_DUPLICATE_REGISTRATION: {
        const p = payload as DuplicateRegistrationPayload;
        await this.mail.sendDuplicateRegistrationNotice(p.to, p.locale);
        return;
      }
      case OUTBOX_TOPICS.PASSWORD_RESET: {
        const p = payload as PasswordResetPayload;
        await this.mail.sendPasswordReset(p.to, p.locale, p.token);
        return;
      }
      case OUTBOX_TOPICS.PASSWORD_CHANGED: {
        const p = payload as PasswordChangedPayload;
        await this.mail.sendPasswordChangedNotice(p.to, p.locale);
        return;
      }
      default:
        // An unknown topic is a deployment mismatch — a message written by a newer
        // version than the relay. Throwing routes it through the retry path rather than
        // marking it published, so it survives until the relay catches up.
        throw new Error(`No handler registered for outbox topic "${topic}"`);
    }
  }
}
