import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { MailService } from '@/shared/mail/mail.service';
import { loadEnv } from '@/config/env';
import {
  OUTBOX_TOPICS,
  type DuplicateRegistrationPayload,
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
 */
@Injectable()
export class OutboxRelay implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelay.name);
  private readonly env = loadEnv();

  private static readonly POLL_INTERVAL_MS = 3000;
  private static readonly BATCH_SIZE = 20;
  private static readonly MAX_RETRIES = 5;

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

  /** Exposed for tests. Returns how many messages were handled. */
  async processBatch(): Promise<number> {
    const messages = await this.prisma.outboxMessage.findMany({
      where: { status: 'pending' },
      orderBy: { createdAt: 'asc' },
      take: OutboxRelay.BATCH_SIZE,
    });

    let handled = 0;
    for (const message of messages) {
      if (this.stopped) break;

      // Exponential backoff: 3s, 6s, 12s, 24s, 48s after each successive failure.
      if (message.retryCount > 0) {
        const waitMs = OutboxRelay.POLL_INTERVAL_MS * 2 ** message.retryCount;
        if (Date.now() - message.createdAt.getTime() < waitMs) continue;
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
      default:
        // An unknown topic is a deployment mismatch — a message written by a newer
        // version than the relay. Throwing routes it through the retry path rather than
        // marking it published, so it survives until the relay catches up.
        throw new Error(`No handler registered for outbox topic "${topic}"`);
    }
  }
}
