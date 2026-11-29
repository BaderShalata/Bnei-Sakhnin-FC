import { Injectable } from '@nestjs/common';
import { uuidv7 } from '@/shared/database/uuid';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { FeatureFlagService, FLAGS } from '@/shared/flags/feature-flag.service';
import { AuditService } from '@/shared/audit/audit.service';
import { ModerationService } from './moderation.service';

/** The three decisions a supporter can contest. Everything else is not about them. */
const APPEALABLE = ['hide', 'remove', 'suspend'] as const;

export interface AppealableDecision {
  moderationEventId: string;
  action: string;
  reason: string;
  decidedAt: string;
  appeal: {
    id: string;
    status: 'open' | 'upheld' | 'overturned';
    body: string;
    decisionNote: string | null;
    createdAt: string;
  } | null;
}

/**
 * The appeal workflow — the Phase 6 deliverable that closes the moderation loop.
 *
 * The shape of the thing: a supporter appeals a decision that targeted them, once; a
 * moderator answers with a note the supporter reads; an overturned decision is actually
 * reversed through the same moderation paths that made it, so the reversal writes the
 * same records the original did. An appeal system that marks "overturned" without
 * restoring anything is a complaint box with extra steps.
 */
@Injectable()
export class AppealsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagService,
    private readonly audit: AuditService,
    private readonly moderation: ModerationService,
  ) {}

  private async requireCommunity(): Promise<void> {
    // The same gate as the feed: appeals are part of the community feature, and a
    // switched-off community answers 404 rather than advertising what is not launched.
    if (!(await this.flags.isEnabled(FLAGS.COMMUNITY))) {
      throw AppError.notFound('Community');
    }
  }

  /**
   * The decisions this supporter could appeal, with any appeal they already filed.
   *
   * This exists so a client has one honest list to render: what was decided about you,
   * what you said about it, and what the answer was. Without it the supporter's only
   * signal is content that silently disappeared.
   */
  async mine(userId: string): Promise<AppealableDecision[]> {
    await this.requireCommunity();

    const events = await this.prisma.moderationEvent.findMany({
      where: { targetUserId: userId, action: { in: [...APPEALABLE] } },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { appeals: { where: { appellantId: userId } } },
    });

    return events.map((event) => {
      const appeal = event.appeals[0] ?? null;
      return {
        moderationEventId: event.id,
        action: event.action,
        reason: event.reason,
        decidedAt: event.createdAt.toISOString(),
        appeal: appeal
          ? {
              id: appeal.id,
              status: appeal.status,
              body: appeal.body,
              decisionNote: appeal.decisionNote,
              createdAt: appeal.createdAt.toISOString(),
            }
          : null,
      };
    });
  }

  async file(
    appellantId: string,
    moderationEventId: string,
    body: string,
  ): Promise<{ id: string }> {
    await this.requireCommunity();

    const trimmed = body.trim();
    if (trimmed.length < 10) {
      throw AppError.validation(
        'Say why the decision was wrong — a reviewable appeal needs your side of it.',
      );
    }

    const event = await this.prisma.moderationEvent.findUnique({
      where: { id: moderationEventId },
    });
    // One error for "does not exist" and "is not about you": confirming which of the two
    // it was would let anybody probe the moderation log by id.
    if (!event || event.targetUserId !== appellantId) {
      throw AppError.notFound('Moderation decision');
    }
    if (!(APPEALABLE as readonly string[]).includes(event.action)) {
      throw AppError.validation('That decision is not one that can be appealed.');
    }

    try {
      const created = await this.prisma.moderationAppeal.create({
        data: { id: uuidv7(), appellantId, moderationEventId, body: trimmed },
      });
      return { id: created.id };
    } catch (error) {
      // The unique constraint is the policy: one appeal per decision, ever.
      if ((error as { code?: string }).code === 'P2002') {
        throw AppError.conflict('You have already appealed this decision.');
      }
      throw error;
    }
  }

  /** Open first, oldest first — the queue is a promise that filing gets read in order. */
  async adminList(status: 'open' | 'upheld' | 'overturned' = 'open') {
    const rows = await this.prisma.moderationAppeal.findMany({
      where: { status },
      orderBy: { createdAt: 'asc' },
      take: 100,
      include: {
        appellant: { select: { email: true } },
        moderationEvent: true,
      },
    });

    return rows.map((row) => ({
      id: row.id,
      status: row.status,
      body: row.body,
      createdAt: row.createdAt.toISOString(),
      appellant: row.appellant.email,
      decision: {
        action: row.moderationEvent.action,
        reason: row.moderationEvent.reason,
        postId: row.moderationEvent.postId,
        commentId: row.moderationEvent.commentId,
        decidedAt: row.moderationEvent.createdAt.toISOString(),
      },
      decisionNote: row.decisionNote,
    }));
  }

  async decide(
    moderatorId: string,
    appealId: string,
    outcome: 'upheld' | 'overturned',
    note: string,
  ): Promise<{ ok: true }> {
    const trimmed = note.trim();
    if (trimmed.length < 3) {
      throw AppError.validation('Write the note — it is the reply the supporter reads.');
    }

    const appeal = await this.prisma.moderationAppeal.findUnique({
      where: { id: appealId },
      include: { moderationEvent: true },
    });
    if (!appeal) throw AppError.notFound('Appeal');
    if (appeal.status !== 'open') {
      throw AppError.conflict('This appeal has already been decided.');
    }

    // Reverse first, then mark. If the reversal fails the appeal stays open and can be
    // decided again once the problem is fixed; the opposite order marks "overturned"
    // over content that is still down, which is the one state this table must not hold.
    if (outcome === 'overturned') {
      const event = appeal.moderationEvent;
      if (event.action === 'suspend') {
        // The suspension may have expired or been lifted since — nothing left to lift is
        // not a failed appeal, it is a reversal whose work was already done.
        await this.moderation
          .liftSuspension(moderatorId, event.targetUserId ?? '', `Appeal upheld: ${trimmed}`)
          .catch((error) => {
            if ((error as { code?: string }).code !== 'NOT_FOUND') throw error;
          });
      } else if (event.postId || event.commentId) {
        await this.moderation.act(
          moderatorId,
          event.postId ? { postId: event.postId } : { commentId: event.commentId ?? '' },
          'restore',
          `Appeal upheld: ${trimmed}`,
        );
      }
    }

    await this.prisma.moderationAppeal.update({
      where: { id: appealId },
      data: {
        status: outcome,
        decisionNote: trimmed,
        decidedById: moderatorId,
        decidedAt: new Date(),
      },
    });

    await this.audit.record({
      action: 'community.appeal_decided',
      entityType: 'moderation_appeal',
      entityId: appealId,
      actorUserId: moderatorId,
      reason: `${outcome}: ${trimmed}`,
    });

    return { ok: true };
  }
}
