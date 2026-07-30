import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';

export interface QueueItem {
  reportId: string;
  reason: string;
  detail: string | null;
  reportedAt: string;
  reportCount: number;
  kind: 'post' | 'comment';
  contentId: string;
  body: string;
  status: string;
  author: { id: string; name: string };
  /** How many times this author has been actioned before. Context, not a verdict. */
  priorActions: number;
}

/**
 * The moderation queue.
 *
 * The plan makes this a launch gate rather than a follow-up: "do not launch without named
 * moderators and a rota. Flag stays off until staffed." So the capacity exists before the
 * feature does, and the flag is what the club turns on when the rota is real.
 *
 * Two things are deliberate throughout:
 *
 * - **A reason is required on every action**, and the database agrees. A takedown nobody
 *   wrote a reason for is one nobody can defend weeks later, in front of somebody who
 *   disagrees with it.
 * - **Hidden is the default, removed is separate.** Hidden content is recoverable and still
 *   visible to its author; removed is gone. Most moderation is a judgement call, and a
 *   judgement call should be reversible.
 */
@Injectable()
export class ModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /**
   * What needs looking at, worst first.
   *
   * Ordered by how many *distinct supporters* reported it, then by age. Distinct because the
   * unique index already makes one supporter one report — without that, a small group could
   * decide what a moderator sees first.
   */
  async queue(limit = 50): Promise<QueueItem[]> {
    const reports = await this.prisma.contentReport.findMany({
      where: { status: 'open' },
      orderBy: { createdAt: 'asc' },
      take: limit,
      include: {
        post: {
          include: {
            author: { select: { id: true, profile: { select: { displayName: true } } } },
          },
        },
        comment: {
          include: {
            author: { select: { id: true, profile: { select: { displayName: true } } } },
          },
        },
      },
    });

    const authorIds = [
      ...new Set(
        reports
          .map((r) => r.post?.author.id ?? r.comment?.author.id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const priors = authorIds.length
      ? await this.prisma.moderationEvent.groupBy({
          by: ['targetUserId'],
          where: {
            targetUserId: { in: authorIds },
            action: { in: ['hide', 'remove', 'suspend'] },
          },
          _count: { _all: true },
        })
      : [];
    const priorBy = new Map(priors.map((p) => [p.targetUserId, p._count._all]));

    const items: QueueItem[] = [];
    for (const report of reports) {
      const subject = report.post ?? report.comment;
      // A report whose content was deleted outright by its author. Nothing to act on, and
      // leaving it in the queue wastes the one resource this whole feature depends on.
      if (!subject) continue;

      items.push({
        reportId: report.id,
        reason: report.reason,
        detail: report.detail,
        reportedAt: report.createdAt.toISOString(),
        reportCount: subject.reportCount,
        kind: report.post ? 'post' : 'comment',
        contentId: subject.id,
        body: subject.body,
        status: subject.status,
        author: {
          id: subject.author.id,
          name: subject.author.profile?.displayName ?? 'Supporter',
        },
        priorActions: priorBy.get(subject.author.id) ?? 0,
      });
    }

    // Most-reported first. Sorted here rather than in SQL because the count lives on the
    // content, not on the report, and joining to order by it would cost more than sorting a
    // page of fifty.
    return items.sort((a, b) => b.reportCount - a.reportCount);
  }

  /**
   * Hide or remove something, and close every open report about it.
   *
   * Closing the reports is part of the same transaction on purpose: a moderator who hides a
   * post and then finds it still in the queue will hide it again, and the second action is
   * noise in the record that matters.
   */
  async act(
    moderatorId: string,
    target: { postId?: string; commentId?: string },
    action: 'hide' | 'remove' | 'restore',
    reason: string,
    note?: string,
    now = new Date(),
  ): Promise<{ ok: true }> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      throw AppError.validation('Say why. This is the record of the decision.');
    }
    // Narrowed once, here, into a value that carries which kind it is. The alternative is
    // `target.commentId!` at five call sites, and a non-null assertion repeated five times is
    // five places for the invariant to stop being true.
    const subject: { kind: 'post'; id: string } | { kind: 'comment'; id: string } =
      target.postId
        ? { kind: 'post', id: target.postId }
        : target.commentId
          ? { kind: 'comment', id: target.commentId }
          : (() => {
              throw AppError.validation('Act on a post or a comment.');
            })();
    if (target.postId && target.commentId) {
      throw AppError.validation('Act on a post or a comment.');
    }

    const status = action === 'restore' ? 'visible' : action === 'hide' ? 'hidden' : 'removed';
    // ck_posts_hidden_reason: anything not visible must carry a reason. Restoring clears it,
    // because the old reason no longer describes the state.
    const hiddenReason = action === 'restore' ? null : trimmed;

    await this.prisma.$transaction(async (tx) => {
      let authorId: string | undefined;

      if (subject.kind === 'post') {
        const updated = await tx.post.updateMany({
          where: { id: subject.id },
          data: { status, hiddenReason },
        });
        if (updated.count === 0) throw AppError.notFound('Post');
        authorId = (
          await tx.post.findUnique({ where: { id: subject.id }, select: { authorId: true } })
        )?.authorId;
      } else {
        const updated = await tx.comment.updateMany({
          where: { id: subject.id },
          data: { status, hiddenReason },
        });
        if (updated.count === 0) throw AppError.notFound('Comment');
        authorId = (
          await tx.comment.findUnique({
            where: { id: subject.id },
            select: { authorId: true },
          })
        )?.authorId;
      }

      await tx.contentReport.updateMany({
        where: {
          status: 'open',
          ...(subject.kind === 'post' ? { postId: subject.id } : { commentId: subject.id }),
        },
        data: { status: 'actioned', resolvedAt: now, resolvedBy: moderatorId },
      });

      await tx.moderationEvent.create({
        data: {
          id: uuidv7(),
          moderatorId,
          action,
          ...(subject.kind === 'post' ? { postId: subject.id } : { commentId: subject.id }),
          ...(authorId ? { targetUserId: authorId } : {}),
          reason: trimmed,
          ...(note ? { note } : {}),
        },
      });
    });

    await this.audit.record({
      action: `community.${action}`,
      entityType: subject.kind,
      entityId: subject.id,
      actorUserId: moderatorId,
      reason: trimmed,
    });

    return { ok: true };
  }

  /** Nothing wrong with it. Closes the reports without touching the content. */
  async dismiss(
    moderatorId: string,
    reportId: string,
    reason: string,
    now = new Date(),
  ): Promise<{ ok: true }> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) throw AppError.validation('Say why the report was dismissed.');

    const report = await this.prisma.contentReport.findUnique({ where: { id: reportId } });
    if (!report) throw AppError.notFound('Report');
    if (report.status !== 'open') throw AppError.conflict('That report is already resolved.');

    await this.prisma.$transaction(async (tx) => {
      await tx.contentReport.update({
        where: { id: reportId },
        data: { status: 'dismissed', resolvedAt: now, resolvedBy: moderatorId },
      });
      await tx.moderationEvent.create({
        data: {
          id: uuidv7(),
          moderatorId,
          action: 'dismiss_report',
          ...(report.postId ? { postId: report.postId } : {}),
          ...(report.commentId ? { commentId: report.commentId } : {}),
          reason: trimmed,
        },
      });
    });

    return { ok: true };
  }

  /**
   * Stop somebody posting, without touching their account.
   *
   * Deliberately not `users.status`. Suspending the account would also stop them buying a
   * ticket, which is a different and much heavier decision than stopping them commenting —
   * and one that a community moderator should not be able to make by accident.
   */
  async suspend(
    moderatorId: string,
    userId: string,
    reason: string,
    days: number | null,
    now = new Date(),
  ): Promise<{ ok: true }> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) throw AppError.validation('Say why. This is the record.');
    if (moderatorId === userId) {
      throw AppError.validation('You cannot suspend yourself.');
    }

    const until = days === null ? null : new Date(now.getTime() + days * 86_400_000);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.communitySuspension.create({
          data: {
            id: uuidv7(),
            userId,
            ...(until ? { until } : {}),
            reason: trimmed,
            createdById: moderatorId,
          },
        });
        await tx.moderationEvent.create({
          data: {
            id: uuidv7(),
            moderatorId,
            action: 'suspend',
            targetUserId: userId,
            reason: trimmed,
          },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // uq_community_suspensions_active. Two moderators acting on the same report would
        // otherwise produce two overlapping suspensions, and lifting one leaves the other —
        // which reads to the supporter as a ban nobody will admit to.
        throw AppError.conflict('That supporter is already suspended.');
      }
      throw error;
    }

    await this.audit.record({
      action: 'community.suspend',
      entityType: 'user',
      entityId: userId,
      actorUserId: moderatorId,
      reason: trimmed,
      afterState: { until: until?.toISOString() ?? 'indefinite' },
    });

    return { ok: true };
  }

  async liftSuspension(
    moderatorId: string,
    userId: string,
    reason: string,
    now = new Date(),
  ): Promise<{ ok: true }> {
    const trimmed = reason.trim();
    if (trimmed.length < 3) throw AppError.validation('Say why the suspension was lifted.');

    const lifted = await this.prisma.communitySuspension.updateMany({
      where: { userId, liftedAt: null },
      data: { liftedAt: now, liftedById: moderatorId },
    });
    if (lifted.count === 0) throw AppError.notFound('Suspension');

    await this.prisma.moderationEvent.create({
      data: {
        id: uuidv7(),
        moderatorId,
        action: 'lift_suspension',
        targetUserId: userId,
        reason: trimmed,
      },
    });

    return { ok: true };
  }

  /** Suspended supporters, so a rota can see who is currently barred and why. */
  async suspensions() {
    const rows = await this.prisma.communitySuspension.findMany({
      where: { liftedAt: null },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, profile: { select: { displayName: true } } } } },
    });

    return rows.map((s) => ({
      userId: s.userId,
      name: s.user.profile?.displayName ?? 'Supporter',
      reason: s.reason,
      until: s.until?.toISOString() ?? null,
      since: s.createdAt.toISOString(),
    }));
  }

  // --- the blocked-word list ---------------------------------------------------------

  async words() {
    return this.prisma.blockedWord.findMany({ orderBy: { word: 'asc' } });
  }

  async addWord(
    moderatorId: string,
    word: string,
    severity: 'block' | 'flag',
  ): Promise<{ ok: true }> {
    const trimmed = word.trim();
    if (trimmed.length < 2) throw AppError.validation('That is too short to be a word.');

    // The word and its audit record commit together. Audited because a blocked-word list is
    // a record of what the club will not publish, and somebody will eventually ask who added
    // an entry — and the entityId is the row's UUID, never the word: `audit_logs.entity_id`
    // is a UUID column, and passing the word here was the same P2023 the flags screen hit,
    // committing the change while reporting failure.
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.blockedWord.upsert({
        where: { word: trimmed },
        create: { id: uuidv7(), word: trimmed, severity },
        update: { severity },
      });
      await this.audit.record(
        {
          action: 'community.blocked_word.add',
          entityType: 'blocked_word',
          entityId: row.id,
          actorUserId: moderatorId,
          afterState: { word: trimmed, severity },
        },
        tx,
      );
    });

    return { ok: true };
  }

  async removeWord(moderatorId: string, word: string): Promise<{ ok: true }> {
    const row = await this.prisma.blockedWord.findUnique({ where: { word } });
    // Removing a word that is not on the list is a success, not an error — the state the
    // moderator wanted is the state that exists. Nothing to audit either: no change happened.
    if (!row) return { ok: true };

    await this.prisma.$transaction(async (tx) => {
      await tx.blockedWord.delete({ where: { id: row.id } });
      await this.audit.record(
        {
          action: 'community.blocked_word.remove',
          entityType: 'blocked_word',
          entityId: row.id,
          actorUserId: moderatorId,
          beforeState: { word: row.word, severity: row.severity },
        },
        tx,
      );
    });
    return { ok: true };
  }
}
