import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { AppError } from '@/shared/errors/error-codes';
import { resolveTranslation } from './locale';
import { MediaService } from '../media/media.service';

export interface ArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  coverImage: { url: string; altText: string | null } | null;
  publishedAt: string | null;
  isFeatured: boolean;
  category: { slug: string; name: string } | null;
  /** The locale actually served, which may differ from the one requested. */
  locale: string;
  isFallbackLocale: boolean;
}

export interface ArticleDetail extends ArticleSummary {
  body: string;
}

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
  ) {}

  /**
   * Published articles, newest first.
   *
   * Cursor pagination, not offset. With offset, an article published while a supporter is
   * scrolling shifts every subsequent page and they see the same item twice — on a feed
   * that updates on match day, that is the normal case rather than an edge case.
   */
  async list(params: {
    locale: string;
    limit: number;
    cursor?: string;
    categorySlug?: string;
    excludeCategorySlug?: string;
  }): Promise<{ items: ArticleSummary[]; nextCursor: string | null }> {
    const { locale, limit, cursor, categorySlug, excludeCategorySlug } = params;

    const rows = await this.prisma.article.findMany({
      where: {
        status: 'published',
        deletedAt: null,
        publishedAt: { lte: new Date() },
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        // Spelled out with the null case: a negated relation filter would also drop every
        // article that has no category, which is most of the news.
        ...(excludeCategorySlug
          ? {
              OR: [{ categoryId: null }, { category: { slug: { not: excludeCategorySlug } } }],
            }
          : {}),
      },
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1, // one extra to know whether another page exists
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        translations: true,
        category: { include: { translations: true } },
      },
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    // Resolved together rather than one await per row: signing is cheap but a serial
    // loop over a page of twenty turns a fast query into a slow response.
    const items = (await Promise.all(page.map((row) => this.toSummary(row, locale)))).filter(
      (item): item is ArticleSummary => item !== null,
    );

    return {
      items,
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async bySlug(slug: string, locale: string): Promise<ArticleDetail> {
    const row = await this.prisma.article.findFirst({
      where: { slug, status: 'published', deletedAt: null, publishedAt: { lte: new Date() } },
      include: { translations: true, category: { include: { translations: true } } },
    });

    if (!row) throw AppError.notFound('Article');

    const summary = await this.toSummary(row, locale);
    if (!summary) throw AppError.notFound('Article');

    const resolved = resolveTranslation(row.translations, locale)!;

    // Fire-and-forget: a failed view count must never fail the read. Someone reading an
    // article is more important than the analytics about it.
    void this.prisma.article
      .update({ where: { id: row.id }, data: { viewCount: { increment: 1 } } })
      .catch(() => undefined);

    return { ...summary, body: resolved.translation.body };
  }

  private async toSummary(
    row: {
      id: string;
      slug: string;
      coverImageId: string | null;
      publishedAt: Date | null;
      isFeatured: boolean;
      translations: { locale: string; title: string; summary: string | null }[];
      category: { slug: string; translations: { locale: string; name: string }[] } | null;
    },
    locale: string,
  ): Promise<ArticleSummary | null> {
    const resolved = resolveTranslation(row.translations, locale);
    if (!resolved) return null; // no translation in any language — not publishable

    const categoryTranslation = row.category
      ? resolveTranslation(row.category.translations, locale)
      : null;

    return {
      id: row.id,
      slug: row.slug,
      title: resolved.translation.title,
      summary: resolved.translation.summary,
      coverImage: row.coverImageId ? await this.media.resolve(row.coverImageId, locale) : null,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      isFeatured: row.isFeatured,
      category:
        row.category && categoryTranslation
          ? { slug: row.category.slug, name: categoryTranslation.translation.name }
          : null,
      locale: resolved.servedLocale,
      isFallbackLocale: resolved.isFallback,
    };
  }
}
