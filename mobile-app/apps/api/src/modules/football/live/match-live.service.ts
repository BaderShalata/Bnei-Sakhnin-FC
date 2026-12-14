import { Injectable, type MessageEvent } from '@nestjs/common';
import type { MatchStatus } from '@prisma/client';
import { interval, map, merge, type Observable, of, takeUntil, timer } from 'rxjs';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { MatchChangesService } from './match-changes.service';

const MINUTE = 60 * 1000;

/** How often a live connection says it is still there. */
export const LIVE_HEARTBEAT_MS = 25_000;
/** How long one live connection lasts before the app is asked to open a new one. */
export const LIVE_MAX_MS = 120 * MINUTE;

/** Nothing more will happen in a match in one of these states. */
const OVER: ReadonlySet<MatchStatus> = new Set(['finished', 'postponed', 'cancelled']);

/**
 * The live connection an app keeps open while a match is on its screen
 * (GET /football/matches/:id/live): it says when the match changed, and the app fetches the
 * page again. The events carry no match data, so the page stays the one source of it.
 *
 * Instead of every phone asking for the page every 30 seconds, nobody asks until something
 * happened, and then everyone asks at once — which MatchPageCache answers with one build.
 */
@Injectable()
export class MatchLiveService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly changes: MatchChangesService,
  ) {}

  /** The events for one match. Throws Not Found before anything is sent, for a match that is not there. */
  async events(matchId: string): Promise<Observable<MessageEvent>> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      select: { status: true },
    });
    if (!match) throw AppError.notFound('Match');
    if (OVER.has(match.status)) return of(endEvent(matchId));
    return liveEvents(matchId, this.changes.watch(matchId), this.changes.shuttingDown);
  }
}

/**
 * `changed` each time the match changes; `ping` every HEARTBEAT_MS, so that proxies keep the
 * connection open and the app notices one that died; closed after MAX_MS or when the instance
 * shuts down, and the app connects again if it still wants to.
 */
export function liveEvents(
  matchId: string,
  changes: Observable<unknown>,
  shuttingDown: Observable<unknown>,
  options: { heartbeatMs?: number; maxMs?: number } = {},
): Observable<MessageEvent> {
  const heartbeatMs = options.heartbeatMs ?? LIVE_HEARTBEAT_MS;
  const maxMs = options.maxMs ?? LIVE_MAX_MS;
  return merge(
    changes.pipe(map((): MessageEvent => ({ type: 'changed', data: { matchId } }))),
    interval(heartbeatMs).pipe(map((): MessageEvent => ({ type: 'ping', data: '' }))),
  ).pipe(takeUntil(merge(timer(maxMs), shuttingDown)));
}

function endEvent(matchId: string): MessageEvent {
  return { type: 'end', data: { matchId } };
}
