import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";
import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllSlidesParams,
    GetAllSlidesResult,
    SaveSlideRequestModel,
} from "@/custom_models/admin/slider/sliderModels";
import {mediaArgs} from "@/db/queries/MediaQueries";
import {Prisma, $Enums} from "@/generated/prisma/client";

/* ----------------------------------------------------------------------------
 * Prisma args & exported payload type
 * ---------------------------------------------------------------------------- */
export const slideArgs = {
    include: {
        slider: { select: { id: true, key: true } },
        // Use the same include as mediaArgs so we also get the server relation:
        imageMedia: { include: mediaArgs.include }, // <-- ensure { server: true }
        post: { select: { id: true } },
    },
} satisfies Prisma.SliderSlideDefaultArgs;

export type SliderSlideWithRelations = Prisma.SliderSlideGetPayload<typeof slideArgs>;

/* ----------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------- */
const nonEmpty = (s?: string | null): s is string =>
    typeof s === "string" && s.trim() !== "";

const parseISO = (s?: string | null): Date | null => {
    if (!nonEmpty(s)) return null;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : d;
};

const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

/**
 * Ensure sortOrder uniqueness within (sliderId, sortOrder) by shifting neighbors.
 * - On create: if desiredSort is null, append to end; else shift >= desiredSort up by 1.
 * - On move within the same slider: shift a range up/down to close/open the gap.
 * - On move to another slider: close old gap, open new slot.
 */
async function allocateSortOrderOnCreate(
    tx: Prisma.TransactionClient,
    sliderId: string,
    desiredSort?: number | null,
): Promise<number> {
    if (typeof desiredSort !== "number" || desiredSort < 0) {
        const agg = await tx.sliderSlide.aggregate({
            where: {sliderId},
            _max: {sortOrder: true},
        });
        return (agg._max.sortOrder ?? -1) + 1;
    }

    await tx.sliderSlide.updateMany({
        where: {sliderId, sortOrder: {gte: desiredSort}},
        data: {sortOrder: {increment: 1}},
    });
    return desiredSort;
}

async function allocateSortOrderOnUpdate(
    tx: Prisma.TransactionClient,
    current: { id: string; sliderId: string; sortOrder: number },
    nextSliderId: string,
    nextSort?: number | null,
): Promise<{ sliderId: string; sortOrder: number }> {
    const movingToAnotherSlider = current.sliderId !== nextSliderId;

    if (movingToAnotherSlider) {
        // Close gap in old slider
        await tx.sliderSlide.updateMany({
            where: {sliderId: current.sliderId, sortOrder: {gt: current.sortOrder}},
            data: {sortOrder: {decrement: 1}},
        });

        // Allocate in new slider
        const allocated = await allocateSortOrderOnCreate(tx, nextSliderId, nextSort ?? null);
        return {sliderId: nextSliderId, sortOrder: allocated};
    }

    // Same slider: reorder in place
    if (typeof nextSort !== "number" || nextSort < 0 || nextSort === current.sortOrder) {
        return {sliderId: current.sliderId, sortOrder: current.sortOrder};
    }

    if (nextSort < current.sortOrder) {
        // Shift up the block [nextSort .. current.sortOrder-1] by +1
        await tx.sliderSlide.updateMany({
            where: {
                sliderId: current.sliderId,
                sortOrder: {gte: nextSort, lt: current.sortOrder},
            },
            data: {sortOrder: {increment: 1}},
        });
    } else {
        // nextSort > current.sortOrder
        // Shift down the block [current.sortOrder+1 .. nextSort] by -1
        await tx.sliderSlide.updateMany({
            where: {
                sliderId: current.sliderId,
                sortOrder: {gt: current.sortOrder, lte: nextSort},
            },
            data: {sortOrder: {decrement: 1}},
        });
    }

    return {sliderId: current.sliderId, sortOrder: nextSort};
}

/* ----------------------------------------------------------------------------
 * Queries
 * ---------------------------------------------------------------------------- */

export default class SliderSlideQueries {
    /* -------------------------------- getAll -------------------------------- */
    async getAllSlides(
        {pagination, withTotalCounts = false}: GetAllSlidesParams = {},
    ): Promise<GetAllSlidesResult<SliderSlideWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.SliderSlideWhereInput[] = [];
            const now = new Date();

            // generalSearch: matches id/postId (uuid), slider.key, href, sortOrder#
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.SliderSlideWhereInput[] = [{href: {contains: s, mode: "insensitive"}}];

                if (isValidUUID(s)) {
                    or.push({id: s}, {postId: s});
                }

                const asNumber = Number(s);
                if (Number.isInteger(asNumber)) {
                    or.push({sortOrder: asNumber});
                }

                or.push({slider: {is: {key: {contains: s, mode: "insensitive"}}}});
                whereAND.push({OR: or});
            }

            // sliderId
            const bySliderId = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "sliderid" && f.operation === "=" && typeof f.value === "string",
            );
            if (bySliderId && isValidUUID(bySliderId.value as string)) {
                whereAND.push({sliderId: bySliderId.value as string});
            }

            // sliderKey (relation)
            const bySliderKey = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "sliderkey" && f.operation === "=" && typeof f.value === "string",
            );
            if (bySliderKey) {
                whereAND.push({slider: {is: {key: {equals: (bySliderKey.value as string).trim()}}}});
            }

            // actionType
            const byActionType = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "actiontype" && f.operation === "=" && typeof f.value === "string",
            );
            if (byActionType) {
                whereAND.push({actionType: byActionType.value as $Enums.SlideActionType});
            }

            // status: "active" | "inactive" (active means isActive && within date window)
            const byStatus = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "status" && f.operation === "=" && typeof f.value === "string",
            );
            if (byStatus) {
                const status = (byStatus.value as string).toLowerCase();
                if (status === "active") {
                    whereAND.push({isActive: true});
                    whereAND.push({
                        OR: [{visibleFrom: null}, {visibleFrom: {lte: now}}],
                    });
                    whereAND.push({
                        OR: [{visibleTo: null}, {visibleTo: {gte: now}}],
                    });
                } else if (status === "inactive") {
                    whereAND.push({
                        OR: [
                            {isActive: false},
                            {visibleFrom: {gt: now}},
                            {visibleTo: {lt: now}},
                        ],
                    });
                }
            }

            // href
            const byHref = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "href" && f.operation === "=" && typeof f.value === "string",
            );
            if (byHref && nonEmpty(byHref.value as string)) {
                whereAND.push({href: {contains: (byHref.value as string).trim(), mode: "insensitive"}});
            }

            // postId
            const byPostId = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "postid" && f.operation === "=" && typeof f.value === "string",
            );
            if (byPostId && isValidUUID(byPostId.value as string)) {
                whereAND.push({postId: byPostId.value as string});
            }

            // date range filters (visible window)
            const dateFrom = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "datefrom" && f.operation === "=" && typeof f.value === "string",
            );
            if (dateFrom) {
                const d = parseISO(dateFrom.value as string);
                if (d) whereAND.push({visibleFrom: {gte: d}});
            }

            const dateTo = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "dateto" && f.operation === "=" && typeof f.value === "string",
            );
            if (dateTo) {
                const d = parseISO(dateTo.value as string);
                if (d) whereAND.push({visibleTo: {lte: d}});
            }

            const where: Prisma.SliderSlideWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy (allowlist)
            const orderBy: Prisma.SliderSlideOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "sortorder") orderBy.push({sortOrder: s.operation});
                else if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "visiblefrom") orderBy.push({visibleFrom: s.operation});
                else if (key === "visibleto") orderBy.push({visibleTo: s.operation});
                else if (key === "isactive") orderBy.push({isActive: s.operation});
            }
            if (orderBy.length === 0) {
                orderBy.push({sortOrder: "asc"}, {createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.sliderSlide.findMany({skip, take, where, orderBy, ...slideArgs}),
                    prisma.sliderSlide.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.sliderSlide.findMany({skip, take, where, orderBy, ...slideArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getSlideById(slideId: string): Promise<SliderSlideWithRelations | null> {
        return withPrisma(async () =>
            prisma.sliderSlide.findUnique({
                where: {id: slideId},
                ...slideArgs,
            }),
        );
    }

    /* --------------------------------- save --------------------------------- */

    /* --------------------------------- save --------------------------------- */
    async saveSlide(input: SaveSlideRequestModel): Promise<SliderSlideWithRelations | null> {
        return withPrisma(async () => {
            const {
                slideId: initialSlideId,

                sliderId,

                sortOrder,
                isActive,

                visibleFrom,
                visibleTo,

                imageMediaId,
                imageUrl,

                title,
                highlight,
                actionLabel,

                actionType,
                postId,
                href,
                openInNewTab,

                throughDate,
            } = input;

            // Basic validations
            if (!isValidUUID(sliderId)) throw new Error("Invalid sliderId.");
            const slider = await prisma.slider.findUnique({where: {id: sliderId}, select: {id: true}});
            if (!slider) throw new Error("Slider not found.");

            // Prefer media over direct URL if both provided
            const imageMediaIdNorm = nonEmpty(imageMediaId) ? imageMediaId.trim() : null;
            const imageUrlNorm = imageMediaIdNorm
                ? null
                : (nonEmpty(imageUrl) ? imageUrl.trim() : null);

            if (imageMediaIdNorm) {
                const mediaExists = await prisma.media.findUnique({
                    where: {id: imageMediaIdNorm},
                    select: {id: true},
                });
                if (!mediaExists) throw new Error("Invalid imageMediaId: media not found.");
            }

            // Action validation (compare against Prisma enum constants to avoid TS2367)
            const at: $Enums.SlideActionType =
                (actionType ?? $Enums.SlideActionType.NONE) as $Enums.SlideActionType;

            if (at === $Enums.SlideActionType.POST) {
                if (!isValidUUID(postId ?? "")) throw new Error("POST requires a valid postId.");
                const postExists = await prisma.post.findUnique({
                    where: {id: postId as string},
                    select: {id: true},
                });
                if (!postExists) throw new Error("Post not found.");
                // href is ignored here
            } else if (at === $Enums.SlideActionType.URL) {
                if (!nonEmpty(href)) throw new Error("URL requires a non-empty href.");
            }

            const vFrom = parseISO(visibleFrom);
            const vTo = parseISO(visibleTo);
            const thr = parseISO(throughDate);

            // Transaction to guarantee sortOrder integrity
            const saved = await prisma.$transaction(async (tx) => {
                // Create
                if (!initialSlideId || !isValidUUID(initialSlideId)) {
                    const allocatedSort = await allocateSortOrderOnCreate(tx, sliderId, sortOrder ?? null);

                    const created = await tx.sliderSlide.create({
                        data: {
                            sliderId,
                            sortOrder: allocatedSort,
                            isActive: Boolean(isActive),

                            visibleFrom: vFrom,
                            visibleTo: vTo,

                            imageMediaId: imageMediaIdNorm,
                            imageUrl: imageUrlNorm,

                            title: asJson(title),
                            highlight: asJson(highlight),
                            actionLabel: asJson(actionLabel),

                            actionType: at,
                            postId: at === $Enums.SlideActionType.POST ? (postId ?? null) : null,
                            href: at === $Enums.SlideActionType.URL ? (href ?? null) : null,
                            openInNewTab: Boolean(openInNewTab),

                            throughDate: thr,
                        },
                    });

                    const reloaded = await tx.sliderSlide.findUnique({where: {id: created.id}, ...slideArgs});
                    if (!reloaded) throw new Error("Failed to load slide after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.sliderSlide.findUnique({
                    where: {id: initialSlideId},
                    select: {id: true, sliderId: true, sortOrder: true},
                });
                if (!current) throw new Error("Slide not found.");

                const {sliderId: finalSliderId, sortOrder: finalSortOrder} =
                    await allocateSortOrderOnUpdate(tx, current, sliderId, sortOrder ?? null);

                await tx.sliderSlide.update({
                    where: {id: current.id},
                    data: {
                        sliderId: finalSliderId,
                        sortOrder: finalSortOrder,
                        isActive: Boolean(isActive),

                        visibleFrom: vFrom,
                        visibleTo: vTo,

                        imageMediaId: imageMediaIdNorm,
                        imageUrl: imageUrlNorm,

                        title: asJson(title),
                        highlight: asJson(highlight),
                        actionLabel: asJson(actionLabel),

                        actionType: at,
                        postId: at === $Enums.SlideActionType.POST ? (postId ?? null) : null,
                        href: at === $Enums.SlideActionType.URL ? (href ?? null) : null,
                        openInNewTab: Boolean(openInNewTab),

                        throughDate: thr,
                    },
                });

                const reloaded = await tx.sliderSlide.findUnique({where: {id: current.id}, ...slideArgs});
                if (!reloaded) throw new Error("Failed to load slide after update.");
                return reloaded;
            });

            return saved;
        });
    }

}

/* ----------------------------------------------------------------------------
 * Public list param/result types (re-export convenience, optional)
 * ---------------------------------------------------------------------------- */

export type {GetAllSlidesParams, GetAllSlidesResult} from "@/custom_models/admin/slider/sliderModels";
