import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { FeatureFlagService, FLAGS } from '@/shared/flags/feature-flag.service';
import { MediaService } from '../media/media.service';
import {
  bodyFingerprint,
  checkRate,
  screen,
  waitMessage,
  type BlockedWordEntry,
} from './content-rules';

export interface PostView {
  id: string;
  body: string;
  author: { id: string; name: string; isOfficial: boolean };
  createdAt: string;
  editedAt: string | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  pinned: boolean;
  isOfficial: boolean;
  /** The photo with the post, when there is one that can still be shown. */
  image: { url: string; altText: string | null } | null;
  /** True when the caller wrote it, so the app can offer delete without a second call. */
  mine: boolean;
}

export interface CommentView {
  id: string;
  body: string;
  author: { id: string; name: string };
  parentId: string | null;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  mine: boolean;
}

/**
 * The supporter community.
 *
 * Everything here is behind `community.enabled`, off by default, and the plan says why: "do
 * not launch without named moderators and a rota." The moderation capacity was built before
 * this was, which is the opposite of the usual order and the whole point.
 *
 * Three things happen before a post is stored, in this order, and the order matters:
 *
 * 1. **May this person post at all** — suspended, unverified, or posting too fast.
 * 2. **Is this the same thing they just said** — the duplicate check.
 * 3. **Does it trip the blocked-word list** — refuse, or publish and report.
 *
 * Putting the word list first would mean somebody suspended for abuse still learns which
 * words the filter catches, one attempt at a time.
 */
@Injectable()
export class CommunityService {
  private readonly logger = new Logger(CommunityService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagService,
    private readonly media: MediaService,
  ) {}

  /** Refuses everything when the community is switched off. */
  async requireEnabled(): Promise<void> {
    if (!(await this.flags.isEnabled(FLAGS.COMMUNITY))) {
      throw AppError.notFound('Community');
    }
  }

  private async requirePostingEnabled(): Promise<void> {
    await this.requireEnabled();
    if (!(await this.flags.isEnabled(FLAGS.COMMUNITY_POSTING))) {
      // A separate flag from reading, so the club can open a read-only feed first — which is
      // what a launch with one moderator on a rota actually looks like.
      throw AppError.forbidden('Posting is not open at the moment.');
    }
  }

  /**
   * The feed.
   *
   * Blocked supporters are filtered in **both** directions: the blocker stops seeing the
   * blocked, and the blocked stops seeing the blocker. A block that only works one way is one
   * somebody can watch you through.
   */
  async feed(
    viewerId: string | null,
    options: { matchId?: string; cursor?: string; limit?: number } = {},
  ): Promise<{ posts: PostView[]; nextCursor: string | null }> {
    await this.requireEnabled();

    const limit = Math.min(options.limit ?? 20, 50);
    const hidden = viewerId ? await this.blockedEitherWay(viewerId) : [];

    const posts = await this.prisma.post.findMany({
      where: {
        status: 'visible',
        ...(options.matchId ? { matchId: options.matchId } : { matchId: null }),
        ...(hidden.length ? { authorId: { notIn: hidden } } : {}),
      },
      // Pinned first, then newest. `pinnedAt` descending puts the most recently pinned at the
      // top of the pinned block, which is what a club expects when it pins a second one.
      orderBy: [{ pinnedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }],
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      include: {
        author: { select: { id: true, profile: { select: { displayName: true } } } },
        likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
      },
    });

    const page = posts.slice(0, limit);
    // Together rather than one await per post: each picture is signed separately.
    const images = await Promise.all(page.map((p) => this.image(p.imageAssetId)));
    return {
      posts: page.map((p, index) => this.toPostView(p, viewerId, images[index] ?? null)),
      nextCursor: posts.length > limit ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  /** A post and its comments. */
  async post(id: string, viewerId: string | null) {
    await this.requireEnabled();

    const hidden = viewerId ? await this.blockedEitherWay(viewerId) : [];

    const post = await this.prisma.post.findFirst({
      where: {
        id,
        // The author still sees their own hidden post, and is told it is hidden. Making it
        // vanish teaches nobody anything and produces a support ticket instead of a lesson.
        OR: [{ status: 'visible' }, ...(viewerId ? [{ authorId: viewerId }] : [])],
      },
      include: {
        author: { select: { id: true, profile: { select: { displayName: true } } } },
        likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
      },
    });
    if (!post || post.status === 'removed') throw AppError.notFound('Post');

    const comments = await this.prisma.comment.findMany({
      where: {
        postId: id,
        status: 'visible',
        ...(hidden.length ? { authorId: { notIn: hidden } } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: {
        author: { select: { id: true, profile: { select: { displayName: true } } } },
        likes: viewerId ? { where: { userId: viewerId }, select: { userId: true } } : false,
      },
    });

    return {
      post: this.toPostView(post, viewerId, await this.image(post.imageAssetId)),
      hidden: post.status === 'hidden',
      hiddenReason: post.status === 'hidden' ? post.hiddenReason : null,
      comments: comments.map((c) => ({
        id: c.id,
        body: c.body,
        author: {
          id: c.author.id,
          name: c.author.profile?.displayName ?? 'Supporter',
        },
        parentId: c.parentId,
        createdAt: c.createdAt.toISOString(),
        likeCount: c.likeCount,
        likedByMe: Array.isArray(c.likes) && c.likes.length > 0,
        mine: c.authorId === viewerId,
      })),
    };
  }

  async createPost(
    authorId: string,
    body: string,
    options: { matchId?: string; imageAssetId?: string } = {},
    now = new Date(),
  ): Promise<{ id: string; flagged: boolean }> {
    await this.requirePostingEnabled();
    await this.requireMayPost(authorId, now);

    const trimmed = body.trim();
    if (trimmed.length === 0) throw AppError.validation('Say something first.');

    const hash = bodyFingerprint(trimmed);
    await this.refuseDuplicate(authorId, hash, now);

    const verdict = screen(trimmed, await this.blockedWords());
    if (verdict.outcome === 'refuse') {
      // Deliberately does not name the word. Telling somebody exactly which term tripped the
      // filter turns the filter into a lookup table for getting past it.
      throw AppError.validation('That post breaks the community guidelines.');
    }

    const id = uuidv7();
    await this.prisma.$transaction(async (tx) => {
      await tx.post.create({
        data: {
          id,
          authorId,
          body: trimmed,
          bodyHash: hash,
          ...(options.matchId ? { matchId: options.matchId } : {}),
          ...(options.imageAssetId ? { imageAssetId: options.imageAssetId } : {}),
        },
      });

      if (verdict.outcome === 'flag') {
        // Published *and* queued. The club sees it before most supporters do, and the
        // supporter is not told — being told would tell them what to change.
        await tx.contentReport.create({
          data: {
            id: uuidv7(),
            reporterId: authorId,
            postId: id,
            reason: 'other',
            detail: `Automatic: matched "${verdict.matched}"`,
          },
        });
        await tx.post.update({ where: { id }, data: { reportCount: 1 } });
      }
    });

    return { id, flagged: verdict.outcome === 'flag' };
  }

  async comment(
    authorId: string,
    postId: string,
    body: string,
    parentId?: string,
    now = new Date(),
  ): Promise<{ id: string }> {
    await this.requirePostingEnabled();
    await this.requireMayPost(authorId, now);

    const trimmed = body.trim();
    if (trimmed.length === 0) throw AppError.validation('Say something first.');

    const post = await this.prisma.post.findUnique({
      where: { id: postId },
      select: { id: true, status: true },
    });
    if (!post || post.status !== 'visible') throw AppError.notFound('Post');

    const verdict = screen(trimmed, await this.blockedWords());
    if (verdict.outcome === 'refuse') {
      throw AppError.validation('That comment breaks the community guidelines.');
    }

    const id = uuidv7();
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.comment.create({
          data: { id, postId, authorId, body: trimmed, ...(parentId ? { parentId } : {}) },
        });
        // The counter moves in the same transaction as the row it counts. A feed showing
        // "3 comments" over two is a feed nobody trusts.
        await tx.post.update({
          where: { id: postId },
          data: { commentCount: { increment: 1 } },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientUnknownRequestError) {
        // The single-level trigger. Said as an instruction rather than as a database error.
        throw AppError.validation('Reply to the comment, not to the reply.');
      }
      throw error;
    }

    return { id };
  }

  /**
   * Like or unlike, in one call.
   *
   * A toggle rather than two endpoints, because the client's idea of the current state is the
   * thing most likely to be stale — and two endpoints means a double-tap can leave a like the
   * supporter did not want.
   */
  async toggleLike(
    userId: string,
    postId: string,
  ): Promise<{ liked: boolean; count: number }> {
    await this.requireEnabled();

    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.postLike.findUnique({
        where: { postId_userId: { postId, userId } },
      });

      if (existing) {
        await tx.postLike.delete({ where: { postId_userId: { postId, userId } } });
        const post = await tx.post.update({
          where: { id: postId },
          data: { likeCount: { decrement: 1 } },
        });
        return { liked: false, count: post.likeCount };
      }

      await tx.postLike.create({ data: { postId, userId } });
      const post = await tx.post.update({
        where: { id: postId },
        data: { likeCount: { increment: 1 } },
      });
      return { liked: true, count: post.likeCount };
    });
  }

  /**
   * Report something.
   *
   * One report per supporter per item, by a unique index. Reporting the same post ten times is
   * one supporter, not ten reports — counting it ten times would let a small group push
   * anything to the top of the moderation queue.
   */
  async report(
    reporterId: string,
    target: { postId?: string; commentId?: string },
    reason: string,
    detail?: string,
  ): Promise<{ ok: true }> {
    await this.requireEnabled();

    if (!target.postId === !target.commentId) {
      throw AppError.validation('Report a post or a comment.');
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.contentReport.create({
          data: {
            id: uuidv7(),
            reporterId,
            ...(target.postId ? { postId: target.postId } : {}),
            ...(target.commentId ? { commentId: target.commentId } : {}),
            reason: reason as 'spam',
            ...(detail ? { detail } : {}),
          },
        });

        if (target.postId) {
          await tx.post.update({
            where: { id: target.postId },
            data: { reportCount: { increment: 1 } },
          });
        } else if (target.commentId) {
          await tx.comment.update({
            where: { id: target.commentId },
            data: { reportCount: { increment: 1 } },
          });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Already reported by this supporter. Answered as success: telling them it did not
        // count invites them to find another way to report it again.
        return { ok: true };
      }
      throw error;
    }

    return { ok: true };
  }

  /** Stop seeing somebody, and stop them seeing you. */
  async block(blockerId: string, blockedId: string): Promise<{ ok: true }> {
    await this.requireEnabled();
    if (blockerId === blockedId) {
      throw AppError.validation('You cannot block yourself.');
    }

    await this.prisma.userBlock.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {},
    });
    return { ok: true };
  }

  async unblock(blockerId: string, blockedId: string): Promise<{ ok: true }> {
    await this.requireEnabled();
    await this.prisma.userBlock.deleteMany({ where: { blockerId, blockedId } });
    return { ok: true };
  }

  /** Delete one's own post. A supporter removing their own words is not a moderation event. */
  async deleteOwnPost(userId: string, postId: string): Promise<{ ok: true }> {
    await this.requireEnabled();

    const deleted = await this.prisma.post.deleteMany({
      where: { id: postId, authorId: userId },
    });
    if (deleted.count === 0) throw AppError.notFound('Post');
    return { ok: true };
  }

  // --- the checks --------------------------------------------------------------------

  /**
   * Whether this supporter may post at all.
   *
   * Suspension is checked against a live row rather than a cached flag, and an expired
   * suspension is *not* automatically lifted — it simply stops applying. Writing a lift that
   * nobody asked for would put a moderator's name on a decision they did not make.
   */
  private async requireMayPost(userId: string, now: Date): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true, emailVerifiedAt: true },
    });
    if (!user || user.status !== 'active') throw AppError.forbidden();

    // An unverified address is not a person yet, and a community feed is exactly what bulk
    // registration targets — the same rule the polls use.
    if (!user.emailVerifiedAt) {
      throw AppError.forbidden('Confirm your email address before posting.');
    }

    const suspension = await this.prisma.communitySuspension.findFirst({
      where: {
        userId,
        liftedAt: null,
        OR: [{ until: null }, { until: { gt: now } }],
      },
      select: { until: true, reason: true },
    });
    if (suspension) {
      throw AppError.forbidden(
        suspension.until
          ? `You cannot post until ${suspension.until.toISOString().slice(0, 10)}.`
          : 'You cannot post in the community.',
      );
    }

    const recent = await this.prisma.post.findMany({
      where: { authorId: userId, createdAt: { gt: new Date(now.getTime() - 3600_000) } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
      take: 20,
    });

    const verdict = checkRate(
      recent.map((p) => p.createdAt),
      now,
    );
    if (!verdict.allowed) throw AppError.validation(waitMessage(verdict.retryAfterMs));
  }

  /** The same words, from the same person, in the last ten minutes. */
  private async refuseDuplicate(authorId: string, hash: string, now: Date): Promise<void> {
    const duplicate = await this.prisma.post.findFirst({
      where: {
        authorId,
        bodyHash: hash,
        createdAt: { gt: new Date(now.getTime() - 10 * 60_000) },
      },
      select: { id: true },
    });
    if (duplicate) {
      throw AppError.conflict('You have already posted that.');
    }
  }

  private async blockedWords(): Promise<BlockedWordEntry[]> {
    const rows = await this.prisma.blockedWord.findMany({
      select: { word: true, severity: true },
    });
    return rows.map((r) => ({ word: r.word, severity: r.severity as 'block' | 'flag' }));
  }

  /** Everybody this viewer cannot see, in either direction. */
  private async blockedEitherWay(viewerId: string): Promise<string[]> {
    const blocks = await this.prisma.userBlock.findMany({
      where: { OR: [{ blockerId: viewerId }, { blockedId: viewerId }] },
      select: { blockerId: true, blockedId: true },
    });
    return [
      ...new Set(blocks.map((b) => (b.blockerId === viewerId ? b.blockedId : b.blockerId))),
    ];
  }

  /**
   * A post's photo, signed. Null when there is none or when the asset can no longer be shown
   * (rejected, swept) — the post still reads without it. Alt text in Arabic first, like every
   * other picture the API serves without a locale.
   */
  private image(
    assetId: string | null,
  ): Promise<{ url: string; altText: string | null } | null> {
    return assetId ? this.media.resolve(assetId, 'ar') : Promise.resolve(null);
  }

  private toPostView(
    post: {
      id: string;
      body: string;
      authorId: string;
      isOfficial: boolean;
      pinnedAt: Date | null;
      createdAt: Date;
      editedAt: Date | null;
      likeCount: number;
      commentCount: number;
      author: { id: string; profile: { displayName: string | null } | null };
      likes?: unknown;
    },
    viewerId: string | null,
    image: { url: string; altText: string | null } | null,
  ): PostView {
    return {
      id: post.id,
      body: post.body,
      author: {
        id: post.author.id,
        // "Supporter" rather than an empty string: a nameless post reads as broken software.
        name: post.author.profile?.displayName ?? 'Supporter',
        isOfficial: post.isOfficial,
      },
      createdAt: post.createdAt.toISOString(),
      editedAt: post.editedAt?.toISOString() ?? null,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      likedByMe: Array.isArray(post.likes) && post.likes.length > 0,
      pinned: post.pinnedAt !== null,
      isOfficial: post.isOfficial,
      image,
      mine: post.authorId === viewerId,
    };
  }
}
