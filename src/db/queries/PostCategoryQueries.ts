import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllPostCategoriesParams,
    GetAllPostCategoriesResult,
    SavePostCategoryRequestModel,
} from "@/custom_models/admin/postCategory/postCategoryModels";

import {Prisma} from "@/generated/prisma/client";

/* ----------------------------------------------------------------------------
 * Prisma args & exported payload type
 * ---------------------------------------------------------------------------- */

export const postCategoryArgs = {
    include: {
        _count: { select: { posts: true } },
    },
} satisfies Prisma.PostCategoryDefaultArgs;

export type PostCategoryWithRelations = Prisma.PostCategoryGetPayload<typeof postCategoryArgs>;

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
        throw new Error("Invalid category key. Use 1–64 chars: letters, digits, dashes or underscores.");
    }
}

async function ensureKeyAvailable(
    tx: Prisma.TransactionClient,
    key: string,
    excludeId?: string,
): Promise<void> {
    const exists = await tx.postCategory.findFirst({
        where: {key, ...(excludeId ? {id: {not: excludeId}} : {})},
        select: {id: true},
    });
    if (exists) throw new Error("PostCategory key already exists.");
}

/* ----------------------------------------------------------------------------
 * Queries
 * ---------------------------------------------------------------------------- */

export default class PostCategoryQueries {
    /* -------------------------------- getAll -------------------------------- */
    async getAllPostCategories(
        {pagination, withTotalCounts = false}: GetAllPostCategoriesParams = {},
    ): Promise<GetAllPostCategoriesResult<PostCategoryWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.PostCategoryWhereInput[] = [];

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
                const or: Prisma.PostCategoryWhereInput[] = [{key: {contains: s, mode: "insensitive"}}];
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

            const where: Prisma.PostCategoryWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.PostCategoryOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "key") orderBy.push({key: s.operation});
                else if (key === "postscount") orderBy.push({posts: {_count: s.operation}});
            }
            if (orderBy.length === 0) {
                orderBy.push({createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.postCategory.findMany({skip, take, where, orderBy, ...postCategoryArgs}),
                    prisma.postCategory.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.postCategory.findMany({skip, take, where, orderBy, ...postCategoryArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getPostCategoryById(categoryId: string): Promise<PostCategoryWithRelations | null> {
        return withPrisma(() =>
            prisma.postCategory.findUnique({
                where: {id: categoryId},
                ...postCategoryArgs,
            }),
        );
    }

    async getPostCategoryByKey(key: string): Promise<PostCategoryWithRelations | null> {
        return withPrisma(() =>
            prisma.postCategory.findUnique({
                where: {key: normalizeKey(key)},
                ...postCategoryArgs,
            }),
        );
    }

    /* --------------------------------- save --------------------------------- */
    /**
     * Create/Update PostCategory.
     * For CREATE, you MUST pass a valid `createdByUserId`.
     * For UPDATE, `createdByUserId` is ignored and not changed.
     */
    async savePostCategory(
        input: SavePostCategoryRequestModel,
        createdByUserId?: string | null,
    ): Promise<PostCategoryWithRelations | null> {
        return withPrisma(async () => {
            const {categoryId: initialCategoryId, key, name, description} = input;

            const keyNorm = normalizeKey(key);
            assertValidKey(keyNorm);

            const saved = await prisma.$transaction(async (tx) => {
                // Create
                if (!initialCategoryId || !isValidUUID(initialCategoryId)) {
                    if (!createdByUserId || !isValidUUID(createdByUserId)) {
                        throw new Error("Missing or invalid createdByUserId for PostCategory creation.");
                    }

                    await ensureKeyAvailable(tx, keyNorm);

                    const created = await tx.postCategory.create({
                        data: {
                            key: keyNorm,
                            name: asJson(name),
                            description: asJson(description),
                            createdByUserId: createdByUserId,
                        },
                    });

                    const reloaded = await tx.postCategory.findUnique({where: {id: created.id}, ...postCategoryArgs});
                    if (!reloaded) throw new Error("Failed to load PostCategory after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.postCategory.findUnique({
                    where: {id: initialCategoryId},
                    select: {id: true, key: true},
                });
                if (!current) throw new Error("PostCategory not found.");

                if (current.key !== keyNorm) {
                    await ensureKeyAvailable(tx, keyNorm, current.id);
                }

                await tx.postCategory.update({
                    where: {id: current.id},
                    data: {
                        key: keyNorm,
                        name: asJson(name),
                        description: asJson(description),
                    },
                });

                const reloaded = await tx.postCategory.findUnique({where: {id: current.id}, ...postCategoryArgs});
                if (!reloaded) throw new Error("Failed to load PostCategory after update.");
                return reloaded;
            });

            return saved;
        });
    }
}

/* ----------------------------------------------------------------------------
 * Public list param/result types (re-export convenience, optional)
 * ---------------------------------------------------------------------------- */
export type {
    GetAllPostCategoriesParams,
    GetAllPostCategoriesResult,
} from "@/custom_models/admin/postCategory/postCategoryModels";
