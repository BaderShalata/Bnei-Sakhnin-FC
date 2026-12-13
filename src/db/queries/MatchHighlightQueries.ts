import {normalizeFacebookVideoUrl} from "@/custom_utils/facebookVideo";
import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllMatchHighlightsParams,
    GetAllMatchHighlightsResult,
    SaveMatchHighlightRequestModel,
} from "@/custom_models/admin/matchHighlight/matchHighlightModels";

import {Prisma, $Enums} from "@/generated/prisma/client";

/* -------------------------------- Includes -------------------------------- */
export const matchHighlightArgs = {
    include: {
        coverMedia: { include: { server: true } },
        videoMedia: { include: { server: true } },
        category: true,
        post: { select: { id: true, title: true } },
    },
} satisfies Prisma.MatchHighlightDefaultArgs;

export type MatchHighlightWithRelations = Prisma.MatchHighlightGetPayload<typeof matchHighlightArgs>;

/* --------------------------------- Helpers -------------------------------- */
const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null): s is string => typeof s === "string" && s.trim() !== "";

const normalizeSlugKey = (key: string | null | undefined): string | null => {
    const k = (key ?? "").trim();
    return k.length ? k : null;
};

function assertValidSlugKey(slugKey: string): void {
    const k = slugKey.trim();
    if (!k || k.length > 160 || !/^[A-Za-z0-9][A-Za-z0-9-_]*$/.test(k)) {
        throw new Error("Invalid slugKey. Use 1–160 chars: letters, digits, dashes or underscores.");
    }
}

async function ensureSlugKeyAvailable(
    tx: Prisma.TransactionClient,
    slugKey: string,
    excludeId?: string,
): Promise<void> {
    const exists = await tx.matchHighlight.findFirst({
        where: {slugKey, ...(excludeId ? {id: {not: excludeId}} : {})},
        select: {id: true},
    });
    if (exists) throw new Error("MatchHighlight slugKey already exists.");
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

/* ---------------------------------- CRUD ---------------------------------- */
export default class MatchHighlightQueries {
    /* ------------------------------ getAll (list) ----------------------------- */
    async getAllMatchHighlights(
        {pagination, withTotalCounts = false}: GetAllMatchHighlightsParams = {},
    ): Promise<GetAllMatchHighlightsResult<MatchHighlightWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.MatchHighlightWhereInput[] = [];

            // generalSearch: id(uuid) or slugKey (contains)
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.MatchHighlightWhereInput[] = [{slugKey: {contains: s, mode: "insensitive"}}];
                if (isValidUUID(s)) or.push({id: s});
                whereAND.push({OR: or});
            }

            // visibility
            const byVisibility = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "visibility" && f.operation === "=" && typeof f.value === "string",
            );
            if (byVisibility && nonEmpty(byVisibility.value as string)) {
                whereAND.push({visibility: byVisibility.value as $Enums.Visibility});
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

            // videoSource
            const byVideoSource = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "videosource" && f.operation === "=" && typeof f.value === "string",
            );
            if (byVideoSource && nonEmpty(byVideoSource.value as string)) {
                whereAND.push({videoSource: byVideoSource.value as $Enums.HighlightVideoSource});
            }

            const where: Prisma.MatchHighlightWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.MatchHighlightOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "publisheddat" || key === "publishedat") orderBy.push({publishedAt: s.operation});
                else if (key === "eventdate") orderBy.push({eventDate: s.operation});
                else if (key === "isfeatured") orderBy.push({isFeatured: s.operation});
                else if (key === "pinnedorder") orderBy.push({pinnedOrder: s.operation});
                else if (key === "viewscount") orderBy.push({viewsCount: s.operation});
            }
            if (orderBy.length === 0) {
                orderBy.push({createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.matchHighlight.findMany({skip, take, where, orderBy, ...matchHighlightArgs}),
                    prisma.matchHighlight.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.matchHighlight.findMany({skip, take, where, orderBy, ...matchHighlightArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getMatchHighlightById(highlightId: string): Promise<MatchHighlightWithRelations | null> {
        return withPrisma(() =>
            prisma.matchHighlight.findUnique({
                where: {id: highlightId},
                ...matchHighlightArgs,
            }),
        );
    }

    async getMatchHighlightBySlugKey(slugKey: string): Promise<MatchHighlightWithRelations | null> {
        return withPrisma(() =>
            prisma.matchHighlight.findUnique({
                where: {slugKey: slugKey.trim()},
                ...matchHighlightArgs,
            }),
        );
    }

    /* --------------------------------- save --------------------------------- */
    async saveMatchHighlight(input: SaveMatchHighlightRequestModel): Promise<MatchHighlightWithRelations | null> {
        return withPrisma(async () => {
            const {
                highlightId: initialId,

                title,
                highlight,
                slug,
                slugKey,

                visibility,
                isFeatured,
                pinnedOrder,

                coverMediaId,

                videoSource,
                youtubeUrl,
                videoMediaId,

                eventDate,
                publishedAt,
                durationSeconds,

                postId,
            } = input;

            const facebookUrl = input.videoSource === "FACEBOOK" ? normalizeFacebookVideoUrl(input.facebookUrl) : null;
            if (input.videoSource === "FACEBOOK" && !facebookUrl) throw new Error("Invalid Facebook video URL");
            const slugKeyNorm = normalizeSlugKey(slugKey ?? null);
            if (slugKeyNorm) assertValidSlugKey(slugKeyNorm);

            const saved = await prisma.$transaction(async (tx) => {
                // Create
                if (!initialId || !isValidUUID(initialId)) {
                    if (slugKeyNorm) await ensureSlugKeyAvailable(tx, slugKeyNorm);

                    const created = await tx.matchHighlight.create({
                        data: {
                            title: asJson(title),
                            highlight: asJson(highlight),
                            slug: asJson(slug),
                            slugKey: slugKeyNorm,

                            visibility: visibility as $Enums.Visibility,
                            isFeatured: Boolean(isFeatured),
                            pinnedOrder: toIntOrNull(pinnedOrder),

                            coverMediaId: coverMediaId ?? null,

                            videoSource: videoSource as $Enums.HighlightVideoSource,
                            youtubeUrl: videoSource === "YOUTUBE" ? youtubeUrl ?? null : null,
                            facebookUrl,
                            categoryId: input.categoryId || null,
                            videoMediaId: videoSource === "MEDIA" ? videoMediaId ?? null : null,

                            eventDate: toDateOrNull(eventDate ?? null),
                            publishedAt: toDateOrNull(publishedAt ?? null),
                            durationSeconds: toIntOrNull(durationSeconds as number | string | null),

                            postId: postId ?? null,
                        },
                    });

                    const reloaded = await tx.matchHighlight.findUnique({where: {id: created.id}, ...matchHighlightArgs});
                    if (!reloaded) throw new Error("Failed to load MatchHighlight after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.matchHighlight.findUnique({
                    where: {id: initialId},
                    select: {id: true, slugKey: true},
                });
                if (!current) throw new Error("MatchHighlight not found.");

                if (slugKeyNorm && current.slugKey !== slugKeyNorm) {
                    await ensureSlugKeyAvailable(tx, slugKeyNorm, current.id);
                }

                await tx.matchHighlight.update({
                    where: {id: current.id},
                    data: {
                        title: asJson(title),
                        highlight: asJson(highlight),
                        slug: asJson(slug),
                        slugKey: slugKeyNorm,

                        visibility: visibility as $Enums.Visibility,
                        isFeatured: Boolean(isFeatured),
                        pinnedOrder: toIntOrNull(pinnedOrder),

                        coverMediaId: coverMediaId ?? null,

                        videoSource: videoSource as $Enums.HighlightVideoSource,
                        youtubeUrl: videoSource === "YOUTUBE" ? youtubeUrl ?? null : null,
                            facebookUrl,
                            categoryId: input.categoryId || null,
                        videoMediaId: videoSource === "MEDIA" ? videoMediaId ?? null : null,

                        eventDate: toDateOrNull(eventDate ?? null),
                        publishedAt: toDateOrNull(publishedAt ?? null),
                        durationSeconds: toIntOrNull(durationSeconds as number | string | null),

                        postId: postId ?? null,
                    },
                });

                const reloaded = await tx.matchHighlight.findUnique({where: {id: current.id}, ...matchHighlightArgs});
                if (!reloaded) throw new Error("Failed to load MatchHighlight after update.");
                return reloaded;
            });

            return saved;
        });
    }
}

export type {
    GetAllMatchHighlightsParams,
    GetAllMatchHighlightsResult,
} from "@/custom_models/admin/matchHighlight/matchHighlightModels";
