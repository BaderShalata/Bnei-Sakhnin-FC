import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllStadiumsParams,
    GetAllStadiumsResult,
    SaveStadiumRequestModel,
} from "@/custom_models/admin/stadium/stadiumModels";
import {Prisma} from "@/generated/prisma/client";

/* -------------------------------------------------------------------------- */
/* Prisma args & payload types                                                 */
/* -------------------------------------------------------------------------- */

export const stadiumArgs = {
    include: {
        _count: { select: { teamsAsHome: true, matchs: true } },
    },
} satisfies Prisma.StadiumDefaultArgs;

export type StadiumWithRelations = Prisma.StadiumGetPayload<typeof stadiumArgs>;

/* -------------------------------------------------------------------------- */
/* Domain errors (typed)                                                       */

/* -------------------------------------------------------------------------- */

export class ManualCreateForbiddenError extends Error {
    readonly code = "MANUAL_CREATE_FORBIDDEN" as const;

    constructor() {
        super("manualCreationNotAllowedForStadium");
        Object.setPrototypeOf(this, ManualCreateForbiddenError.prototype);
    }
}

export class ResourceNotFoundError extends Error {
    readonly code = "NOT_FOUND" as const;

    constructor(message = "Stadium not found.") {
        super(message);
        Object.setPrototypeOf(this, ResourceNotFoundError.prototype);
    }
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

const nonEmpty = (s?: string | null): s is string => typeof s === "string" && s.trim() !== "";
const isHex24 = (s: string): boolean => /^[0-9a-fA-F]{24}$/.test(s.trim());

const jsonStringContainsCI = (
    lang: "eng" | "ara" | "heb",
    value: string
): Prisma.StadiumWhereInput => ({
    name: {
        path: [lang],
        string_contains: value,
        mode: "insensitive",
    } satisfies Prisma.JsonFilter,
});

/* -------------------------------------------------------------------------- */
/* Exported query class                                                        */
/* -------------------------------------------------------------------------- */

export default class StadiumQueries {
    /* -------------------------------- getAll -------------------------------- */
    async getAllStadiums(
        {pagination, withTotalCounts = false}: GetAllStadiumsParams = {}
    ): Promise<GetAllStadiumsResult<StadiumWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.StadiumWhereInput[] = [];

            // generalSearch: number -> externalNumericId, 24-hex -> mongoObjectId, string -> name.eng/ara/heb
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== ""
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.StadiumWhereInput[] = [];

                const asNumber = Number(s);
                if (Number.isInteger(asNumber)) or.push({externalNumericId: asNumber});
                if (isHex24(s)) or.push({mongoObjectId: s});

                or.push(
                    jsonStringContainsCI("eng", s),
                    jsonStringContainsCI("ara", s),
                    jsonStringContainsCI("heb", s)
                );

                whereAND.push({OR: or});
            }

            // externalNumericId filter
            const byExt = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "externalnumericid" && f.operation === "="
            );
            if (byExt && typeof byExt.value === "number") {
                whereAND.push({externalNumericId: byExt.value as number});
            }

            // mongoObjectId filter
            const byMongo = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "mongoobjectid" && f.operation === "="
            );
            if (byMongo && nonEmpty(byMongo.value as string)) {
                whereAND.push({mongoObjectId: (byMongo.value as string).trim()});
            }

            const where: Prisma.StadiumWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.StadiumOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "externalnumericid") orderBy.push({externalNumericId: s.operation});
                else if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
            }
            if (orderBy.length === 0) {
                orderBy.push({externalNumericId: "asc"}, {createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.stadium.findMany({skip, take, where, orderBy, ...stadiumArgs}),
                    prisma.stadium.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.stadium.findMany({skip, take, where, orderBy, ...stadiumArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getStadiumById(stadiumId: string): Promise<StadiumWithRelations | null> {
        return withPrisma(async () =>
            prisma.stadium.findUnique({
                where: {id: stadiumId},
                ...stadiumArgs,
            })
        );
    }

    /* --------------------------------- save --------------------------------- */
    /**
     * Admin save: update `name` only.
     * Manual creation is forbidden (must come from external API).
     * `externalNumericId` and `mongoObjectId` are never modified here.
     */
    async saveStadium(input: SaveStadiumRequestModel): Promise<StadiumWithRelations | null> {
        return withPrisma(async () => {
            const {stadiumId, name} = input;

            if (!nonEmpty(stadiumId)) {
                throw new ManualCreateForbiddenError();
            }

            const exists = await prisma.stadium.findUnique({
                where: {id: stadiumId},
                select: {id: true},
            });
            if (!exists) {
                throw new ResourceNotFoundError();
            }

            await prisma.stadium.update({
                where: {id: stadiumId},
                data: {
                    name: name as Prisma.InputJsonValue,
                },
            });

            const reloaded = await prisma.stadium.findUnique({where: {id: stadiumId}, ...stadiumArgs});
            if (!reloaded) throw new ResourceNotFoundError("Failed to load stadium after update.");
            return reloaded;
        });
    }
}

/* -------------------------------------------------------------------------- */
/* Re-exports (optional, convenience)                                          */
/* -------------------------------------------------------------------------- */
export type {
    GetAllStadiumsParams,
    GetAllStadiumsResult,
} from "@/custom_models/admin/stadium/stadiumModels";
