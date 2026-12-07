import { Injectable } from '@nestjs/common';

import { AuditService } from '@/shared/audit/audit.service';
import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { FeatureFlagService, FLAGS } from '@/shared/flags/feature-flag.service';
import { MediaService } from '../media/media.service';
import type { AdminPostPageDto, AdminPostRowDto } from './admin-posts.responses';
import { bodyFingerprint } from './content-rules';

export interface OfficialPostInput {
  body: string;
  imageAssetId?: string | null;
  pinned?: boolean;
}

const MAX_BODY = 2000;

/** The columns a row is built from. */
const ROW_SELECT = {
  id: true,
  body: true,
  imageAssetId: true,
  pinnedAt: true,
  status: true,
  likeCount: true,
  commentCount: true,
  createdAt: true,
  updatedAt: true,
} as const;

type RowSource = {
  id: string;
  body: string;
  imageAssetId: string | null;
  pinnedAt: Date | null;
  status: 'visible' | 'hidden' | 'removed';
  likeCount: number;
  commentCount: number;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * The club's own posts on the fan page.
 *
 * A post here is the club speaking, so it is a content-team job rather than a moderator's,
 * and it skips what exists to slow supporters down: the posting flag, the rate limit, the
 * duplicate check and the word list. It does not skip the feed flag on the supporters' side —
 * nothing here opens the fan page. While it is closed, these posts wait for it.
 */
@Injectable()
export class AdminPostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
    private readonly flags: FeatureFlagService,
  ) {}

  /** The club's posts, in the order supporters see them: pinned first, then newest. */
  async list(params: { limit: number; cursor?: string }): Promise<AdminPostPageDto> {
    const [rows, feedOpen, fansCanPost] = await Promise.all([
      this.prisma.post.findMany({
        where: { isOfficial: true, status: { in: ['visible', 'hidden'] } },
        orderBy: [
          { pinnedAt: { sort: 'desc', nulls: 'last' } },
          { createdAt: 'desc' },
          { id: 'desc' },
        ],
        take: params.limit + 1,
        ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
        select: ROW_SELECT,
      }),
      this.flags.isEnabled(FLAGS.COMMUNITY),
      this.flags.isEnabled(FLAGS.COMMUNITY_POSTING),
    ]);

    const hasMore = rows.length > params.limit;
    const page = hasMore ? rows.slice(0, params.limit) : rows;

    return {
      items: await Promise.all(page.map((row) => this.toRow(row))),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
      feedOpen,
      fansCanPost,
    };
  }

  async byId(id: string): Promise<AdminPostRowDto> {
    return this.toRow(await this.find(id));
  }

  async create(input: OfficialPostInput, actorUserId: string): Promise<AdminPostRowDto> {
    const clean = await this.validate(input);
    const id = uuidv7();

    await this.prisma.$transaction(async (tx) => {
      await tx.post.create({
        data: {
          id,
          authorId: actorUserId,
          body: clean.body,
          bodyHash: bodyFingerprint(clean.body),
          isOfficial: true,
          imageAssetId: clean.imageAssetId,
          pinnedAt: clean.pinned ? new Date() : null,
        },
      });

      await this.audit.record(
        {
          action: 'community.official_post.create',
          entityType: 'post',
          entityId: id,
          actorUserId,
          afterState: { pinned: clean.pinned, hasImage: clean.imageAssetId !== null },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  /**
   * Replace a post as a whole, like the form that sends it: no photo means no photo.
   *
   * Pinning keeps its original moment when the post was pinned already, so saving a typo fix
   * does not lift it above a post pinned since.
   */
  async update(
    id: string,
    input: OfficialPostInput,
    actorUserId: string,
  ): Promise<AdminPostRowDto> {
    const clean = await this.validate(input);
    const current = await this.find(id);

    const pinnedAt = clean.pinned ? (current.pinnedAt ?? new Date()) : null;
    const bodyChanged = clean.body !== current.body;

    await this.prisma.$transaction(async (tx) => {
      await tx.post.update({
        where: { id },
        data: {
          body: clean.body,
          bodyHash: bodyFingerprint(clean.body),
          imageAssetId: clean.imageAssetId,
          pinnedAt,
          // "Edited" on the post is about its words. Pinning or swapping the photo is not an
          // edit a reader needs to be told about.
          ...(bodyChanged ? { editedAt: new Date() } : {}),
        },
      });

      await this.audit.record(
        {
          action: 'community.official_post.update',
          entityType: 'post',
          entityId: id,
          actorUserId,
          beforeState: {
            pinned: current.pinnedAt !== null,
            hasImage: current.imageAssetId !== null,
          },
          afterState: {
            pinned: pinnedAt !== null,
            hasImage: clean.imageAssetId !== null,
            bodyChanged,
          },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  /** Remove a post outright, as a supporter removes their own: not a moderation event. */
  async remove(id: string, actorUserId: string): Promise<{ ok: true }> {
    const current = await this.find(id);

    await this.prisma.$transaction(async (tx) => {
      await tx.post.deleteMany({ where: { id, isOfficial: true } });
      await this.audit.record(
        {
          action: 'community.official_post.delete',
          entityType: 'post',
          entityId: id,
          actorUserId,
          beforeState: { body: current.body.slice(0, 200), pinned: current.pinnedAt !== null },
        },
        tx,
      );
    });

    return { ok: true };
  }

  /** An official post that has not been removed; anything else is not here. */
  private async find(id: string): Promise<RowSource> {
    const row = await this.prisma.post.findFirst({
      where: { id, isOfficial: true, status: { in: ['visible', 'hidden'] } },
      select: ROW_SELECT,
    });
    if (!row) throw AppError.notFound('Post');
    return row;
  }

  private async toRow(row: RowSource): Promise<AdminPostRowDto> {
    const image = row.imageAssetId ? await this.media.resolve(row.imageAssetId, 'ar') : null;
    return {
      id: row.id,
      body: row.body,
      // Null when the stored picture can no longer be shown, so the editor does not believe
      // one is attached; saving the form then clears the dangling reference.
      image: row.imageAssetId && image ? { id: row.imageAssetId, ...image } : null,
      pinned: row.pinnedAt !== null,
      status: row.status === 'hidden' ? 'hidden' : 'visible',
      likeCount: row.likeCount,
      commentCount: row.commentCount,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  /** Checked here as well as in the DTO, so the rules hold for any caller. */
  private async validate(input: OfficialPostInput) {
    const body = input.body.trim();
    if (!body) throw AppError.validation('Write something first.');
    if (body.length > MAX_BODY) {
      throw AppError.validation(`A post can be at most ${MAX_BODY} characters.`);
    }

    const imageAssetId = input.imageAssetId?.trim()
      ? await this.media.requireReady(input.imageAssetId.trim())
      : null;

    return { body, imageAssetId, pinned: input.pinned ?? false };
  }
}
