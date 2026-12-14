import { Injectable, Logger, Optional } from '@nestjs/common';
import type { MatchEventType, MatchStatus, Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { ApiFootballClient } from './feed/api-football.client';
import { FEED_REF_PREFIX } from './feed/feed.mapping';
import { ClubSiteDatabase } from './club-site-feed/club-site-database';
import { CLUB_SITE_REF_PREFIX } from './club-site-feed/club-site.mapping';
import { MatchChangesService } from './live/match-changes.service';

/** Event types that change the score, and by which side they count for. */
const SCORING: Record<string, 'scoring-team' | 'other-team'> = {
  goal: 'scoring-team',
  penalty_scored: 'scoring-team',
  // An own goal is credited to the opposition. Recording it against the scorer's own team
  // is the classic way a scoreline ends up one goal wrong on both sides at once.
  own_goal: 'other-team',
};

@Injectable()
export class MatchOperatorService {
  private readonly logger = new Logger(MatchOperatorService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly feed: ApiFootballClient,
    @Optional() private readonly clubSite?: ClubSiteDatabase,
    @Optional() private readonly changes?: MatchChangesService,
  ) {}

  /** Once an entry has committed: the apps watching the match hear of it at once. */
  private async announce(matchId: string): Promise<void> {
    await this.changes?.changed([matchId]);
  }

  /**
   * Take a match over from the live data feed, if the feed has it: the club website's
   * (club-site-feed/) or API-Football's.
   *
   * Called first in every write's transaction, before anything else touches the match. The
   * update takes the match row's lock, which is the same lock the feed takes before it
   * writes, so the two cannot interleave: either the feed's poll finishes first and this
   * entry lands on top of it, or the feed sees the takeover and leaves the match alone.
   *
   * One way only. Handing a match back would mean deciding which of the operator's events
   * the feed already has, and guessing wrong is a goal counted twice.
   *
   * A match the club website feeds may have a score and no timeline: the website records the
   * score, not when the goals came. Every entry here recomputes the score from the timeline,
   * so taking such a match over would quietly turn 2–1 into 0–0. That takeover is refused, and
   * the whole entry with it; the match is corrected in the website's admin, which the app
   * follows within a minute.
   */
  private async takeOverFromFeed(
    tx: Prisma.TransactionClient,
    matchId: string,
    actorUserId: string,
  ): Promise<void> {
    const taken = await tx.match.updateMany({
      where: {
        id: matchId,
        feedPausedAt: null,
        OR: [
          { externalRef: { startsWith: FEED_REF_PREFIX } },
          { externalRef: { startsWith: CLUB_SITE_REF_PREFIX } },
        ],
      },
      data: { feedPausedAt: new Date() },
    });
    if (taken.count === 0) return;

    const match = await tx.match.findUniqueOrThrow({
      where: { id: matchId },
      select: { externalRef: true, homeScore: true, awayScore: true },
    });
    if (match.externalRef?.startsWith(CLUB_SITE_REF_PREFIX)) {
      const counted = await this.countScore(tx, matchId);
      if ((match.homeScore ?? 0) !== counted.home || (match.awayScore ?? 0) !== counted.away) {
        throw AppError.conflict(
          `This match follows the club website, which has it at ${match.homeScore ?? 0}–${match.awayScore ?? 0} ` +
            'without the goals’ minutes. Recording here would recompute the score from a timeline ' +
            'that has none of them. Correct the match in the website’s admin instead.',
        );
      }
    }

    await this.audit.record(
      {
        action: 'match.feed_taken_over',
        entityType: 'match',
        entityId: matchId,
        actorUserId,
        afterState: { feedPausedAt: new Date().toISOString() },
      },
      tx,
    );
    this.logger.log({ matchId, actorUserId }, 'Match taken over from the live data feed');
  }

  /**
   * Recompute the score from the surviving goal events.
   *
   * **The score is never entered directly.** It is derived, every time, from the events
   * that exist. This makes a timeline that disagrees with its own scoreline structurally
   * impossible rather than merely discouraged — which matters, because the seed produced
   * exactly that mismatch the first time it was written by hand.
   *
   * Runs inside the caller's transaction so the events and the score can never be observed
   * out of step.
   */
  private async recomputeScore(
    tx: Prisma.TransactionClient,
    matchId: string,
  ): Promise<{ home: number; away: number }> {
    const { home, away } = await this.countScore(tx, matchId);

    await tx.match.update({
      where: { id: matchId },
      data: { homeScore: home, awayScore: away, version: { increment: 1 } },
    });

    return { home, away };
  }

  /** The score the surviving goal events add up to. */
  private async countScore(
    tx: Prisma.TransactionClient,
    matchId: string,
  ): Promise<{ home: number; away: number }> {
    const match = await tx.match.findUniqueOrThrow({
      where: { id: matchId },
      select: { homeTeamId: true, awayTeamId: true },
    });

    const events = await tx.matchEvent.findMany({
      where: {
        matchId,
        deletedAt: null,
        type: { in: Object.keys(SCORING) as MatchEventType[] },
      },
      select: { type: true, teamId: true },
    });

    let home = 0;
    let away = 0;
    for (const event of events) {
      const rule = SCORING[event.type];
      if (!rule || !event.teamId) continue;

      const creditedTo =
        rule === 'scoring-team'
          ? event.teamId
          : event.teamId === match.homeTeamId
            ? match.awayTeamId
            : match.homeTeamId;

      if (creditedTo === match.homeTeamId) home += 1;
      else away += 1;
    }

    return { home, away };
  }

  async setStatus(
    matchId: string,
    status: MatchStatus,
    actorUserId: string,
  ): Promise<{ status: string; homeScore: number | null; awayScore: number | null }> {
    const match = await this.prisma.match.findUnique({ where: { id: matchId } });
    if (!match) throw AppError.notFound('Match');

    const result = await this.prisma.$transaction(async (tx) => {
      await this.takeOverFromFeed(tx, matchId, actorUserId);
      await tx.match.update({
        where: { id: matchId },
        data: {
          status,
          // Kick-off establishes 0-0. The score check constraint requires both columns or
          // neither, and a live match with null scores would render as "vs" mid-game.
          ...(status === 'live' && match.homeScore === null
            ? { homeScore: 0, awayScore: 0 }
            : {}),
          ...(status !== 'live' ? { minute: null } : {}),
          version: { increment: 1 },
        },
      });

      const scores = await this.recomputeScore(tx, matchId);

      await this.audit.record(
        {
          action: `match.${status}`,
          entityType: 'match',
          entityId: matchId,
          actorUserId,
          beforeState: { status: match.status },
          afterState: { status, ...scores },
        },
        tx,
      );

      return { status, homeScore: scores.home, awayScore: scores.away };
    });
    await this.announce(matchId);
    return result;
  }

  async setMinute(matchId: string, minute: number | null, actorUserId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.takeOverFromFeed(tx, matchId, actorUserId);
      await tx.match.update({
        where: { id: matchId },
        data: { minute, version: { increment: 1 } },
      });
    });
    await this.announce(matchId);
    this.logger.debug({ matchId, minute, actorUserId }, 'Match minute updated');
  }

  async addEvent(
    matchId: string,
    input: {
      type: MatchEventType;
      minute: number;
      stoppageMinute?: number;
      teamId?: string;
      playerId?: string;
      relatedPlayerId?: string;
      note?: string;
    },
    actorUserId: string,
  ): Promise<{ eventId: string; homeScore: number; awayScore: number }> {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      select: { id: true, homeTeamId: true, awayTeamId: true },
    });
    if (!match) throw AppError.notFound('Match');

    if (
      input.teamId &&
      input.teamId !== match.homeTeamId &&
      input.teamId !== match.awayTeamId
    ) {
      throw AppError.validation('That team is not playing in this match');
    }
    if (SCORING[input.type] && !input.teamId) {
      // Without a team a goal cannot be credited, and recomputing would silently drop it.
      throw AppError.validation('A scoring event must say which team scored');
    }

    const eventId = uuidv7();

    const result = await this.prisma.$transaction(async (tx) => {
      await this.takeOverFromFeed(tx, matchId, actorUserId);
      await tx.matchEvent.create({
        data: {
          id: eventId,
          matchId,
          type: input.type,
          minute: input.minute,
          stoppageMinute: input.stoppageMinute ?? null,
          teamId: input.teamId ?? null,
          playerId: input.playerId ?? null,
          relatedPlayerId: input.relatedPlayerId ?? null,
          note: input.note ?? null,
          createdByUserId: actorUserId,
        },
      });

      const scores = await this.recomputeScore(tx, matchId);

      await this.audit.record(
        {
          action: 'match.event_added',
          entityType: 'match_event',
          entityId: eventId,
          actorUserId,
          afterState: {
            matchId,
            type: input.type,
            minute: input.minute,
            // Recorded too: 45 and 45+2 are different moments, and an audit entry that
            // cannot tell them apart cannot settle a dispute about either.
            ...(input.stoppageMinute ? { stoppageMinute: input.stoppageMinute } : {}),
            ...scores,
          },
        },
        tx,
      );

      return { eventId, homeScore: scores.home, awayScore: scores.away };
    });
    await this.announce(matchId);
    return result;
  }

  /**
   * Retract an event.
   *
   * Soft delete with a required reason, never a hard delete. Match-day corrections happen
   * under pressure and are frequently themselves mistaken; keeping the retracted row means
   * the sequence of what was announced and then withdrawn stays reconstructable, which is
   * the only way to answer "did we award that goal or not" afterwards.
   */
  async retractEvent(
    matchId: string,
    eventId: string,
    reason: string,
    actorUserId: string,
  ): Promise<{ homeScore: number; awayScore: number }> {
    const event = await this.prisma.matchEvent.findFirst({
      where: { id: eventId, matchId },
    });
    if (!event) throw AppError.notFound('Event');
    if (event.deletedAt) throw AppError.conflict('That event has already been retracted');
    if (!reason.trim()) throw AppError.validation('A reason is required to retract an event');

    const result = await this.prisma.$transaction(async (tx) => {
      await this.takeOverFromFeed(tx, matchId, actorUserId);
      await tx.matchEvent.update({
        where: { id: eventId },
        data: { deletedAt: new Date(), deletedReason: reason.trim() },
      });

      const scores = await this.recomputeScore(tx, matchId);

      await this.audit.record(
        {
          action: 'match.event_retracted',
          entityType: 'match_event',
          entityId: eventId,
          actorUserId,
          beforeState: { type: event.type, minute: event.minute },
          afterState: { ...scores },
          reason: reason.trim(),
        },
        tx,
      );

      return { homeScore: scores.home, awayScore: scores.away };
    });
    await this.announce(matchId);
    return result;
  }

  /** Operator view: includes retracted events, which the public timeline hides. */
  async operatorTimeline(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: {
        homeTeam: { include: { translations: true } },
        awayTeam: { include: { translations: true } },
        events: {
          orderBy: [
            { minute: 'asc' },
            // Stoppage time sorts within its minute: 45' happens before 45+2'.
            // Without this the two are separated only by createdAt, so an operator
            // catching up — entering the 45+2 substitution and then the 45' card —
            // produced a public timeline in the wrong order. `nulls: 'first'` because
            // a null stoppage *is* the start of the minute, and Postgres sorts NULLs
            // last by default, which would put 45' after 45+2'.
            { stoppageMinute: { sort: 'asc', nulls: 'first' } },
            { createdAt: 'asc' },
          ],
        },
      },
    });
    if (!match) throw AppError.notFound('Match');

    const name = (t: { translations: { locale: string; shortName: string }[] }): string =>
      t.translations.find((x) => x.locale === 'en')?.shortName ??
      t.translations[0]?.shortName ??
      '—';

    // Which feed has the match, and whether that feed is running. The club website's replaces
    // API-Football's when both are configured (FootballFeedScheduler stays off then).
    const siteRunning = this.clubSite?.enabled ?? false;
    const fedByFeed =
      (match.externalRef?.startsWith(CLUB_SITE_REF_PREFIX) === true && siteRunning) ||
      (match.externalRef?.startsWith(FEED_REF_PREFIX) === true &&
        this.feed.enabled &&
        !siteRunning);

    return {
      id: match.id,
      status: match.status,
      // Whether the console is about to take the match over from the feed. 'active' only
      // when the feed is actually running: a match it knows about while it is off is a
      // manual match like any other.
      liveFeed: match.feedPausedAt
        ? ('paused' as const)
        : fedByFeed
          ? ('active' as const)
          : null,
      minute: match.minute,
      homeScore: match.homeScore,
      awayScore: match.awayScore,
      homeTeam: { id: match.homeTeamId, name: name(match.homeTeam) },
      awayTeam: { id: match.awayTeamId, name: name(match.awayTeam) },
      events: match.events.map((e) => ({
        id: e.id,
        type: e.type,
        minute: e.minute,
        stoppageMinute: e.stoppageMinute,
        teamId: e.teamId,
        retracted: e.deletedAt !== null,
        retractedReason: e.deletedReason,
      })),
    };
  }
}
