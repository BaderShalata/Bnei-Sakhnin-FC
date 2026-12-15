import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from './locale';
import { MediaService } from '../media/media.service';

export interface VideoView {
  id: string;
  title: string;
  description: string | null;
  sourceUrl: string;
  thumbnail: { url: string; altText: string | null } | null;
  /** Null for a website highlight whose length the website does not record. */
  durationSeconds: number | null;
  publishedAt: string;
  isFeatured: boolean;
  /** The locale actually served, which may differ from the one requested. */
  locale: string;
  isFallbackLocale: boolean;
}

/**
 * What a supporter may see: published, and dated no later than now.
 *
 * A function rather than a constant because "now" has to be read per request. A future
 * date is how a video is scheduled, exactly as it is for an article.
 */
function visible(): Prisma.VideoWhereInput {
  return { status: 'published', publishedAt: { lte: new Date() } };
}

@Injectable()
export class VideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  /**
   * Published videos, newest first.
   *
   * Cursor pagination for the same reason as the articles: a video published while a
   * supporter is scrolling would shift every offset page and show them one twice.
   */
  async list(params: {
    locale: string;
    limit: number;
    cursor?: string;
  }): Promise<{ items: VideoView[]; nextCursor: string | null }> {
    const { locale, limit, cursor } = params;

    const rows = await this.prisma.video.findMany({
      where: visible(),
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1, // one extra to know whether another page exists
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: { translations: true },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    // Together rather than one await per row: each thumbnail is signed separately.
    const items = (await Promise.all(page.map((row) => this.toView(row, locale)))).filter(
      (item): item is VideoView => item !== null,
    );

    return {
      items,
      // The last row fetched, not the last item returned: a row dropped for having no
      // translation must still move the cursor past it.
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async byId(id: string, locale: string): Promise<VideoView> {
    const row = await this.prisma.video.findFirst({
      where: { id, ...visible() },
      include: { translations: true },
    });
    if (!row) throw AppError.notFound('Video');

    const view = await this.toView(row, locale);
    if (!view) throw AppError.notFound('Video');
    return view;
  }

  private async toView(
    row: {
      id: string;
      sourceUrl: string;
      thumbnailImageId: string | null;
      durationSeconds: number | null;
      publishedAt: Date | null;
      isFeatured: boolean;
      translations: { locale: string; title: string; description: string | null }[];
    },
    locale: string,
  ): Promise<VideoView | null> {
    const resolved = resolveTranslation(row.translations, locale);
    // No translation in any language is a data fault, and a blank card is worse than no
    // card. The date is guaranteed by the query and a CHECK; this only narrows the type.
    if (!resolved || !row.publishedAt) return null;

    return {
      id: row.id,
      title: resolved.translation.title,
      description: resolved.translation.description,
      sourceUrl: row.sourceUrl,
      thumbnail: row.thumbnailImageId
        ? await this.media.resolve(row.thumbnailImageId, locale)
        : null,
      durationSeconds: row.durationSeconds,
      publishedAt: row.publishedAt.toISOString(),
      isFeatured: row.isFeatured,
      locale: resolved.servedLocale,
      isFallbackLocale: resolved.isFallback,
    };
  }
}
