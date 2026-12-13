import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import type {GetAllPostsParams, GetAllPostsResult, SavePostRequestModel,} from "@/custom_models/admin/post/postModels";

import {$Enums, Prisma} from "@/generated/prisma/client";

/* ----------------------------------------------------------------------------
 * Prisma args & exported payload type
 * ---------------------------------------------------------------------------- */
export const postArgs = {
    include: {
        category: { select: { id: true, key: true, name: true } },
        heroImageMedia: { include: { server: true } },
        match: {
            select: {
                id: true,
                dateUtc: true,
                homeTeamId: true,
                awayTeamId: true,
            },
        },
        _count: { select: { sliderSlides: true } },
    },
} satisfies Prisma.PostDefaultArgs;

export type PostWithRelations = Prisma.PostGetPayload<typeof postArgs>;

/* ----------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------- */

const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null): s is string => typeof s === "string" && s.trim() !== "";

const normalizeSlugKey = (key: string | null | undefined): string | null => {
    const k = (key ?? "").trim();
    return k.length ? k : null;
};

function assertValidSlugKey(slugKey: string): void {
    const k = slugKey.trim();
    // allow letters, digits, dashes, underscores; must start with a letter/digit
    if (!k || k.length > 160 || !/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(k)) {
        throw new Error("Invalid slugKey. Use 1–160 chars: letters, digits, dashes or underscores.");
    }
}

async function ensureSlugKeyAvailable(
    tx: Prisma.TransactionClient,
    slugKey: string,
    excludeId?: string,
): Promise<void> {
    const exists = await tx.post.findFirst({
        where: {slugKey, ...(excludeId ? {id: {not: excludeId}} : {})},
        select: {id: true},
    });
    if (exists) throw new Error("Post slugKey already exists.");
}

function toDateOrNull(v?: string | null): Date | null {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
}

function toIntOrNull(v?: number | string | null): number | null {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : null;
}

/* ----------------------------------------------------------------------------
 * Queries
 * ---------------------------------------------------------------------------- */
export default class PostQueries {
    /* -------------------------------- getAll -------------------------------- */
    async getAllPosts(
        {pagination, withTotalCounts = false}: GetAllPostsParams = {},
    ): Promise<GetAllPostsResult<PostWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.PostWhereInput[] = [];

            // generalSearch: matches id (uuid) or slugKey (contains)
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.PostWhereInput[] = [{slugKey: {contains: s, mode: "insensitive"}}];
                if (isValidUUID(s)) or.push({id: s});
                whereAND.push({OR: or});
            }

            // type
            const byType = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "type" && f.operation === "=" && typeof f.value === "string",
            );
            if (byType && nonEmpty(byType.value as string)) {
                whereAND.push({type: byType.value as $Enums.PostType});
            }

            // status
            const byStatus = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "status" && f.operation === "=" && typeof f.value === "string",
            );
            if (byStatus && nonEmpty(byStatus.value as string)) {
                whereAND.push({status: byStatus.value as $Enums.ContentStatus});
            }

            // visibility
            const byVisibility = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "visibility" && f.operation === "=" && typeof f.value === "string",
            );
            if (byVisibility && nonEmpty(byVisibility.value as string)) {
                whereAND.push({visibility: byVisibility.value as $Enums.Visibility});
            }

            // categoryId
            const byCategory = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "categoryid" && f.operation === "=" && typeof f.value === "string",
            );
            if (byCategory && isValidUUID(byCategory.value as string)) {
                whereAND.push({categoryId: byCategory.value as string});
            }

            // isFeatured: "active" | "inactive"
            const byFeatured = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "isfeatured" && f.operation === "=" && typeof f.value === "string",
            );
            if (byFeatured) {
                const status = String(byFeatured.value).toLowerCase();
                if (status === "active") whereAND.push({isFeatured: true});
                else if (status === "inactive") whereAND.push({isFeatured: false});
            }

            const where: Prisma.PostWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.PostOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "publishedat") orderBy.push({publishedAt: s.operation});
                else if (key === "type") orderBy.push({type: s.operation});
                else if (key === "status") orderBy.push({status: s.operation});
                else if (key === "visibility") orderBy.push({visibility: s.operation});
                else if (key === "isfeatured") orderBy.push({isFeatured: s.operation});
                else if (key === "pinnedorder") orderBy.push({pinnedOrder: s.operation});
                else if (key === "viewscount") orderBy.push({viewsCount: s.operation});
            }
            if (orderBy.length === 0) {
                orderBy.push({createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.post.findMany({skip, take, where, orderBy, ...postArgs}),
                    prisma.post.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.post.findMany({skip, take, where, orderBy, ...postArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getPostById(postId: string): Promise<PostWithRelations | null> {
        return withPrisma(() =>
            prisma.post.findUnique({
                where: {id: postId},
                ...postArgs,
            }),
        );
    }

    async getPostBySlugKey(slugKey: string): Promise<PostWithRelations | null> {
        return withPrisma(() =>
            prisma.post.findUnique({
                where: {slugKey: slugKey.trim()},
                ...postArgs,
            }),
        );
    }

    /* ---------------------- new helpers for match-link ----------------------- */
    async getPublishedPostsByMatchIds(matchIds: ReadonlyArray<string>): Promise<PostWithRelations[]> {
        if (!Array.isArray(matchIds) || matchIds.length === 0) return [];
        return prisma.post.findMany({
            where: {
                matchId: {in: [...matchIds]},
                status: $Enums.ContentStatus.PUBLISHED,
                visibility: $Enums.Visibility.PUBLIC,
            },
            orderBy: [{publishedAt: "desc"}, {createdAt: "desc"}],
            ...postArgs,
        });
    }

    async getFirstPublishedPostByMatchId(matchId: string): Promise<PostWithRelations | null> {
        const rows = await this.getPublishedPostsByMatchIds([matchId]);
        return rows[0] ?? null;
    }

    /* --------------------------------- save --------------------------------- */
    async savePost(
        input: SavePostRequestModel,
        createdByUserId?: string | null,
    ): Promise<PostWithRelations | null> {
        return withPrisma(async () => {
            const {
                postId: initialPostId,

                type,
                status,
                visibility,

                isFeatured,
                pinnedOrder,

                title,
                summary,
                content,
                slug,
                slugKey,

                heroImageMediaId,
                heroImageUrl,

                authorUserId,
                authorName,

                sourceName,
                sourceUrl,

                metaTitle,
                metaDescription,

                publishedAt,
                scheduledAt,

                categoryId,

                /* NEW */
                matchId,
            } = input;

            const slugKeyNorm = normalizeSlugKey(slugKey ?? null);
            if (slugKeyNorm) {
                assertValidSlugKey(slugKeyNorm);
            }

            return prisma.$transaction(async (tx) => {
                // Create
                if (!initialPostId || !isValidUUID(initialPostId)) {
                    if (!createdByUserId || !isValidUUID(createdByUserId)) {
                        throw new Error("Missing or invalid createdByUserId for Post creation.");
                    }

                    if (slugKeyNorm) await ensureSlugKeyAvailable(tx, slugKeyNorm);

                    const created = await tx.post.create({
                        data: {
                            type: type as $Enums.PostType,
                            status: status as $Enums.ContentStatus,
                            visibility: visibility as $Enums.Visibility,

                            isFeatured: Boolean(isFeatured),
                            pinnedOrder: toIntOrNull(pinnedOrder),

                            title: asJson(title),
                            summary: asJson(summary),
                            content: asJson(content),
                            slug: asJson(slug),

                            slugKey: slugKeyNorm,

                            heroImageMediaId: heroImageMediaId ?? null,
                            heroImageUrl: heroImageUrl ?? null,

                            authorUserId: authorUserId ?? null,
                            authorName: authorName ?? null,

                            sourceName: sourceName ?? null,
                            sourceUrl: sourceUrl ?? null,

                            metaTitle: asJson(metaTitle),
                            metaDescription: asJson(metaDescription),

                            publishedAt: toDateOrNull(publishedAt ?? null),
                            scheduledAt: toDateOrNull(scheduledAt ?? null),

                            categoryId: categoryId ?? null,

                            /* NEW */
                            matchId: matchId ?? null,

                            createdByUserId: createdByUserId,
                        },
                    });

                    const reloaded = await tx.post.findUnique({where: {id: created.id}, ...postArgs});
                    if (!reloaded) throw new Error("Failed to load Post after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.post.findUnique({
                    where: {id: initialPostId},
                    select: {id: true, slugKey: true},
                });
                if (!current) throw new Error("Post not found.");

                if (slugKeyNorm && current.slugKey !== slugKeyNorm) {
                    await ensureSlugKeyAvailable(tx, slugKeyNorm, current.id);
                }

                await tx.post.update({
                    where: {id: current.id},
                    data: {
                        type: type as $Enums.PostType,
                        status: status as $Enums.ContentStatus,
                        visibility: visibility as $Enums.Visibility,

                        isFeatured: Boolean(isFeatured),
                        pinnedOrder: toIntOrNull(pinnedOrder),

                        title: asJson(title),
                        summary: asJson(summary),
                        content: asJson(content),
                        slug: asJson(slug),

                        slugKey: slugKeyNorm,

                        heroImageMediaId: heroImageMediaId ?? null,
                        heroImageUrl: heroImageUrl ?? null,

                        authorUserId: authorUserId ?? null,
                        authorName: authorName ?? null,

                        sourceName: sourceName ?? null,
                        sourceUrl: sourceUrl ?? null,

                        metaTitle: asJson(metaTitle),
                        metaDescription: asJson(metaDescription),

                        publishedAt: toDateOrNull(publishedAt ?? null),
                        scheduledAt: toDateOrNull(scheduledAt ?? null),

                        categoryId: categoryId ?? null,

                        matchId: matchId ?? null,
                    },
                });

                const reloaded = await tx.post.findUnique({where: {id: current.id}, ...postArgs});
                if (!reloaded) throw new Error("Failed to load Post after update.");
                return reloaded;
            });
        });
    }
}

/* ----------------------------------------------------------------------------
 * Re-exports
 * ---------------------------------------------------------------------------- */
export type {GetAllPostsParams, GetAllPostsResult} from "@/custom_models/admin/post/postModels";
