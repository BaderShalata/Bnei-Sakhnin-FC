import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MessageEvent } from '@nestjs/common';
import { firstValueFrom, NEVER, Subject, toArray } from 'rxjs';

import type { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { MatchChangesService, parseIds } from './match-changes.service';
import { liveEvents, MatchLiveService } from './match-live.service';
import { MatchPageCache } from './match-page-cache';

/** Collects what a live connection sends. */
function record(source: ReturnType<typeof liveEvents>) {
  const events: MessageEvent[] = [];
  let closed = false;
  const subscription = source.subscribe({
    next: (e) => events.push(e),
    complete: () => (closed = true),
  });
  return { events, closed: () => closed, subscription };
}

describe('liveEvents', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('says "changed" each time the match changes, naming the match and nothing more', () => {
    const changes = new Subject<void>();
    const live = record(liveEvents('m1', changes, NEVER));

    changes.next();
    changes.next();

    expect(live.events).toEqual([
      { type: 'changed', data: { matchId: 'm1' } },
      { type: 'changed', data: { matchId: 'm1' } },
    ]);
    live.subscription.unsubscribe();
  });

  it('pings at every heartbeat, so a dead connection is noticed', () => {
    vi.useFakeTimers();
    const live = record(liveEvents('m1', NEVER, NEVER, { heartbeatMs: 25_000 }));

    vi.advanceTimersByTime(24_999);
    expect(live.events).toEqual([]);
    vi.advanceTimersByTime(25_001);
    expect(live.events).toEqual([
      { type: 'ping', data: '' },
      { type: 'ping', data: '' },
    ]);
    live.subscription.unsubscribe();
  });

  it('closes after the longest a connection lasts', () => {
    vi.useFakeTimers();
    const live = record(
      liveEvents('m1', NEVER, NEVER, { heartbeatMs: 60_000, maxMs: 120_000 }),
    );

    vi.advanceTimersByTime(119_999);
    expect(live.closed()).toBe(false);
    vi.advanceTimersByTime(1);
    expect(live.closed()).toBe(true);
  });

  it('closes when the instance shuts down', () => {
    const shuttingDown = new Subject<void>();
    const live = record(liveEvents('m1', NEVER, shuttingDown));

    shuttingDown.next();

    expect(live.closed()).toBe(true);
  });
});

describe('MatchChangesService, on one instance', () => {
  it('tells the watchers of the match that changed, and no other', async () => {
    const changes = new MatchChangesService(new MatchPageCache());
    const heard: string[] = [];
    const a = changes.watch('m1').subscribe(() => heard.push('m1'));
    const b = changes.watch('m2').subscribe(() => heard.push('m2'));

    await changes.changed(['m1']);
    await changes.changed(['m1', 'm1']);

    // Twice, not three times: one write that touched a match twice is one change.
    expect(heard).toEqual(['m1', 'm1']);
    a.unsubscribe();
    b.unsubscribe();
  });

  it('drops the cached page before telling anyone, so whoever asks next gets the new one', async () => {
    const pages = new MatchPageCache();
    const invalidate = vi.spyOn(pages, 'invalidate');
    const changes = new MatchChangesService(pages);
    let droppedFirst = false;
    const watching = changes.watch('m1').subscribe(() => {
      droppedFirst = invalidate.mock.calls.some(([id]) => id === 'm1');
    });

    await changes.changed(['m1']);

    expect(droppedFirst).toBe(true);
    watching.unsubscribe();
  });

  it('ends every live connection when the instance shuts down', async () => {
    const changes = new MatchChangesService(new MatchPageCache());
    const live = record(liveEvents('m1', changes.watch('m1'), changes.shuttingDown));

    await changes.onModuleDestroy();

    expect(live.closed()).toBe(true);
  });
});

describe('parseIds', () => {
  it('reads the match ids in a message', () => {
    expect(parseIds('["m1","m2"]')).toEqual(['m1', 'm2']);
  });

  it('ignores anything else', () => {
    expect(parseIds('not json')).toEqual([]);
    expect(parseIds('{"id":"m1"}')).toEqual([]);
    expect(parseIds(`[1, null, "m1", "${'x'.repeat(65)}"]`)).toEqual(['m1']);
  });
});

describe('MatchLiveService', () => {
  const service = (status: string | null) =>
    new MatchLiveService(
      {
        match: { findUnique: vi.fn().mockResolvedValue(status ? { status } : null) },
      } as unknown as PrismaService,
      new MatchChangesService(new MatchPageCache()),
    );

  it('refuses a match that is not there, before anything is sent', async () => {
    const refused = await service(null)
      .events('m1')
      .catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(AppError);
    expect((refused as AppError).status).toBe(404);
  });

  it('says "end" and closes at once for a match that is over', async () => {
    const events = await firstValueFrom(
      (await service('finished').events('m1')).pipe(toArray()),
    );
    expect(events).toEqual([{ type: 'end', data: { matchId: 'm1' } }]);
  });

  it('stays open for a match still on', async () => {
    const live = record(await service('live').events('m1'));
    expect(live.closed()).toBe(false);
    live.subscription.unsubscribe();
  });
});
