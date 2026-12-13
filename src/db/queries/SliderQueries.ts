import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllSlidersParams,
    GetAllSlidersResult,
    SaveSliderRequestModel,
} from "@/custom_models/admin/slider/sliderModels";

import {Prisma} from "@/generated/prisma/client";

/* ----------------------------------------------------------------------------
 * Prisma args & exported payload type
 * ---------------------------------------------------------------------------- */

export const sliderArgs = {
    include: {
        _count: { select: { slides: true } },
    },
} satisfies Prisma.SliderDefaultArgs;

export type SliderWithRelations = Prisma.SliderGetPayload<typeof sliderArgs>;

/* ----------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------- */

const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null): s is string =>
    typeof s === "string" && s.trim() !== "";

const normalizeKey = (key: string): string => (key ?? "").trim();

function assertValidKey(key: string): void {
    const k = normalizeKey(key);
    // allow letters, digits, dashes, underscores; must start with a letter/digit
    if (!k || k.length > 64 || !/^[a-zA-Z0-9][a-zA-Z0-9-_]*$/.test(k)) {
        throw new Error("Invalid slider key. Use 1–64 chars: letters, digits, dashes or underscores.");
    }
}

async function ensureKeyAvailable(
    tx: Prisma.TransactionClient,
    key: string,
    excludeId?: string,
): Promise<void> {
    const exists = await tx.slider.findFirst({
        where: {key, ...(excludeId ? {id: {not: excludeId}} : {})},
        select: {id: true},
    });
    if (exists) throw new Error("Slider key already exists.");
}

/* ----------------------------------------------------------------------------
 * Queries
 * ---------------------------------------------------------------------------- */

export default class SliderQueries {
    /* -------------------------------- getAll -------------------------------- */
    async getAllSliders(
        {pagination, withTotalCounts = false}: GetAllSlidersParams = {},
    ): Promise<GetAllSlidersResult<SliderWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.SliderWhereInput[] = [];

            // generalSearch: matches id (uuid) or key (contains)
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.SliderWhereInput[] = [{key: {contains: s, mode: "insensitive"}}];
                if (isValidUUID(s)) or.push({id: s});
                whereAND.push({OR: or});
            }

            // key (contains, insensitive)
            const byKey = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "key" && f.operation === "=" && typeof f.value === "string",
            );
            if (byKey && nonEmpty(byKey.value as string)) {
                whereAND.push({key: {contains: (byKey.value as string).trim(), mode: "insensitive"}});
            }

            // status: "active" | "inactive"
            const byStatus = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "status" && f.operation === "=" && typeof f.value === "string",
            );
            if (byStatus) {
                const status = (byStatus.value as string).toLowerCase();
                if (status === "active") whereAND.push({isActive: true});
                else if (status === "inactive") whereAND.push({isActive: false});
            }

            const where: Prisma.SliderWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.SliderOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "key") orderBy.push({key: s.operation});
                else if (key === "isactive") orderBy.push({isActive: s.operation});
                else if (key === "slidescount") orderBy.push({slides: {_count: s.operation}});
            }
            if (orderBy.length === 0) {
                orderBy.push({createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.slider.findMany({skip, take, where, orderBy, ...sliderArgs}),
                    prisma.slider.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.slider.findMany({skip, take, where, orderBy, ...sliderArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getSliderById(sliderId: string): Promise<SliderWithRelations | null> {
        return withPrisma(() =>
            prisma.slider.findUnique({
                where: {id: sliderId},
                ...sliderArgs,
            }),
        );
    }

    async getSliderByKey(key: string): Promise<SliderWithRelations | null> {
        return withPrisma(() =>
            prisma.slider.findUnique({
                where: {key: normalizeKey(key)},
                ...sliderArgs,
            }),
        );
    }

    /* --------------------------------- save --------------------------------- */
    async saveSlider(input: SaveSliderRequestModel): Promise<SliderWithRelations | null> {
        return withPrisma(async () => {
            const {sliderId: initialSliderId, key, name, isActive} = input;

            const keyNorm = normalizeKey(key);
            assertValidKey(keyNorm);

            const saved = await prisma.$transaction(async (tx) => {
                // Create
                if (!initialSliderId || !isValidUUID(initialSliderId)) {
                    await ensureKeyAvailable(tx, keyNorm);

                    const created = await tx.slider.create({
                        data: {
                            key: keyNorm,
                            name: asJson(name),
                            isActive: Boolean(isActive),
                        },
                    });

                    const reloaded = await tx.slider.findUnique({where: {id: created.id}, ...sliderArgs});
                    if (!reloaded) throw new Error("Failed to load slider after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.slider.findUnique({
                    where: {id: initialSliderId},
                    select: {id: true, key: true},
                });
                if (!current) throw new Error("Slider not found.");

                if (current.key !== keyNorm) {
                    await ensureKeyAvailable(tx, keyNorm, current.id);
                }

                await tx.slider.update({
                    where: {id: current.id},
                    data: {
                        key: keyNorm,
                        name: asJson(name),
                        isActive: Boolean(isActive),
                    },
                });

                const reloaded = await tx.slider.findUnique({where: {id: current.id}, ...sliderArgs});
                if (!reloaded) throw new Error("Failed to load slider after update.");
                return reloaded;
            });

            return saved;
        });
    }
}

/* ----------------------------------------------------------------------------
 * Public list param/result types (re-export convenience, optional)
 * ---------------------------------------------------------------------------- */
export type {GetAllSlidersParams, GetAllSlidersResult} from "@/custom_models/admin/slider/sliderModels";
