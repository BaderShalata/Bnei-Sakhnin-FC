import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllTeamsParams,
    GetAllTeamsResult,
    SaveTeamRequestModel,
} from "@/custom_models/admin/team/teamModels";

import {Prisma} from "@/generated/prisma/client";
import {mediaArgs} from "@/db/queries/MediaQueries";

/* -------------------------------- Includes -------------------------------- */
export const teamArgs = {
    include: {
        logoMedia: { include: mediaArgs.include },
        homeStadium: true,
        currentLeague: true,
    },
} satisfies Prisma.TeamDefaultArgs;

export type TeamWithRelations = Prisma.TeamGetPayload<typeof teamArgs>;

/* --------------------------------- Helpers -------------------------------- */
const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

function toIntOrNull(v?: number | string | null): number | null {
    if (v === null || v === undefined || v === "") return null;
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : null;
}

function normColor(v?: string | null): string | null {
    if (!v) return null;
    const s = v.trim();
    if (!s) return null;
    return s.toUpperCase();
}

const strOrNull = (v?: string | null): string | null =>
    typeof v === "string" && v.trim() !== "" ? v : null;

/** Safely get a trimmed string or null from unknown/union values */
function getTrimmedString(v: unknown): string | null {
    if (typeof v !== "string") return null;
    const s = v.trim();
    return s.length ? s : null;
}

/* ---------------------------------- CRUD ---------------------------------- */
export default class TeamQueries {
    /* ------------------------------ getAll (list) ----------------------------- */
    async getAllTeams({
                          pagination,
                          withTotalCounts = false,
                      }: GetAllTeamsParams = {}): Promise<GetAllTeamsResult<TeamWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);
            const whereAND: Prisma.TeamWhereInput[] = [];

            // generalSearch: id (uuid) | optaId (contains) | externalNumericId (=)
            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.TeamWhereInput[] = [{optaId: {contains: s, mode: "insensitive"}}];
                if (isValidUUID(s)) or.push({id: s});
                const n = Number(s);
                if (Number.isFinite(n)) or.push({externalNumericId: Math.trunc(n)});
                whereAND.push({OR: or});
            }

            // currentLeagueId
            {
                const byLeague = pagination?.filters?.find(
                    (f) => f.field.toLowerCase() === "currentleagueid" && f.operation === "=",
                );
                const v = getTrimmedString(byLeague?.value);
                if (v) whereAND.push({currentLeagueId: v});
            }

            // homeStadiumId
            {
                const byStadium = pagination?.filters?.find(
                    (f) => f.field.toLowerCase() === "homestadiumid" && f.operation === "=",
                );
                const v = getTrimmedString(byStadium?.value);
                if (v) whereAND.push({homeStadiumId: v});
            }

            const where: Prisma.TeamWhereInput = whereAND.length ? {AND: whereAND} : {};

            // orderBy allowlist
            const orderBy: Prisma.TeamOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "currentleagueid") orderBy.push({currentLeagueId: s.operation});
                else if (key === "homestadiumid") orderBy.push({homeStadiumId: s.operation});
                // name is JSON; skip direct sort
            }
            if (orderBy.length === 0) orderBy.push({createdAt: "desc"});

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.team.findMany({skip, take, where, orderBy, ...teamArgs}),
                    prisma.team.count({where}),
                ]);
                return {data, totalCount};
            }
            const data = await prisma.team.findMany({skip, take, where, orderBy, ...teamArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getTeamById(teamId: string): Promise<TeamWithRelations | null> {
        return withPrisma(() =>
            prisma.team.findUnique({where: {id: teamId}, ...teamArgs}),
        );
    }

    async getByExternalNumericId(externalNumericId: number): Promise<TeamWithRelations | null> {
        return withPrisma(() =>
            prisma.team.findUnique({where: {externalNumericId}, ...teamArgs}),
        );
    }

    /* --------------------------------- save --------------------------------- */
    async saveTeam(input: SaveTeamRequestModel): Promise<TeamWithRelations | null> {
        return withPrisma(async () => {
            const {
                teamId: initialId,

                name, fullName, sponsorName, coachName,

                primaryColor, secondaryColor, goalieColor, playerColor,

                logoMediaId, logoUrl, coverImgUrl,

                homeStadiumId, currentLeagueId,

                externalNumericId, mongoObjectId, optaId,
            } = input;

            const saved = await prisma.$transaction(async (tx) => {
                // Create
                if (!initialId || !isValidUUID(initialId)) {
                    const created = await tx.team.create({
                        data: {
                            name: asJson(name),
                            fullName: asJson(fullName),
                            sponsorName: asJson(sponsorName),
                            coachName: asJson(coachName),

                            primaryColor: normColor(primaryColor),
                            secondaryColor: normColor(secondaryColor),
                            goalieColor: normColor(goalieColor),
                            playerColor: normColor(playerColor),

                            logoMediaId: logoMediaId ?? null,
                            logoUrl: logoUrl ?? null,
                            coverImgUrl: coverImgUrl ?? null,

                            homeStadiumId: homeStadiumId ?? null,
                            currentLeagueId: currentLeagueId ?? null,

                            externalNumericId: toIntOrNull(externalNumericId as number | string | null),
                            mongoObjectId: strOrNull(mongoObjectId),
                            optaId: strOrNull(optaId),
                        },
                    });

                    const reloaded = await tx.team.findUnique({where: {id: created.id}, ...teamArgs});
                    if (!reloaded) throw new Error("Failed to load Team after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.team.findUnique({
                    where: {id: initialId},
                    select: {id: true},
                });
                if (!current) throw new Error("Team not found.");

                await tx.team.update({
                    where: {id: current.id},
                    data: {
                        name: asJson(name),
                        fullName: asJson(fullName),
                        sponsorName: asJson(sponsorName),
                        coachName: asJson(coachName),

                        primaryColor: normColor(primaryColor),
                        secondaryColor: normColor(secondaryColor),
                        goalieColor: normColor(goalieColor),
                        playerColor: normColor(playerColor),

                        logoMediaId: logoMediaId ?? null,
                        logoUrl: logoUrl ?? null,
                        coverImgUrl: coverImgUrl ?? null,

                        homeStadiumId: homeStadiumId ?? null,
                        currentLeagueId: currentLeagueId ?? null,

                        externalNumericId: toIntOrNull(externalNumericId as number | string | null),
                        mongoObjectId: strOrNull(mongoObjectId),
                        optaId: strOrNull(optaId),
                    },
                });

                const reloaded = await tx.team.findUnique({where: {id: current.id}, ...teamArgs});
                if (!reloaded) throw new Error("Failed to load Team after update.");
                return reloaded;
            });

            return saved;
        });
    }
}

export type {
    GetAllTeamsParams,
    GetAllTeamsResult,
} from "@/custom_models/admin/team/teamModels";
