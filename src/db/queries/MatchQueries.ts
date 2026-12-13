import prisma from "@/custom_utils/prisma";
import {Prisma, MatchStageType, MatchStatusType} from "@/generated/prisma/client";
import type {SelectOptionModel} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import {getStringFromPrismaJson} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {getInputLanguages} from "@nextjs-shared/shared";

/* ---------------- Types ---------------- */

export type MatchSortKey = "date_desc" | "date_asc" | "round_asc" | "round_desc";
export type MatchStatusFilter = "ALL" | "UPCOMING" | "LIVE" | "FINISHED";

export interface MatchListFilters {
    leagueExternalId?: number;
    includeManualCompetitions?: boolean;
    seasonCode?: string;
    stage?: MatchStageType;
    status?: MatchStatusFilter;
    teamUuid?: string;
    month?: string; // "YYYY-MM"
    search?: string;
}

export interface MatchListPaging {
    page: number;
    pageSize: number;
}

export interface MatchListItem {
    id: string;
    externalNumericId: number;
    dateUtc: string | null;
    localDate: string | null;
    localHour: string | null;
    status: MatchStatusType;
    roundNumber: number | null;
    stage: MatchStageType;
    league: {
        id: string;
        name: MultiLangValue | null;
        externalNumericId: number;
    };
    stadiumName?: MultiLangValue | null;
    seasonCode: string;
    home: {
        id: string;
        name: MultiLangValue | null;
        logoUrl: string | null;
        score: number | null;
    };
    away: {
        id: string;
        name: MultiLangValue | null;
        logoUrl: string | null;
        score: number | null;
    };
}

export interface MatchListResult {
    data: ReadonlyArray<MatchListItem>;
    totalCount: number;
}

export interface TeamOption {
    id: string;
    name: MultiLangValue | null;
    logoUrl: string | null;
}

export interface MatchLookupArgs {
    byId?: string | null;
    q?: string | null;
    page: number;
    pageSize: number;
    dateFrom?: Date | null;
    dateTo?: Date | null;
}

export interface MatchLookupResult {
    data: ReadonlyArray<SelectOptionModel>;
    page: number;
    pageSize: number;
    totalCount: number;
}

/* -------------- Helpers -------------- */

const mq = new MediaQueries();

const teamLogoUrl = (team: {
    logoUrl: string | null;
    logoMedia: MediaWithRelations | null;
}): string | null => {
    const byUrl = (team.logoUrl ?? "").trim();
    if (byUrl) return byUrl;
    return team.logoMedia ? mq.generateFullUrl(team.logoMedia) : null;
};

const monthRange = (ym: string): { start: Date; end: Date } | null => {
    const m = ym.match(/^(\d{4})-(\d{2})$/);
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]);
    if (!Number.isFinite(y) || !Number.isFinite(mo)) return null;
    const start = new Date(Date.UTC(y, mo - 1, 1, 0, 0, 0));
    const end = new Date(Date.UTC(y, mo, 1, 0, 0, 0));
    return {start, end};
};

/** Parse last dd.MM.yy occurrence from a string and return YYYY-MM */
const lastLocalMonthKey = (s: string | null): string | null => {
    if (!s) return null;
    const re = /(\d{2})\.(\d{2})\.(\d{2})/g;
    let m: RegExpExecArray | null;
    let last: RegExpExecArray | null = null;
    while ((m = re.exec(s)) !== null) last = m;
    if (!last) return null;
    const yy = Number(last[3]);
    const month = last[2];
    return `${2000 + yy}-${month}`;
};

/** Build where from filters (prefers dateUtc for month filtering) */
function buildWhere(filters: MatchListFilters): Prisma.MatchWhereInput {
    const {
        leagueExternalId,
        includeManualCompetitions,
        seasonCode,
        stage,
        status = "ALL",
        teamUuid,
        month,
        search,
    } = filters;

    const whereAND: Prisma.MatchWhereInput[] = [];

    if (typeof leagueExternalId === "number") {
        const requestedLeague = {league: {externalNumericId: leagueExternalId}};
        whereAND.push(includeManualCompetitions
            ? {OR: [requestedLeague, {league: {externalNumericId: {lt: 0}}}]}
            : requestedLeague);
    }
    if (seasonCode) {
        whereAND.push({season: {code: seasonCode}});
    }
    if (stage) {
        whereAND.push({stage});
    }

    // Keep provider fixtures whose kickoff is known even before a status is assigned.
    whereAND.push({OR: [
        {status: {not: MatchStatusType.UNKNOWN}},
        {status: MatchStatusType.UNKNOWN, dateUtc: {gte: new Date()}},
    ]});

    // Status filter
    if (status === "UPCOMING") {
        const now = new Date();
        whereAND.push({
            OR: [
                {status: MatchStatusType.LIVE},
                {
                    AND: [
                        {status: {in: [MatchStatusType.SCHEDULED, MatchStatusType.UNKNOWN]}},
                        {OR: [{dateUtc: {gte: now}}, {dateUtc: null}]},
                    ],
                },
            ],
        });
    } else if (status === "LIVE") {
        whereAND.push({status: MatchStatusType.LIVE});
    } else if (status === "FINISHED") {
        whereAND.push({status: MatchStatusType.FINISHED});
    }

    // Team filter (home or away)
    if (teamUuid) {
        whereAND.push({OR: [{homeTeamId: teamUuid}, {awayTeamId: teamUuid}]});
    }

    // Month filter (prefer dateUtc; fallback to localDate token if dateUtc null)
    if (month) {
        const rng = monthRange(month);
        if (rng) {
            const [y, m] = month.split("-").map(Number);
            const yy = String(y).slice(-2).padStart(2, "0");
            const mm = String(m).padStart(2, "0");
            const token = `.${mm}.${yy}`;
            whereAND.push({
                OR: [
                    {dateUtc: {gte: rng.start, lt: rng.end}},
                    {AND: [{dateUtc: null}, {localDate: {contains: token}}]},
                ],
            });
        }
    }

    // Simple textual search (team names JSON contains)
    if (search && search.trim().length > 0) {
        const q = search.trim();
        const nameFilter: Prisma.JsonFilter = {path: [], string_contains: q};
        whereAND.push({
            OR: [{homeTeam: {name: nameFilter}}, {awayTeam: {name: nameFilter}}],
        });
    }

    return whereAND.length ? {AND: whereAND} : {};
}

/** Build where for matches lookup used by admin post management and lookup API */
function buildLookupWhere(args: MatchLookupArgs): Prisma.MatchWhereInput {
    const { byId, q, dateFrom, dateTo } = args;

    const whereAND: Prisma.MatchWhereInput[] = [];

    if (byId) {
        whereAND.push({ id: byId });
        return { AND: whereAND };
    }

    if (q && q.trim().length > 0) {
        const query = q.trim();
        const maybeNum = Number(query);
        const or: Prisma.MatchWhereInput[] = [];

        // Numeric search (externalNumericId)
        if (Number.isFinite(maybeNum)) {
            or.push({ externalNumericId: Math.trunc(maybeNum) });
        }

        // Opta ID search
        or.push({
            optaId: {
                contains: query,
                mode: "insensitive",
            },
        });

        // Team name search in JSON: { ara, eng, heb, ... } based on input languages
        const inputLanguageCodes = getInputLanguages(languages);

        const teamNameFilters: Prisma.MatchWhereInput[] = inputLanguageCodes.flatMap(
            (langCode) => [
                {
                    homeTeam: {
                        name: {
                            path: [langCode],
                            string_contains: query,
                        },
                    },
                },
                {
                    awayTeam: {
                        name: {
                            path: [langCode],
                            string_contains: query,
                        },
                    },
                },
            ],
        );

        or.push(...teamNameFilters);

        whereAND.push({ OR: or });
    }

    if (dateFrom || dateTo) {
        whereAND.push({
            dateUtc: {
                gte: dateFrom ?? undefined,
                lte: dateTo ?? undefined,
            },
        });
    }

    return whereAND.length ? { AND: whereAND } : {};
}

function formatMatchLabelParts(params: {
    dateUtc: Date | null;
    externalNumericId: number | null;
    homeName: string | null;
    awayName: string | null;
}): { label: string; searchTexts: string[] } {
    const {dateUtc, externalNumericId, homeName, awayName} = params;

    let formattedDate = "";
    if (dateUtc) {
        const d = dateUtc;
        const year = d.getUTCFullYear();
        const month = String(d.getUTCMonth() + 1).padStart(2, "0");
        const day = String(d.getUTCDate()).padStart(2, "0");
        formattedDate = `${year}-${month}-${day}`;
    }

    const parts: string[] = [];

    if (formattedDate) {
        parts.push(formattedDate);
    }

    if (homeName || awayName) {
        const teamsPart =
            homeName && awayName
                ? `${homeName} vs ${awayName}`
                : homeName || awayName || "";
        if (teamsPart.trim().length > 0) {
            parts.push(teamsPart);
        }
    }

    let label = parts.join(" — ");

    if (!label && typeof externalNumericId === "number") {
        label = String(externalNumericId);
    }

    const searchTexts: string[] = [];

    if (typeof externalNumericId === "number") {
        searchTexts.push(String(externalNumericId));
    }
    if (formattedDate) {
        searchTexts.push(formattedDate);
    }
    if (homeName) {
        searchTexts.push(homeName);
    }
    if (awayName) {
        searchTexts.push(awayName);
    }
    if (label) {
        searchTexts.push(label);
    }

    return {label, searchTexts};
}

/* ---------------- Queries ---------------- */

export default class MatchQueries {
    async getMatches(
        filters: MatchListFilters,
        sort: MatchSortKey,
        {page, pageSize}: MatchListPaging
    ): Promise<MatchListResult> {
        const where = buildWhere(filters);

        const orderBy: Prisma.MatchOrderByWithRelationInput[] = (() => {
            switch (sort) {
                case "date_asc":
                    return [{dateUtc: "asc"}, {createdAt: "asc"}];
                case "round_asc":
                    return [{round: {roundNumber: "asc"}}, {dateUtc: "asc"}];
                case "round_desc":
                    return [{round: {roundNumber: "desc"}}, {dateUtc: "desc"}];
                case "date_desc":
                default:
                    return [{dateUtc: "desc"}, {createdAt: "desc"}];
            }
        })();

        const [rows, totalCount] = await Promise.all([
            prisma.match.findMany({
                where,
                orderBy,
                skip: Math.max(0, (page - 1) * pageSize),
                take: Math.max(1, pageSize),
                include: {
                    stadium: true,
                    league: true,
                    season: true,
                    round: true,
                    homeTeam: {include: {logoMedia: true}},
                    awayTeam: {include: {logoMedia: true}},
                },
            }),
            prisma.match.count({where}),
        ]);

        const data: MatchListItem[] = rows.map((m) => ({
            id: m.id,
            externalNumericId: m.externalNumericId,
            dateUtc: m.dateUtc ? new Date(m.dateUtc).toISOString() : null,
            localDate: m.localDate ?? null,
            localHour: m.localHour ?? null,
            status: m.status,
            roundNumber: m.round?.roundNumber ?? null,
            stage: m.stage,
            league: {
                id: m.league.id,
                name: (m.league.name as MultiLangValue) ?? null,
                externalNumericId: m.league.externalNumericId,
            },
            stadiumName: (m.stadium?.name as MultiLangValue) ?? null,
            seasonCode: m.season.code,
            home: {
                id: m.homeTeam.id,
                name: (m.homeTeam.name as MultiLangValue) ?? null,
                logoUrl: teamLogoUrl({
                    logoUrl: m.homeTeam.logoUrl ?? null,
                    logoMedia: m.homeTeam.logoMedia as MediaWithRelations | null,
                }),
                score: m.homeScore ?? null,
            },
            away: {
                id: m.awayTeam.id,
                name: (m.awayTeam.name as MultiLangValue) ?? null,
                logoUrl: teamLogoUrl({
                    logoUrl: m.awayTeam.logoUrl ?? null,
                    logoMedia: m.awayTeam.logoMedia as MediaWithRelations | null,
                }),
                score: m.awayScore ?? null,
            },
        }));

        return {data, totalCount};
    }

    async listSeasonsForLeague(leagueExternalId: number): Promise<string[]> {
        const rows = await prisma.season.findMany({
            where: {matchs: {some: {league: {externalNumericId: leagueExternalId}}}},
            orderBy: [{startYear: "desc"}, {code: "desc"}],
            select: {code: true},
        });
        return rows.map((r) => r.code);
    }

    async listTeamsForLeagueSeason(
        leagueExternalId: number,
        seasonCode: string
    ): Promise<ReadonlyArray<TeamOption>> {
        const rows = await prisma.team.findMany({
            where: {
                seasons: {
                    some: {
                        league: {externalNumericId: leagueExternalId},
                        season: {code: seasonCode},
                    },
                },
            },
            include: {logoMedia: true},
            orderBy: [{name: "asc"}],
        });

        return rows.map((t) => ({
            id: t.id,
            name: (t.name as MultiLangValue) ?? null,
            logoUrl: teamLogoUrl({
                logoUrl: t.logoUrl ?? null,
                logoMedia: t.logoMedia as MediaWithRelations | null,
            }),
        }));
    }

    /** Distinct months to populate filter – ignores status so the list stays stable */
    async listMonthsForFilters(
        filters: Omit<MatchListFilters, "month" | "status">
    ): Promise<string[]> {
        const where = buildWhere({...filters, month: undefined, status: "ALL"});

        const rows = await prisma.match.findMany({
            where,
            select: {dateUtc: true, localDate: true},
            orderBy: [{dateUtc: "desc"}],
            take: 5000,
        });

        const set = new Set<string>();
        for (const r of rows) {
            if (r.dateUtc) {
                const d = new Date(r.dateUtc);
                const y = d.getUTCFullYear();
                const m = String(d.getUTCMonth() + 1).padStart(2, "0");
                set.add(`${y}-${m}`);
                continue;
            }
            const mk = lastLocalMonthKey(r.localDate ?? null);
            if (mk) set.add(mk);
        }

        const arr = Array.from(set);
        arr.sort((a, b) => {
            const [ay, am] = a.split("-").map(Number);
            const [by, bm] = b.split("-").map(Number);
            return by !== ay ? by - ay : bm - am; // desc
        });
        return arr;
    }

    async getMatchById(id: string) {
        return prisma.match.findUnique({
            where: {id},
            include: {
                league: true,
                season: true,
                round: true,
                stadium: true,
                homeTeam: {include: {logoMedia: true}},
                awayTeam: {include: {logoMedia: true}},
                matchTeamStats: {
                    orderBy: [{sourceUpdatedAt: "desc"}, {createdAt: "desc"}],
                    take: 4,
                },
            },
        });
    }

    async getMatchByExternalNumericId(ext: number) {
        return prisma.match.findFirst({
            where: {externalNumericId: ext},
            include: {
                league: true,
                season: true,
                round: true,
                stadium: true,
                homeTeam: {include: {logoMedia: true}},
                awayTeam: {include: {logoMedia: true}},
                matchTeamStats: {
                    orderBy: [{sourceUpdatedAt: "desc"}, {createdAt: "desc"}],
                    take: 4,
                },
            },
        });
    }

    async lookupMatchesForSelect(args: MatchLookupArgs): Promise<MatchLookupResult> {
        const {page, pageSize} = args;
        const where = buildLookupWhere(args);

        const [rows, totalCount] = await prisma.$transaction([
            prisma.match.findMany({
                where,
                // We fetch all matching rows and apply custom ordering in memory
                select: {
                    id: true,
                    externalNumericId: true,
                    dateUtc: true,
                    homeTeam: {
                        select: {
                            name: true,
                        },
                    },
                    awayTeam: {
                        select: {
                            name: true,
                        },
                    },
                },
            }),
            prisma.match.count({where}),
        ]);

        const nowMs = Date.now();

        const pastOrToday = rows.filter(
            (m) => m.dateUtc && m.dateUtc.getTime() <= nowMs
        );
        const future = rows.filter(
            (m) => m.dateUtc && m.dateUtc.getTime() > nowMs
        );
        const noDate = rows.filter((m) => !m.dateUtc);

        // Past/today: closest to now first (DESC)
        pastOrToday.sort((a, b) => {
            const aMs = a.dateUtc ? a.dateUtc.getTime() : 0;
            const bMs = b.dateUtc ? b.dateUtc.getTime() : 0;
            return bMs - aMs;
        });

        // Future: soonest first (ASC)
        future.sort((a, b) => {
            const aMs = a.dateUtc ? a.dateUtc.getTime() : 0;
            const bMs = b.dateUtc ? b.dateUtc.getTime() : 0;
            return aMs - bMs;
        });

        const ordered = [...pastOrToday, ...future, ...noDate];

        const safePageSize = Math.max(1, pageSize);
        const offset = Math.max(0, (page - 1) * safePageSize);
        const slice = ordered.slice(offset, offset + safePageSize);

        const data: SelectOptionModel[] = slice.map((m) => {
            const homeName = getStringFromPrismaJson(m.homeTeam?.name ?? null) ?? "";
            const awayName = getStringFromPrismaJson(m.awayTeam?.name ?? null) ?? "";

            const {label, searchTexts} = formatMatchLabelParts({
                dateUtc: m.dateUtc ?? null,
                externalNumericId: m.externalNumericId,
                homeName: homeName || null,
                awayName: awayName || null,
            });

            return {
                id: m.id,
                name: {
                    en: label,
                    ar: label,
                },
                searchTexts,
            };
        });

        return {
            data,
            page,
            pageSize: safePageSize,
            totalCount,
        };
    }

}
