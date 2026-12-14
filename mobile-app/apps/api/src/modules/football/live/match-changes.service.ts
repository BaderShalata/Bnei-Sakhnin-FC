import { EventEmitter } from 'node:events';
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { fromEvent, map, Subject, type Observable } from 'rxjs';

import { loadEnv } from '@/config/env';
import { MatchPageCache } from './match-page-cache';

/**
 * Tells everyone watching a match that it changed: the apps on its live connection
 * (MatchLiveService) and every API instance's cache of its page (MatchPageCache).
 *
 * Every writer of a match calls `changed` once its write has committed: the club website feed,
 * the API-Football feed and the match console. The news goes through Redis, so an app connected
 * to one API instance hears of a goal entered on another; with Redis unreachable it still reaches
 * this instance's own watchers, and the apps' slower polling covers the rest.
 */
@Injectable()
export class MatchChangesService implements OnModuleInit, OnModuleDestroy {
  static readonly CHANNEL = 'football:match-changed';

  private readonly logger = new Logger('MatchChanges');
  private readonly watchers = new EventEmitter();
  private readonly closing = new Subject<void>();
  private publisher: Redis | undefined;
  private subscriber: Redis | undefined;

  constructor(private readonly pages: MatchPageCache) {
    // One listener per open live connection; thousands on a match day are expected.
    this.watchers.setMaxListeners(0);
  }

  onModuleInit(): void {
    const env = loadEnv();
    // Under test, this instance only: the suite must not require Redis.
    if (env.NODE_ENV === 'test') return;
    this.publisher = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
    // A subscriber reconnects and subscribes again by itself (ioredis's autoResubscribe).
    this.subscriber = new Redis(env.REDIS_URL, { lazyConnect: true });
    this.subscriber.on('message', (channel: string, message: string) => {
      if (channel === MatchChangesService.CHANNEL) this.deliver(parseIds(message));
    });
    this.subscriber.subscribe(MatchChangesService.CHANNEL).catch((error: unknown) => {
      this.logger.warn({ err: error }, 'Not subscribed to match changes; this instance only');
    });
  }

  async onModuleDestroy(): Promise<void> {
    // Ends every live connection, so that shutting down does not wait for apps to hang up.
    this.closing.next();
    this.closing.complete();
    for (const redis of [this.publisher, this.subscriber]) {
      if (redis) await redis.quit().catch(() => redis.disconnect());
    }
  }

  /** Call once a write to these matches has committed. Never throws. */
  async changed(matchIds: Iterable<string>): Promise<void> {
    const ids = [...new Set(matchIds)];
    if (ids.length === 0) return;
    if (this.publisher && this.subscriber?.status === 'ready') {
      try {
        // Reaches this instance too, through its own subscription.
        await this.publisher.publish(MatchChangesService.CHANNEL, JSON.stringify(ids));
        return;
      } catch (error) {
        this.logger.warn(
          { err: error },
          'Could not publish a match change; this instance only',
        );
      }
    }
    this.deliver(ids);
  }

  /** Emits each time the match changes, whichever instance wrote it. */
  watch(matchId: string): Observable<void> {
    return fromEvent(this.watchers, matchId).pipe(map(() => undefined));
  }

  /** Emits once, when this instance shuts down. */
  get shuttingDown(): Observable<void> {
    return this.closing.asObservable();
  }

  private deliver(ids: readonly string[]): void {
    for (const id of ids) {
      // The page first: whoever is told next asks for it at once.
      this.pages.invalidate(id);
      this.watchers.emit(id);
    }
  }
}

/** The ids in a message on the channel; anything else in it is ignored. */
export function parseIds(message: string): string[] {
  try {
    const value: unknown = JSON.parse(message);
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === 'string' && id.length <= 64)
      : [];
  } catch {
    return [];
  }
}
