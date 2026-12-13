import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { loadEnv } from '@/config/env';

/**
 * Promotes scheduled articles once their publish time arrives.
 *
 * A polling relay, the same shape as the outbox relay, and for the same reason: one small
 * indexed query on a schedule has no failure mode beyond running late, whereas a job queue
 * introduces a second source of truth about what is due.
 *
 * **Running late is safe here, and that is by design.** The public query gates on
 * `published_at <= now()` independently of status, so an article is invisible until its
 * moment whether or not this has run. If the promoter stops, articles are delayed rather
 * than leaked — and a delayed article is a support ticket, while an early one can be a
 * transfer announcement nobody had approved yet.
 */
@Injectable()
export class ScheduledPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ScheduledPublisher.name);
  private readonly env = loadEnv();

  // Editorial scheduling is to the minute at best; polling faster would be noise.
  private static readonly POLL_INTERVAL_MS = 30_000;

  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    // Not started under test: a background timer outliving a test run hangs the suite, and
    // promoteDue() is called directly by the tests that matter.
    if (this.env.NODE_ENV === 'test') return;

    this.timer = setInterval(() => void this.tick(), ScheduledPublisher.POLL_INTERVAL_MS);
    this.logger.log(
      `Scheduled publisher polling every ${ScheduledPublisher.POLL_INTERVAL_MS / 1000}s`,
    );
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    // Overlap guard: a slow pass must not have a second one start on top of it.
    if (this.running) return;
    this.running = true;
    try {
      const promoted = await this.promoteDue();
      if (promoted > 0) this.logger.log(`Published ${promoted} scheduled article(s)`);
    } catch (error) {
      this.logger.error({ err: error }, 'Scheduled publish pass failed');
    } finally {
      this.running = false;
    }
  }

  /** Exposed for tests. Returns how many articles were promoted. */
  async promoteDue(now: Date = new Date()): Promise<number> {
    const due = await this.prisma.article.findMany({
      where: { status: 'scheduled', deletedAt: null, publishedAt: { lte: now } },
      select: { id: true, slug: true, publishedAt: true },
    });
    if (due.length === 0) return 0;

    let promoted = 0;
    for (const article of due) {
      // One transaction per article rather than one for the batch: a single bad row must
      // not hold back everything else scheduled for the same minute.
      try {
        await this.prisma.$transaction(async (tx) => {
          const updated = await tx.article.updateMany({
            // Re-checking status inside the transaction makes this safe to run in more
            // than one process: whichever gets there first promotes, the rest match zero
            // rows and do nothing.
            // Not deleted in the moment since it was found: a deleted article stays down.
            where: { id: article.id, status: 'scheduled', deletedAt: null },
            data: { status: 'published', version: { increment: 1 } },
          });
          if (updated.count === 0) return;

          await this.audit.record(
            {
              action: 'article.published',
              entityType: 'article',
              entityId: article.id,
              // No actor: this was the schedule firing, not a person. Recording the editor
              // who scheduled it would misattribute the action to someone who was
              // probably asleep.
              reason: `scheduled for ${article.publishedAt?.toISOString() ?? 'unknown'}`,
              beforeState: { status: 'scheduled' },
              afterState: { status: 'published' },
            },
            tx,
          );
          promoted += 1;
        });
      } catch (error) {
        this.logger.error(
          { err: error, articleId: article.id, slug: article.slug },
          'Could not publish scheduled article',
        );
      }
    }

    return promoted;
  }
}
