import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { StorageService } from './storage.service';
import { loadEnv } from '@/config/env';

/**
 * Removes uploads that were started and never confirmed.
 *
 * An upload is two steps the client performs and one the API verifies: request a ticket,
 * PUT the bytes to storage, then ask the API to confirm them. A client that closes the tab
 * between the second and third leaves a `pending` row forever, and — if the PUT did land —
 * an object in the bucket that nothing references.
 *
 * That is not only untidy. **Bytes that were never confirmed were never verified**: the
 * magic-number check that decides whether an upload is actually an image happens at
 * confirmation. So an abandoned upload is an unvetted file of unknown type sitting in the
 * club's bucket indefinitely, which is the single worst thing to accumulate. The rejection
 * path already deletes on exactly this reasoning (media.service.ts); this closes the case
 * where nobody ever asked.
 *
 * A pending asset can never become ready once its presigned URL has expired — five
 * minutes — so anything older than the grace period below is finished, not slow.
 */
@Injectable()
export class MediaSweeper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MediaSweeper.name);
  private readonly env = loadEnv();

  /** Well beyond the 300s upload URL expiry, so a slow client is never punished. */
  private static readonly GRACE_MS = 15 * 60 * 1000;
  private static readonly POLL_INTERVAL_MS = 5 * 60 * 1000;

  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  onModuleInit(): void {
    // Not started under test: a background timer outliving a test run hangs the suite, and
    // sweep() is called directly by the tests that matter.
    if (this.env.NODE_ENV === 'test') return;

    this.timer = setInterval(() => void this.tick(), MediaSweeper.POLL_INTERVAL_MS);
    this.logger.log(
      `Media sweeper polling every ${MediaSweeper.POLL_INTERVAL_MS / 60_000}m`,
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
      const removed = await this.sweep();
      if (removed > 0) this.logger.log(`Removed ${removed} abandoned upload(s)`);
    } catch (error) {
      this.logger.error({ err: error }, 'Media sweep failed');
    } finally {
      this.running = false;
    }
  }

  /** Exposed for tests. Returns how many abandoned uploads were removed. */
  async sweep(now: Date = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - MediaSweeper.GRACE_MS);

    const abandoned = await this.prisma.mediaAsset.findMany({
      where: { status: 'pending', createdAt: { lte: cutoff } },
      select: { id: true, storageKey: true },
    });
    if (abandoned.length === 0) return 0;

    let removed = 0;
    for (const asset of abandoned) {
      // Storage first, then the row. The other order would delete the only record that
      // the object exists, leaving it in the bucket with nothing pointing at it — an
      // orphan nobody can find to clean up later.
      const gone = await this.storage.delete(asset.storageKey);
      if (!gone) {
        this.logger.warn(
          { assetId: asset.id },
          'Left the row in place because the object could not be deleted',
        );
        continue;
      }

      await this.prisma.mediaAsset.delete({ where: { id: asset.id } });
      removed += 1;
    }

    return removed;
  }
}
