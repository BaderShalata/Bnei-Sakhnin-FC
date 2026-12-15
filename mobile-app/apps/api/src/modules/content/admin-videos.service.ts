import { Injectable } from '@nestjs/common';

import { AuditService } from '@/shared/audit/audit.service';
import { PrismaService } from '@/shared/database/prisma.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { MediaService } from '../media/media.service';
import { SUPPORTED_LOCALES } from './locale';
import type {
  AdminVideoDetailDto,
  AdminVideoPageDto,
  AdminVideoStatusDto,
} from './admin-videos.responses';

export interface VideoTranslationInput {
  locale: string;
  title: string;
  description?: string | null;
}

export interface VideoInput {
  sourceUrl: string;
  /** Required for an MP4 file or an HLS playlist; null or absent for a YouTube video. */
  durationSeconds?: number | null;
  isFeatured?: boolean;
  thumbnailImageId?: string | null;
  translations: VideoTranslationInput[];
}

/** The order a title is picked in for the list: the club's language first. */
const TITLE_ORDER = ['ar', 'en', 'he'] as const;

const MAX_DURATION_SECONDS = 24 * 60 * 60;

/** YouTube's hosts. Their subdomains count too: www., m. and music. are all YouTube. */
const YOUTUBE_HOSTS = ['youtube.com', 'youtu.be', 'youtube-nocookie.com'] as const;

/**
 * Whether a link is to YouTube, told by its host rather than by the video id the club
 * website import reads (`youtubeVideoId`). The app reads a few link shapes that rule does
 * not (music.youtube.com, /watch/?v=, /e/), and a YouTube link the app saves without a
 * length has to be taken.
 */
function isOnYouTube(url: URL): boolean {
  return YOUTUBE_HOSTS.some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
}

/**
 * The editorial side of the Videos tab.
 *
 * A video is a link to a stream the club already hosts — an MP4 file or an HLS playlist —
 * or to a YouTube video, with words and a picture around it. Nothing here uploads or
 * transcodes video: that is a pipeline of its own. The app plays whatever HTTPS stream it is
 * pointed at, and a YouTube video in YouTube's embedded player, as it does the club
 * website's highlights.
 *
 * New videos are drafts, as articles are, so that a half-filled form is never something a
 * supporter can open.
 */
@Injectable()
export class AdminVideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
  ) {}

  /** Every video in any status, most recently edited first — the editorial view. */
  async list(params: { limit: number; cursor?: string }): Promise<AdminVideoPageDto> {
    const rows = await this.prisma.video.findMany({
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: params.limit + 1,
      ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
      include: { translations: { select: { locale: true, title: true } } },
    });

    const hasMore = rows.length > params.limit;
    const page = hasMore ? rows.slice(0, params.limit) : rows;

    // Together rather than one await per row: each thumbnail is signed separately.
    const thumbnails = await Promise.all(
      page.map((row) =>
        row.thumbnailImageId
          ? this.media.resolve(row.thumbnailImageId, 'ar')
          : Promise.resolve(null),
      ),
    );

    return {
      items: page.map((row, index) => ({
        id: row.id,
        status: row.status,
        title:
          TITLE_ORDER.map((l) => row.translations.find((t) => t.locale === l)?.title).find(
            Boolean,
          ) ??
          row.translations[0]?.title ??
          '(untitled)',
        publishedAt: row.publishedAt?.toISOString() ?? null,
        isFeatured: row.isFeatured,
        durationSeconds: row.durationSeconds,
        thumbnailUrl: thumbnails[index]?.url ?? null,
        updatedAt: row.updatedAt.toISOString(),
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async byId(id: string): Promise<AdminVideoDetailDto> {
    const row = await this.prisma.video.findUnique({
      where: { id },
      include: { translations: true },
    });
    if (!row) throw AppError.notFound('Video');

    const thumbnail = row.thumbnailImageId
      ? await this.media.resolve(row.thumbnailImageId, 'ar')
      : null;

    return {
      id: row.id,
      status: row.status,
      sourceUrl: row.sourceUrl,
      durationSeconds: row.durationSeconds,
      isFeatured: row.isFeatured,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      // Null when the stored picture can no longer be shown, so the editor does not believe
      // one is attached. Saving the form then clears the dangling reference, which is right.
      thumbnail:
        row.thumbnailImageId && thumbnail ? { id: row.thumbnailImageId, ...thumbnail } : null,
      translations: [...row.translations]
        .sort(
          (a, b) =>
            SUPPORTED_LOCALES.indexOf(a.locale as never) -
            SUPPORTED_LOCALES.indexOf(b.locale as never),
        )
        .map((t) => ({ locale: t.locale, title: t.title, description: t.description })),
    };
  }

  async create(input: VideoInput, actorUserId: string): Promise<{ id: string }> {
    const clean = await this.validate(input);
    const id = uuidv7();

    await this.prisma.$transaction(async (tx) => {
      await tx.video.create({
        data: {
          id,
          status: 'draft',
          sourceUrl: clean.sourceUrl,
          durationSeconds: clean.durationSeconds,
          isFeatured: clean.isFeatured,
          thumbnailImageId: clean.thumbnailImageId,
          translations: { create: clean.translations },
        },
      });

      await this.audit.record(
        {
          action: 'video.create',
          entityType: 'video',
          entityId: id,
          actorUserId,
          afterState: {
            sourceUrl: clean.sourceUrl,
            locales: clean.translations.map((t) => t.locale),
          },
        },
        tx,
      );
    });

    return { id };
  }

  /**
   * Replace a video's details as a whole, like the form that sends them: a language left out
   * is removed, and no thumbnail means no thumbnail. Status is not touched — publishing is a
   * separate permission and a separate request.
   */
  async update(id: string, input: VideoInput, actorUserId: string): Promise<{ id: string }> {
    const clean = await this.validate(input);

    const current = await this.prisma.video.findUnique({
      where: { id },
      include: { translations: { select: { locale: true } } },
    });
    if (!current) throw AppError.notFound('Video');

    await this.prisma.$transaction(async (tx) => {
      await tx.video.update({
        where: { id },
        data: {
          sourceUrl: clean.sourceUrl,
          durationSeconds: clean.durationSeconds,
          isFeatured: clean.isFeatured,
          thumbnailImageId: clean.thumbnailImageId,
        },
      });

      // Replace the set wholesale, so removing a language actually removes it.
      await tx.videoTranslation.deleteMany({
        where: { videoId: id, locale: { notIn: clean.translations.map((t) => t.locale) } },
      });
      for (const t of clean.translations) {
        await tx.videoTranslation.upsert({
          where: { videoId_locale: { videoId: id, locale: t.locale } },
          update: { title: t.title, description: t.description },
          create: { videoId: id, ...t },
        });
      }

      await this.audit.record(
        {
          action: 'video.update',
          entityType: 'video',
          entityId: id,
          actorUserId,
          beforeState: {
            sourceUrl: current.sourceUrl,
            locales: current.translations.map((t) => t.locale),
          },
          afterState: {
            sourceUrl: clean.sourceUrl,
            locales: clean.translations.map((t) => t.locale),
          },
        },
        tx,
      );
    });

    return { id };
  }

  /**
   * Publish or withdraw.
   *
   * The date is set once, on first publish, and kept through a withdrawal — so putting a
   * video back does not push an old highlight to the top of the tab, exactly as for articles.
   * `ck_videos_published_at` refuses a published row with no date, which this never writes.
   */
  async setStatus(
    id: string,
    status: 'draft' | 'published',
    actorUserId: string,
  ): Promise<AdminVideoStatusDto> {
    const current = await this.prisma.video.findUnique({
      where: { id },
      select: { status: true, publishedAt: true, _count: { select: { translations: true } } },
    });
    if (!current) throw AppError.notFound('Video');

    if (status === 'published' && current._count.translations === 0) {
      // Unreachable through this API, which never saves a video without a title. A row put
      // there some other way would publish as a card the public list silently drops.
      throw AppError.validation('A video cannot be published without a title.');
    }

    const publishedAt =
      status === 'published' ? (current.publishedAt ?? new Date()) : current.publishedAt;

    await this.prisma.$transaction(async (tx) => {
      await tx.video.update({ where: { id }, data: { status, publishedAt } });
      await this.audit.record(
        {
          action: 'video.status',
          entityType: 'video',
          entityId: id,
          actorUserId,
          beforeState: { status: current.status },
          afterState: { status },
        },
        tx,
      );
    });

    return { id, status, publishedAt: publishedAt?.toISOString() ?? null };
  }

  /**
   * Remove a video outright. Its translations go with it; its thumbnail stays in the media
   * library, which is where unused pictures are swept from.
   */
  async remove(id: string, actorUserId: string): Promise<{ id: string }> {
    const current = await this.prisma.video.findUnique({
      where: { id },
      select: { status: true, sourceUrl: true },
    });
    if (!current) throw AppError.notFound('Video');

    await this.prisma.$transaction(async (tx) => {
      await tx.video.delete({ where: { id } });
      await this.audit.record(
        {
          action: 'video.delete',
          entityType: 'video',
          entityId: id,
          actorUserId,
          beforeState: { status: current.status, sourceUrl: current.sourceUrl },
        },
        tx,
      );
    });

    return { id };
  }

  /**
   * Checked here as well as in the DTO, so the rules hold for any caller, and so a mistake
   * comes back as a sentence an editor can act on rather than as a constraint name.
   */
  private async validate(input: VideoInput) {
    const sourceUrl = input.sourceUrl.trim();
    let parsed: URL | null = null;
    try {
      parsed = new URL(sourceUrl);
    } catch {
      parsed = null;
    }
    if (!parsed || parsed.protocol !== 'https:' || !parsed.hostname) {
      // The app plays the stream natively, and Android refuses cleartext media in a release
      // build: an http:// address would publish a video that plays for nobody.
      throw AppError.validation(
        'The video address must be a full https:// link to an MP4 file, an HLS playlist or a YouTube video.',
      );
    }

    // A file or a stream always has a length to read, and the card shows it before anything
    // loads. A YouTube link is a web page with no file in it to read one from, so a YouTube
    // video may go without, as the club website's highlights do; its card then shows none.
    // Null rather than absent from here on: the details are replaced as a whole, so an edit
    // without a length clears one.
    const durationSeconds = input.durationSeconds ?? null;
    if (durationSeconds === null) {
      if (!isOnYouTube(parsed)) {
        throw AppError.validation(
          'An MP4 file or an HLS playlist needs its length, between one second and 24 hours.',
        );
      }
    } else if (
      !Number.isInteger(durationSeconds) ||
      durationSeconds < 1 ||
      durationSeconds > MAX_DURATION_SECONDS
    ) {
      throw AppError.validation('The length must be between one second and 24 hours.');
    }

    if (input.translations.length === 0) {
      throw AppError.validation('A video needs a title in at least one language.');
    }
    const seen = new Set<string>();
    const translations = input.translations.map((t) => {
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(t.locale)) {
        throw AppError.validation(`Unsupported locale "${t.locale}"`);
      }
      if (seen.has(t.locale)) {
        throw AppError.validation(`The ${t.locale} title is given twice.`);
      }
      seen.add(t.locale);
      const title = t.title.trim();
      if (!title) throw AppError.validation(`Title is required for ${t.locale}`);
      return { locale: t.locale, title, description: t.description?.trim() || null };
    });

    const thumbnailImageId = input.thumbnailImageId?.trim()
      ? await this.media.requireReady(input.thumbnailImageId.trim())
      : null;

    return {
      sourceUrl,
      durationSeconds,
      isFeatured: input.isFeatured ?? false,
      thumbnailImageId,
      translations,
    };
  }
}
