import { Injectable } from '@nestjs/common';

import { PrismaService } from '@/shared/database/prisma.service';
import { MediaService } from '../media/media.service';
import { AuditService } from '@/shared/audit/audit.service';
import { uuidv7 } from '@/shared/database/uuid';
import { AppError } from '@/shared/errors/error-codes';
import { SUPPORTED_LOCALES } from './locale';

export interface UpsertTranslation {
  locale: string;
  title: string;
  summary?: string;
  body: string;
}

export interface UpsertArticleInput {
  slug: string;
  categorySlug?: string;
  translations: UpsertTranslation[];
  isFeatured?: boolean;
  coverImageId?: string;
}

/** The statuses the editorial view may be filtered by — the ArticleStatus enum. */
const ARTICLE_STATUSES: readonly string[] = ['draft', 'scheduled', 'published', 'archived'];

@Injectable()
export class AdminContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
  ) {}

  /** Every article regardless of status — this is the editorial view, not the public one. */
  async list(params: { limit: number; cursor?: string; status?: string }) {
    // Checked rather than cast. `status as never` handed an arbitrary query string
    // straight to a Prisma enum filter, so `?status=nonsense` came back as a 500 with a
    // Prisma error rather than as a refusal an editor could act on.
    if (params.status && !ARTICLE_STATUSES.includes(params.status)) {
      throw AppError.validation(
        `Unknown status "${params.status}". Expected one of: ${ARTICLE_STATUSES.join(', ')}.`,
      );
    }

    const rows = await this.prisma.article.findMany({
      where: {
        deletedAt: null,
        ...(params.status ? { status: params.status as never } : {}),
      },
      orderBy: [{ updatedAt: 'desc' }],
      take: params.limit + 1,
      ...(params.cursor ? { cursor: { id: params.cursor }, skip: 1 } : {}),
      include: {
        translations: { select: { locale: true, title: true } },
        category: { select: { slug: true } },
      },
    });

    const hasMore = rows.length > params.limit;
    const page = hasMore ? rows.slice(0, params.limit) : rows;

    return {
      items: page.map((row) => ({
        id: row.id,
        slug: row.slug,
        status: row.status,
        version: row.version,
        isFeatured: row.isFeatured,
        publishedAt: row.publishedAt?.toISOString() ?? null,
        updatedAt: row.updatedAt.toISOString(),
        categorySlug: row.category?.slug ?? null,
        // Which languages exist, so the editor can see at a glance what still needs
        // translating rather than opening each article to find out.
        locales: row.translations.map((t) => t.locale).sort(),
        title:
          row.translations.find((t) => t.locale === 'ar')?.title ??
          row.translations[0]?.title ??
          '(untitled)',
      })),
      nextCursor: hasMore ? (page[page.length - 1]?.id ?? null) : null,
    };
  }

  async byId(id: string) {
    const row = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
      include: { translations: true, category: { select: { slug: true } } },
    });
    if (!row) throw AppError.notFound('Article');

    return {
      id: row.id,
      slug: row.slug,
      status: row.status,
      version: row.version,
      isFeatured: row.isFeatured,
      categorySlug: row.category?.slug ?? null,
      coverImage: row.coverImageId
        ? { id: row.coverImageId, ...(await this.media.resolve(row.coverImageId, 'ar')) }
        : null,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      translations: row.translations.map((t) => ({
        locale: t.locale,
        title: t.title,
        summary: t.summary,
        body: t.body,
      })),
    };
  }

  private validate(input: UpsertArticleInput): void {
    if (input.translations.length === 0) {
      throw AppError.validation('An article needs at least one translation');
    }
    for (const translation of input.translations) {
      if (!(SUPPORTED_LOCALES as readonly string[]).includes(translation.locale)) {
        throw AppError.validation(`Unsupported locale "${translation.locale}"`);
      }
      if (!translation.title.trim()) {
        throw AppError.validation(`Title is required for ${translation.locale}`);
      }
      if (!translation.body.trim()) {
        // The Phase 0 audit found the legacy admin saving articles with empty bodies
        // after a failed media upload, while showing the operator a success screen.
        // Publishing something broken is worse than refusing to save.
        throw AppError.validation(`Body is required for ${translation.locale}`);
      }
    }
  }

  async create(input: UpsertArticleInput, actorUserId: string) {
    this.validate(input);

    const existing = await this.prisma.article.findUnique({
      where: { slug: input.slug },
      select: { id: true, deletedAt: true },
    });
    if (existing) {
      // A deleted article keeps its row, and so its slug.
      throw AppError.conflict(
        existing.deletedAt
          ? 'A deleted article still holds that slug. Choose another'
          : 'An article with that slug already exists',
      );
    }

    const categoryId = await this.resolveCategory(input.categorySlug);
    const coverImageId = await this.resolveCoverImage(input.coverImageId);
    const id = uuidv7();

    await this.prisma.$transaction(async (tx) => {
      await tx.article.create({
        data: {
          id,
          slug: input.slug,
          categoryId,
          coverImageId,
          status: 'draft',
          isFeatured: input.isFeatured ?? false,
          authorUserId: actorUserId,
          translations: {
            create: input.translations.map((t) => ({
              locale: t.locale,
              title: t.title,
              summary: t.summary ?? null,
              body: t.body,
            })),
          },
        },
      });

      await this.audit.record(
        {
          action: 'article.created',
          entityType: 'article',
          entityId: id,
          actorUserId,
          afterState: { slug: input.slug, locales: input.translations.map((t) => t.locale) },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  /**
   * Update with optimistic locking.
   *
   * The client sends the version it loaded. If the row has moved on, the save is rejected
   * rather than applied — two editors working on the same article must not silently
   * overwrite each other, and "last write wins" means the first editor's work vanishes
   * with no trace and no warning.
   */
  async update(
    id: string,
    expectedVersion: number,
    input: UpsertArticleInput,
    actorUserId: string,
  ) {
    this.validate(input);

    const current = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
      include: { translations: true },
    });
    if (!current) throw AppError.notFound('Article');

    if (current.version !== expectedVersion) {
      throw AppError.conflict(
        'This article was changed by someone else while you were editing. ' +
          'Reload to see their changes before saving yours.',
      );
    }

    const categoryId = await this.resolveCategory(input.categorySlug);
    const coverImageId = await this.resolveCoverImage(input.coverImageId);

    await this.prisma.$transaction(async (tx) => {
      // Guarded by version again inside the transaction: the check above can race with a
      // concurrent save between read and write.
      const updated = await tx.article.updateMany({
        where: { id, version: expectedVersion },
        data: {
          slug: input.slug,
          categoryId,
          coverImageId,
          isFeatured: input.isFeatured ?? false,
          version: { increment: 1 },
        },
      });
      if (updated.count === 0) {
        throw AppError.conflict(
          'This article was changed by someone else. Reload and try again.',
        );
      }

      // Replace the translation set wholesale, so removing a language actually removes it.
      await tx.articleTranslation.deleteMany({
        where: { articleId: id, locale: { notIn: input.translations.map((t) => t.locale) } },
      });
      for (const t of input.translations) {
        await tx.articleTranslation.upsert({
          where: { articleId_locale: { articleId: id, locale: t.locale } },
          update: { title: t.title, summary: t.summary ?? null, body: t.body },
          create: {
            articleId: id,
            locale: t.locale,
            title: t.title,
            summary: t.summary ?? null,
            body: t.body,
          },
        });
      }

      await this.audit.record(
        {
          action: 'article.updated',
          entityType: 'article',
          entityId: id,
          actorUserId,
          beforeState: {
            slug: current.slug,
            locales: current.translations.map((t) => t.locale),
          },
          afterState: {
            slug: input.slug,
            locales: input.translations.map((t) => t.locale),
          },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  /**
   * Publishing is a separate permission from editing, and is always audited.
   *
   * `scheduled` requires a future `publishAt`. The article is not visible until that
   * moment either way — the public query gates on `published_at <= now()` regardless of
   * status — so a failed promoter delays an article rather than leaking it early. That
   * ordering is deliberate: the safe failure is the one where nothing appears.
   */
  async setStatus(
    id: string,
    status: 'draft' | 'scheduled' | 'published' | 'archived',
    actorUserId: string,
    publishAt?: string,
  ) {
    const current = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
      include: { translations: { select: { locale: true, body: true } } },
    });
    if (!current) throw AppError.notFound('Article');

    if (
      (status === 'published' || status === 'scheduled') &&
      current.translations.length === 0
    ) {
      throw AppError.validation('An article cannot be published with no translations');
    }

    let scheduledFor: Date | null = null;
    if (status === 'scheduled') {
      if (!publishAt) {
        throw AppError.validation('Scheduling needs a date and time to publish');
      }
      scheduledFor = new Date(publishAt);
      if (Number.isNaN(scheduledFor.getTime())) {
        throw AppError.validation('That publish time is not a valid date');
      }
      if (scheduledFor <= new Date()) {
        // Scheduling something for the past is almost always a mistake — a mistyped year,
        // or a timezone the editor did not expect. Publishing it immediately would hide
        // the error; refusing surfaces it while it is still cheap to correct.
        throw AppError.validation(
          'That time has already passed. Publish it now instead, or pick a future time.',
        );
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.article.update({
        where: { id },
        data: {
          status,
          // Set once, on first publish, so re-publishing does not reorder the feed and
          // push an old article back to the top. Scheduling writes the chosen time
          // directly, which is what both the promoter and the public query read.
          publishedAt:
            status === 'scheduled'
              ? scheduledFor
              : status === 'published' && !current.publishedAt
                ? new Date()
                : current.publishedAt,
          version: { increment: 1 },
        },
      });

      await this.audit.record(
        {
          action: `article.${status}`,
          entityType: 'article',
          entityId: id,
          actorUserId,
          beforeState: { status: current.status },
          afterState: { status },
        },
        tx,
      );
    });

    return this.byId(id);
  }

  /**
   * Deleted rather than archived: out of every list, public and editorial.
   *
   * A soft delete — `deletedAt` — which every read path already filters on. The row stays
   * so the audit trail keeps a subject, and the guarded update means two editors deleting
   * at once get one success and one NOT_FOUND rather than two audit entries.
   */
  async remove(id: string, actorUserId: string): Promise<{ ok: true }> {
    const current = await this.prisma.article.findFirst({
      where: { id, deletedAt: null },
      select: { status: true, slug: true },
    });
    if (!current) throw AppError.notFound('Article');

    await this.prisma.$transaction(async (tx) => {
      const deleted = await tx.article.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (deleted.count === 0) throw AppError.notFound('Article');

      await this.audit.record(
        {
          action: 'article.delete',
          entityType: 'article',
          entityId: id,
          actorUserId,
          beforeState: { status: current.status, slug: current.slug },
        },
        tx,
      );
    });

    return { ok: true };
  }

  /**
   * Only a confirmed asset may be attached.
   *
   * A pending asset has not been verified — its bytes may not be an image at all — and a
   * rejected one has already been deleted from storage, so attaching either would put a
   * broken or unvetted image on the front of an article.
   */
  private async resolveCoverImage(assetId: string | undefined): Promise<string | null> {
    if (!assetId) return null;
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id: assetId },
      select: { status: true },
    });
    if (!asset) throw AppError.validation('That image does not exist');
    if (asset.status !== 'ready') {
      throw AppError.validation(
        'That image has not finished uploading, or was rejected. Upload it again.',
      );
    }
    return assetId;
  }

  private async resolveCategory(slug: string | undefined): Promise<string | null> {
    if (!slug) return null;
    const category = await this.prisma.category.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (!category) throw AppError.validation(`Unknown category "${slug}"`);
    return category.id;
  }

  async categories() {
    const rows = await this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: { translations: true },
    });
    return rows.map((row) => ({
      slug: row.slug,
      names: Object.fromEntries(row.translations.map((t) => [t.locale, t.name])),
    }));
  }
}
