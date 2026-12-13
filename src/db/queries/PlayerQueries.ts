import {firstTeamRosterWhere} from "@/config/firstTeamRoster";
import prisma from "@/custom_utils/prisma";
import withPrisma from "@/custom_utils/prismaUtil";
import {preparePagination} from "@nextjs-shared/shared";
import {isValidUUID, type MultiLangValue} from "@nextjs-shared/shared";

import type {FilterModel} from "@nextjs-shared/shared";
import type {
    GetAllPlayersParams, GetAllPlayersResult, SavePlayerRequestModel, } from "@/custom_models/admin/player/playerModels";

import {Prisma, $Enums} from "@/generated/prisma/client";
import {mediaArgs} from "@/db/queries/MediaQueries";
import {FAV_TEAM_ID} from "@/config/apiConfigs";

/* -------------------------------- Includes -------------------------------- */
export const playerArgs = {
    include: {
        profileImageMedia: { include: mediaArgs.include },
        nationalityCountry: true,
    },
} satisfies Prisma.PlayerDefaultArgs;

export type PlayerWithRelations = Prisma.PlayerGetPayload<typeof playerArgs>;

/* --------------------------------- Helpers -------------------------------- */
const asJson = (v: unknown): Prisma.InputJsonValue => v as Prisma.InputJsonValue;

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

const toEnumOrNull = <T extends string>(v?: string | null): T | null =>
    typeof v === "string" && v.trim() !== "" ? (v as T) : null;

async function ensureSlugKeyAvailable(
    tx: Prisma.TransactionClient,
    slugKey: string,
    excludeId?: string,
): Promise<void> {
    const exists = await tx.player.findFirst({
        where: {slugKey, ...(excludeId ? {id: {not: excludeId}} : {})},
        select: {id: true},
    });
    if (exists) throw new Error("Player slugKey already exists.");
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

/* ------------------------------- Stats types ------------------------------ */
export type SimpleStats = {
    appearances: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
};

export type AggregatedPlayerStats = {
    total: SimpleStats;
    league: SimpleStats;
    cup: SimpleStats;
};

export type AccuracyRates = {
    passAccuracyPct: number | null;
    crossAccuracyPct: number | null;
    dribbleSuccessPct: number | null;
    tackleSuccessPct: number | null;
    duelWinPct: number | null;
    shotOnTargetPct: number | null;
    longBallAccuracyPct: number | null;
};

export type Per90 = {
    goalsPer90: number | null;
    assistsPer90: number | null;
    xgPer90: number | null;
    shotsPer90: number | null;
    passesPer90: number | null;
    crossesPer90: number | null;
    tacklesPer90: number | null;
    dribblesPer90: number | null;
    duelsPer90: number | null;
};

export type AdvancedAggregates = {
    // Totals
    minutes: number;
    appearances: number;
    expectedGoals: number;
    shots: number;
    shotsOnTarget: number;
    blockedShots: number;
    goals: number;
    assists: number;

    passes: number;
    accuratePasses: number;

    crosses: number;
    accurateCrosses: number;

    dribbles: number;
    wonDribbles: number;

    tackles: number;
    tacklesSuccess: number;

    duels: number;
    duelsWon: number;

    longBalls: number;
    accurateLongBalls: number;

    shotsInsideArea: number;
    shotsOutsideArea: number;

    corners: number;
    foulsCommitted: number;
    foulsDrawn: number;
    offsides: number;
    yellowCards: number;
    redCards: number;
    touchesInOppBox: number;
    possWonAtt3rd: number;
    bigChances: number;

    ballPossessionPctAvg: number | null;

    // Derived
    per90: Per90;
    accuracy: AccuracyRates;
};

export type PlayerRecentMatch = {
    matchId: string;
    dateISO: string | null;
    stage: $Enums.MatchStageType;
    isHome: boolean;
    opponentTeamId: string;
    opponentName: MultiLangValue | null;
    scoreText: string | null;
    result: "W" | "D" | "L" | null;

    minutes: number;
    goals: number;
    assists: number;
    expectedGoals: number | null;
    yellowCards: number;
    redCards: number;
};

export type AdvancedStatsBundle = {
    aggregates: AdvancedAggregates;
    recent: PlayerRecentMatch[];
    simple: AggregatedPlayerStats;
};

/* Local helpers for aggregations */
type RowForAgg = {
    matchId: string;
    teamId: string;
    stage: $Enums.MatchStageType;

    minutesPlayed: number;
    sourceUpdatedAt: Date | null;

    // metrics
    expectedGoals: number;
    totalScoringAtt: number;
    OnTarget: number;
    blockedShot: number;
    Goal: number;
    Assist: number;

    passes: number;
    accuratePasses: number;

    Cross: number;
    accurateCrosses: number;

    dribble: number;
    wonDribble: number;

    tackles: number;
    tacklesSuccess: number;

    duel: number;
    duelWon: number;

    longBall: number;
    accurateLongBall: number;

    ShotInsidetheArea: number;
    ShotOutsidetheArea: number;

    Corner: number;
    foul: number;
    opponentFoul: number;
    Offside: number;
    YellowCard: number;
    RedCard: number;
    touchesInOppBox: number;
    possWonAtt3rd: number;
    chanceTotal: number;

    ballPossessionPct: number | null;

    // for recent matches table
    matchDateUtc: Date | null;
    homeTeamId: string;
    awayTeamId: string;
    homeScore: number | null;
    awayScore: number | null;
    homeTeamName: MultiLangValue | null;
    awayTeamName: MultiLangValue | null;
};

const EMPTY_STATS: SimpleStats = { appearances: 0, goals: 0, assists: 0, yellowCards: 0, redCards: 0 };

const LEAGUE_STAGES: ReadonlyArray<$Enums.MatchStageType> = [
    $Enums.MatchStageType.REGULAR_SEASON,
    $Enums.MatchStageType.CHAMPIONSHIP_ROUND,
    $Enums.MatchStageType.RELEGATION_ROUND,
    $Enums.MatchStageType.QUALIFICATION,
];
const CUP_STAGES: ReadonlyArray<$Enums.MatchStageType> = [
    $Enums.MatchStageType.CUP,
    $Enums.MatchStageType.PLAYOFFS,
];

function pickBetterRow(a: RowForAgg | undefined, b: RowForAgg): RowForAgg {
    if (!a) return b;
    if (b.minutesPlayed > a.minutesPlayed) return b;
    if (b.minutesPlayed === a.minutesPlayed) {
        const au = a.sourceUpdatedAt?.getTime() ?? 0;
        const bu = b.sourceUpdatedAt?.getTime() ?? 0;
        if (bu > au) return b;
    }
    return a;
}

function safeRatePct(n: number, d: number): number | null {
    return d > 0 ? (n / d) * 100 : null;
}

function per90(value: number, minutes: number): number | null {
    return minutes > 0 ? (value * 90) / minutes : null;
}

function toSimpleStats(rows: ReadonlyArray<RowForAgg>): SimpleStats {
    let goals = 0, assists = 0, yc = 0, rc = 0;
    for (const r of rows) {
        goals += r.Goal;
        assists += r.Assist;
        yc += r.YellowCard;
        rc += r.RedCard;
    }
    return {
        appearances: rows.length,
        goals,
        assists,
        yellowCards: yc,
        redCards: rc,
    };
}

/* ---------------------------------- CRUD ---------------------------------- */
export default class PlayerQueries {
    /* ------------------------------ getAll (list) ----------------------------- */
    async getAllPlayers(
        {pagination, withTotalCounts = false}: GetAllPlayersParams = {},
    ): Promise<GetAllPlayersResult<PlayerWithRelations> | null> {
        return withPrisma(async () => {
            const {skip, take} = preparePagination(pagination);

            const whereAND: Prisma.PlayerWhereInput[] = [];

            const generalSearch: FilterModel | undefined = pagination?.filters?.find(
                (f) =>
                    f.field.toLowerCase() === "generalsearch" &&
                    f.operation === "=" &&
                    typeof f.value === "string" &&
                    f.value.trim() !== "",
            );
            if (generalSearch) {
                const s = (generalSearch.value as string).trim();
                const or: Prisma.PlayerWhereInput[] = [{slugKey: {contains: s, mode: "insensitive"}}];
                if (isValidUUID(s)) or.push({id: s});
                whereAND.push({OR: or});
            }

            const byRole = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "role" && f.operation === "=" && typeof f.value === "string",
            );
            if (byRole && typeof byRole.value === "string" && byRole.value.trim()) {
                whereAND.push({role: byRole.value as $Enums.PlayerRole});
            }

            const byPos = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "positionprimary" && f.operation === "=" && typeof f.value === "string",
            );
            if (byPos && typeof byPos.value === "string" && byPos.value.trim()) {
                whereAND.push({positionPrimary: byPos.value as $Enums.PlayerPosition});
            }

            const byFoot = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "preferredfoot" && f.operation === "=" && typeof f.value === "string",
            );
            if (byFoot && typeof byFoot.value === "string" && byFoot.value.trim()) {
                whereAND.push({preferredFoot: byFoot.value as $Enums.PreferredFoot});
            }

            const byCountry = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "nationalitycountryid" && f.operation === "=" && typeof f.value === "string",
            );
            if (byCountry && typeof byCountry.value === "string" && isValidUUID(byCountry.value)) {
                whereAND.push({nationalityCountryId: byCountry.value});
            }

            const byStatus = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "status" && f.operation === "=" && typeof f.value === "string",
            );
            if (byStatus && typeof byStatus.value === "string" && byStatus.value.trim()) {
                whereAND.push({status: byStatus.value as $Enums.ContentStatus});
            }

            const byVisibility = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "visibility" && f.operation === "=" && typeof f.value === "string",
            );
            if (byVisibility && typeof byVisibility.value === "string" && byVisibility.value.trim()) {
                whereAND.push({visibility: byVisibility.value as $Enums.Visibility});
            }

            const byFeatured = pagination?.filters?.find(
                (f) => f.field.toLowerCase() === "isfeatured" && f.operation === "=" && typeof f.value === "string",
            );
            if (byFeatured) {
                const status = String(byFeatured.value).toLowerCase();
                if (status === "active") whereAND.push({isFeatured: true});
                else if (status === "inactive") whereAND.push({isFeatured: false});
            }

            whereAND.push(firstTeamRosterWhere);
            if(byVisibility?.value === "PUBLIC"){
                const hidden=await prisma.systemSetting.findMany({where:{key:{startsWith:"player-list-hidden:"}},select:{key:true}});
                whereAND.push({id:{notIn:hidden.map(s=>s.key.slice("player-list-hidden:".length))}});
            }

            const where: Prisma.PlayerWhereInput = whereAND.length ? {AND: whereAND} : {};

            const orderBy: Prisma.PlayerOrderByWithRelationInput[] = [];
            for (const s of pagination?.sorts ?? []) {
                const key = s.field.toLowerCase();
                if (key === "createdat") orderBy.push({createdAt: s.operation});
                else if (key === "updatedat") orderBy.push({updatedAt: s.operation});
                else if (key === "publishedat") orderBy.push({publishedAt: s.operation});
                else if (key === "status") orderBy.push({status: s.operation});
                else if (key === "visibility") orderBy.push({visibility: s.operation});
                else if (key === "role") orderBy.push({role: s.operation});
                else if (key === "positionprimary") orderBy.push({positionPrimary: s.operation});
                else if (key === "shirtnumber") orderBy.push({shirtNumber: s.operation});
                else if (key === "pinnedorder") orderBy.push({pinnedOrder: s.operation});
            }
            if (orderBy.length === 0) {
                orderBy.push({createdAt: "desc"});
            }

            if (withTotalCounts) {
                const [data, totalCount] = await prisma.$transaction([
                    prisma.player.findMany({skip, take, where, orderBy, ...playerArgs}),
                    prisma.player.count({where}),
                ]);
                return {data, totalCount};
            }

            const data = await prisma.player.findMany({skip, take, where, orderBy, ...playerArgs});
            return {data, totalCount: null};
        });
    }

    /* -------------------------------- getOne -------------------------------- */
    async getPlayerById(playerId: string): Promise<PlayerWithRelations | null> {
        return withPrisma(() =>
            prisma.player.findUnique({
                where: {id: playerId},
                ...playerArgs,
            }),
        );
    }

    async getPlayerBySlugKey(slugKey: string): Promise<PlayerWithRelations | null> {
        return withPrisma(() =>
            prisma.player.findUnique({
                where: {slugKey: slugKey.trim()},
                ...playerArgs,
            }),
        );
    }

    /* ------------------------------ Aggregations ----------------------------- */
    async getAggregatedStatsForPlayer(playerId: string): Promise<AggregatedPlayerStats | null> {
        return withPrisma(async () => {
            const meta = await prisma.playerSyncMeta.findFirst({
                where: { playerId, provider: $Enums.SyncProvider.BAMBOO },
                select: { externalId: true },
            });

            const orFilters: Prisma.MatchPlayerStatsWhereInput[] = [{ playerId }];
            const numericId = meta?.externalId && Number.isFinite(Number(meta.externalId))
                ? Number(meta.externalId)
                : null;
            if (numericId !== null) {
                orFilters.push({ sourcePlayerNumericId: numericId });
            }

            const rowsRaw = await prisma.matchPlayerStats.findMany({
                where: { OR: orFilters },
                select: {
                    matchId: true,
                    goals: true,
                    assists: true,
                    yellowCards: true,
                    redCards: true,
                    minutesPlayed: true,
                    sourceUpdatedAt: true,
                    match: { select: { stage: true } },
                },
            });

            if (!rowsRaw.length) {
                return { total: EMPTY_STATS, league: EMPTY_STATS, cup: EMPTY_STATS };
            }

            const byMatch = new Map<string, RowForAgg>();
            for (const r of rowsRaw) {
                const row: RowForAgg = {
                    matchId: r.matchId,
                    teamId: "", // not needed here
                    stage: r.match.stage,
                    minutesPlayed: r.minutesPlayed ?? 0,
                    sourceUpdatedAt: r.sourceUpdatedAt ?? null,

                    expectedGoals: 0,
                    totalScoringAtt: 0,
                    OnTarget: 0,
                    blockedShot: 0,
                    Goal: r.goals ?? 0,
                    Assist: r.assists ?? 0,

                    passes: 0,
                    accuratePasses: 0,

                    Cross: 0,
                    accurateCrosses: 0,

                    dribble: 0,
                    wonDribble: 0,

                    tackles: 0,
                    tacklesSuccess: 0,

                    duel: 0,
                    duelWon: 0,

                    longBall: 0,
                    accurateLongBall: 0,

                    ShotInsidetheArea: 0,
                    ShotOutsidetheArea: 0,

                    Corner: 0,
                    foul: 0,
                    opponentFoul: 0,
                    Offside: 0,
                    YellowCard: r.yellowCards ?? 0,
                    RedCard: r.redCards ?? 0,
                    touchesInOppBox: 0,
                    possWonAtt3rd: 0,
                    chanceTotal: 0,

                    ballPossessionPct: null,

                    matchDateUtc: null,
                    homeTeamId: "",
                    awayTeamId: "",
                    homeScore: null,
                    awayScore: null,
                    homeTeamName: null,
                    awayTeamName: null,
                };
                byMatch.set(r.matchId, pickBetterRow(byMatch.get(r.matchId), row));
            }

            const all: RowForAgg[] = Array.from(byMatch.values());
            const leagueRows = all.filter((x) => LEAGUE_STAGES.includes(x.stage));
            const cupRows = all.filter((x) => CUP_STAGES.includes(x.stage));

            return {
                total: toSimpleStats(all),
                league: toSimpleStats(leagueRows),
                cup: toSimpleStats(cupRows),
            };
        });
    }

    async getAdvancedStatsAndRecentMatches(
        playerId: string,
        recentLimit = 5,
        seasonCode?: string
    ): Promise<AdvancedStatsBundle | null> {
        return withPrisma(async () => {
            const meta = await prisma.playerSyncMeta.findFirst({
                where: { playerId, provider: $Enums.SyncProvider.BAMBOO },
                select: { externalId: true },
            });

            const orFilters: Prisma.MatchPlayerStatsWhereInput[] = [{ playerId }];
            const numericId = meta?.externalId && Number.isFinite(Number(meta.externalId))
                ? Number(meta.externalId)
                : null;
            if (numericId !== null) orFilters.push({ sourcePlayerNumericId: numericId });

            const rowsRaw = await prisma.matchPlayerStats.findMany({
                where: { OR: orFilters, ...(seasonCode ? {match: {season: {code: seasonCode}}, team: {externalNumericId: 15960}} : {}) },
                select: {
                    matchId: true,
                    teamId: true,
                    minutesPlayed: true,
                    sourceUpdatedAt: true,

                    expectedGoals: true,
                    totalScoringAtt: true,
                    shotsOnTarget: true,
                    blockedShots: true,
                    goals: true,
                    assists: true,

                    passes: true,
                    accuratePasses: true,

                    crosses: true,
                    accurateCrosses: true,

                    dribbles: true,
                    wonDribbles: true,

                    tackles: true,
                    tacklesSuccess: true,

                    duels: true,
                    duelsWon: true,

                    longBalls: true,
                    accurateLongBalls: true,

                    shotsInsideArea: true,
                    shotsOutsideArea: true,

                    corners: true,
                    foulsCommitted: true,
                    foulsDrawn: true,
                    offsides: true,
                    yellowCards: true,
                    redCards: true,
                    touchesInOppBox: true,
                    possWonAtt3rd: true,
                    bigChances: true,

                    ballPossessionPct: true,

                    match: {
                        select: {
                            stage: true,
                            dateUtc: true,
                            homeTeamId: true,
                            awayTeamId: true,
                            homeScore: true,
                            awayScore: true,
                            homeTeam: { select: { id: true, name: true } },
                            awayTeam: { select: { id: true, name: true } },
                        },
                    },
                },
            });

            if (!rowsRaw.length) {
                return {
                    aggregates: {
                        minutes: 0, appearances: 0,
                        expectedGoals: 0, shots: 0, shotsOnTarget: 0, blockedShots: 0, goals: 0, assists: 0,
                        passes: 0, accuratePasses: 0,
                        crosses: 0, accurateCrosses: 0,
                        dribbles: 0, wonDribbles: 0,
                        tackles: 0, tacklesSuccess: 0,
                        duels: 0, duelsWon: 0,
                        longBalls: 0, accurateLongBalls: 0,
                        shotsInsideArea: 0, shotsOutsideArea: 0,
                        corners: 0, foulsCommitted: 0, foulsDrawn: 0, offsides: 0,
                        yellowCards: 0, redCards: 0,
                        touchesInOppBox: 0, possWonAtt3rd: 0, bigChances: 0,
                        ballPossessionPctAvg: null,
                        per90: {
                            goalsPer90: null, assistsPer90: null, xgPer90: null, shotsPer90: null,
                            passesPer90: null, crossesPer90: null, tacklesPer90: null, dribblesPer90: null, duelsPer90: null,
                        },
                        accuracy: {
                            passAccuracyPct: null, crossAccuracyPct: null, dribbleSuccessPct: null, tackleSuccessPct: null,
                            duelWinPct: null, shotOnTargetPct: null, longBallAccuracyPct: null,
                        },
                    },
                    recent: [],
                    simple: { total: EMPTY_STATS, league: EMPTY_STATS, cup: EMPTY_STATS },
                };
            }

            // Deduplicate by matchId
            const byMatch = new Map<string, RowForAgg>();
            for (const r of rowsRaw) {
                const row: RowForAgg = {
                    matchId: r.matchId,
                    teamId: r.teamId,
                    stage: r.match.stage,
                    minutesPlayed: r.minutesPlayed ?? 0,
                    sourceUpdatedAt: r.sourceUpdatedAt ?? null,

                    expectedGoals: r.expectedGoals ?? 0,
                    totalScoringAtt: r.totalScoringAtt ?? 0,
                    OnTarget: r.shotsOnTarget ?? 0,
                    blockedShot: r.blockedShots ?? 0,
                    Goal: r.goals ?? 0,
                    Assist: r.assists ?? 0,

                    passes: r.passes ?? 0,
                    accuratePasses: r.accuratePasses ?? 0,

                    Cross: r.crosses ?? 0,
                    accurateCrosses: r.accurateCrosses ?? 0,

                    dribble: r.dribbles ?? 0,
                    wonDribble: r.wonDribbles ?? 0,

                    tackles: r.tackles ?? 0,
                    tacklesSuccess: r.tacklesSuccess ?? 0,

                    duel: r.duels ?? 0,
                    duelWon: r.duelsWon ?? 0,

                    longBall: r.longBalls ?? 0,
                    accurateLongBall: r.accurateLongBalls ?? 0,

                    ShotInsidetheArea: r.shotsInsideArea ?? 0,
                    ShotOutsidetheArea: r.shotsOutsideArea ?? 0,

                    Corner: r.corners ?? 0,
                    foul: r.foulsCommitted ?? 0,
                    opponentFoul: r.foulsDrawn ?? 0,
                    Offside: r.offsides ?? 0,
                    YellowCard: r.yellowCards ?? 0,
                    RedCard: r.redCards ?? 0,
                    touchesInOppBox: r.touchesInOppBox ?? 0,
                    possWonAtt3rd: r.possWonAtt3rd ?? 0,
                    chanceTotal: r.bigChances ?? 0,

                    ballPossessionPct: r.ballPossessionPct ?? null,

                    matchDateUtc: r.match.dateUtc ?? null,
                    homeTeamId: r.match.homeTeamId,
                    awayTeamId: r.match.awayTeamId,
                    homeScore: r.match.homeScore ?? null,
                    awayScore: r.match.awayScore ?? null,
                    homeTeamName: (r.match.homeTeam?.name ?? null) as unknown as MultiLangValue | null,
                    awayTeamName: (r.match.awayTeam?.name ?? null) as unknown as MultiLangValue | null,
                };

                byMatch.set(r.matchId, pickBetterRow(byMatch.get(r.matchId), row));
            }

            const rows: RowForAgg[] = Array.from(byMatch.values());

            // Simple (league/cup/total)
            const leagueRows = rows.filter((x) => LEAGUE_STAGES.includes(x.stage));
            const cupRows = rows.filter((x) => CUP_STAGES.includes(x.stage));
            const simple: AggregatedPlayerStats = {
                total: toSimpleStats(rows),
                league: toSimpleStats(leagueRows),
                cup: toSimpleStats(cupRows),
            };

            // Aggregates
            let minutes = 0;
            const sum = {
                expectedGoals: 0, shots: 0, shotsOnTarget: 0, blockedShots: 0, goals: 0, assists: 0,
                passes: 0, accuratePasses: 0,
                crosses: 0, accurateCrosses: 0,
                dribbles: 0, wonDribbles: 0,
                tackles: 0, tacklesSuccess: 0,
                duels: 0, duelsWon: 0,
                longBalls: 0, accurateLongBalls: 0,
                shotsInsideArea: 0, shotsOutsideArea: 0,
                corners: 0, foulsCommitted: 0, foulsDrawn: 0, offsides: 0,
                yellowCards: 0, redCards: 0,
                touchesInOppBox: 0, possWonAtt3rd: 0, bigChances: 0,
            };

            let possWeighted = 0;
            let possMinutes = 0;

            for (const r of rows) {
                minutes += r.minutesPlayed;

                sum.expectedGoals     += r.expectedGoals;
                sum.shots             += r.totalScoringAtt;
                sum.shotsOnTarget     += r.OnTarget;
                sum.blockedShots      += r.blockedShot;
                sum.goals             += r.Goal;
                sum.assists           += r.Assist;

                sum.passes            += r.passes;
                sum.accuratePasses    += r.accuratePasses;

                sum.crosses           += r.Cross;
                sum.accurateCrosses   += r.accurateCrosses;

                sum.dribbles          += r.dribble;
                sum.wonDribbles       += r.wonDribble;

                sum.tackles           += r.tackles;
                sum.tacklesSuccess    += r.tacklesSuccess;

                sum.duels             += r.duel;
                sum.duelsWon          += r.duelWon;

                sum.longBalls         += r.longBall;
                sum.accurateLongBalls += r.accurateLongBall;

                sum.shotsInsideArea   += r.ShotInsidetheArea;
                sum.shotsOutsideArea  += r.ShotOutsidetheArea;

                sum.corners           += r.Corner;
                sum.foulsCommitted    += r.foul;
                sum.foulsDrawn        += r.opponentFoul;
                sum.offsides          += r.Offside;
                sum.yellowCards       += r.YellowCard;
                sum.redCards          += r.RedCard;
                sum.touchesInOppBox   += r.touchesInOppBox;
                sum.possWonAtt3rd     += r.possWonAtt3rd;
                sum.bigChances        += r.chanceTotal;

                if (typeof r.ballPossessionPct === "number" && r.minutesPlayed > 0) {
                    possWeighted += r.ballPossessionPct * r.minutesPlayed;
                    possMinutes  += r.minutesPlayed;
                }
            }

            const appearances = rows.length;
            const ballPossessionPctAvg = possMinutes > 0 ? (possWeighted / possMinutes) : null;

            const accuracy: AccuracyRates = {
                passAccuracyPct:        safeRatePct(sum.accuratePasses,    sum.passes)       ,
                crossAccuracyPct:       safeRatePct(sum.accurateCrosses,   sum.crosses)      ,
                dribbleSuccessPct:      safeRatePct(sum.wonDribbles,       sum.dribbles)     ,
                tackleSuccessPct:       safeRatePct(sum.tacklesSuccess,    sum.tackles)      ,
                duelWinPct:             safeRatePct(sum.duelsWon,          sum.duels)        ,
                shotOnTargetPct:        safeRatePct(sum.shotsOnTarget,     sum.shots)        ,
                longBallAccuracyPct:    safeRatePct(sum.accurateLongBalls, sum.longBalls)    ,
            };

            const per90Vals: Per90 = {
                goalsPer90:   per90(sum.goals,           minutes),
                assistsPer90: per90(sum.assists,         minutes),
                xgPer90:      per90(sum.expectedGoals,   minutes),
                shotsPer90:   per90(sum.shots,           minutes),
                passesPer90:  per90(sum.passes,          minutes),
                crossesPer90: per90(sum.crosses,         minutes),
                tacklesPer90: per90(sum.tackles,         minutes),
                dribblesPer90:per90(sum.dribbles,        minutes),
                duelsPer90:   per90(sum.duels,           minutes),
            };

            const aggregates: AdvancedAggregates = {
                minutes,
                appearances,
                expectedGoals: sum.expectedGoals,
                shots: sum.shots,
                shotsOnTarget: sum.shotsOnTarget,
                blockedShots: sum.blockedShots,
                goals: sum.goals,
                assists: sum.assists,

                passes: sum.passes,
                accuratePasses: sum.accuratePasses,

                crosses: sum.crosses,
                accurateCrosses: sum.accurateCrosses,

                dribbles: sum.dribbles,
                wonDribbles: sum.wonDribbles,

                tackles: sum.tackles,
                tacklesSuccess: sum.tacklesSuccess,

                duels: sum.duels,
                duelsWon: sum.duelsWon,

                longBalls: sum.longBalls,
                accurateLongBalls: sum.accurateLongBalls,

                shotsInsideArea: sum.shotsInsideArea,
                shotsOutsideArea: sum.shotsOutsideArea,

                corners: sum.corners,
                foulsCommitted: sum.foulsCommitted,
                foulsDrawn: sum.foulsDrawn,
                offsides: sum.offsides,
                yellowCards: sum.yellowCards,
                redCards: sum.redCards,
                touchesInOppBox: sum.touchesInOppBox,
                possWonAtt3rd: sum.possWonAtt3rd,
                bigChances: sum.bigChances,

                ballPossessionPctAvg,

                per90: per90Vals,
                accuracy,
            };

            // Recent matches (sorted by dateUtc desc, fallback to sourceUpdatedAt)
            rows.sort((a, b) => {
                const ad = a.matchDateUtc?.getTime() ?? a.sourceUpdatedAt?.getTime() ?? 0;
                const bd = b.matchDateUtc?.getTime() ?? b.sourceUpdatedAt?.getTime() ?? 0;
                return bd - ad;
            });

            const recent: PlayerRecentMatch[] = rows.slice(0, Math.max(0, recentLimit)).map((r) => {
                const isHome = r.teamId === r.homeTeamId;
                const ourGoals  = isHome ? r.homeScore : r.awayScore;
                const oppGoals  = isHome ? r.awayScore : r.homeScore;

                let result: "W" | "D" | "L" | null = null;
                if (ourGoals !== null && oppGoals !== null) {
                    if (ourGoals > oppGoals) result = "W";
                    else if (ourGoals === oppGoals) result = "D";
                    else result = "L";
                }

                const scoreText = (r.homeScore !== null && r.awayScore !== null)
                    ? `${r.homeScore}-${r.awayScore}` : null;

                const opponentTeamId = isHome ? r.awayTeamId : r.homeTeamId;
                const opponentName = (isHome ? r.awayTeamName : r.homeTeamName) ?? null;

                return {
                    matchId: r.matchId,
                    dateISO: r.matchDateUtc ? r.matchDateUtc.toISOString() : null,
                    stage: r.stage,
                    isHome,
                    opponentTeamId,
                    opponentName,
                    scoreText,
                    result,

                    minutes: r.minutesPlayed,
                    goals: r.Goal,
                    assists: r.Assist,
                    expectedGoals: r.expectedGoals || null,
                    yellowCards: r.YellowCard,
                    redCards: r.RedCard,
                };
            });

            return { aggregates, recent, simple };
        });
    }

    /* --------------------------------- save --------------------------------- */
    async savePlayer(input: SavePlayerRequestModel): Promise<PlayerWithRelations | null> {
        return withPrisma(async () => {
            const {
                playerId: initialId,

                name,
                slug,
                slugKey,

                biography,

                profileImageMediaId,
                profileImageUrl,

                role,
                positionPrimary,
                positionSecondary,
                shirtNumber,
                preferredFoot,

                dateOfBirth,
                heightCm,
                weightKg,

                nationalityCountryId,

                joinedAt,
                leftAt,

                status,
                visibility,
                isFeatured,
                pinnedOrder,
                publishedAt,
            } = input;

            const slugKeyNorm = normalizeSlugKey(slugKey ?? null);
            if (slugKeyNorm) assertValidSlugKey(slugKeyNorm);

            const saved = await prisma.$transaction(async (tx) => {
                // Create
                if (!initialId || !isValidUUID(initialId)) {
                    if (slugKeyNorm) await ensureSlugKeyAvailable(tx, slugKeyNorm);

                    const created = await tx.player.create({
                        data: {
                            name: asJson(name),
                            slug: asJson(slug),
                            slugKey: slugKeyNorm,

                            biography: asJson(biography),

                            profileImageMediaId: profileImageMediaId ?? null,
                            profileImageUrl: profileImageUrl ?? null,

                            role: (role ?? null) as $Enums.PlayerRole | null,
                            positionPrimary: (positionPrimary ?? null) as $Enums.PlayerPosition | null,
                            positionSecondary: (positionSecondary ?? null) as $Enums.PlayerPosition | null,
                            shirtNumber: toIntOrNull(shirtNumber as number | string | null),
                            preferredFoot: (preferredFoot ?? null) as $Enums.PreferredFoot | null,

                            dateOfBirth: toDateOrNull(dateOfBirth ?? null),
                            heightCm: toIntOrNull(heightCm as number | string | null),
                            weightKg: toIntOrNull(weightKg as number | string | null),

                            nationalityCountryId: nationalityCountryId ?? null,

                            joinedAt: toDateOrNull(joinedAt ?? null),
                            leftAt: toDateOrNull(leftAt ?? null),

                            status: status as $Enums.ContentStatus,
                            visibility: visibility as $Enums.Visibility,
                            isFeatured: Boolean(isFeatured),
                            pinnedOrder: toIntOrNull(pinnedOrder),

                            publishedAt: toDateOrNull(publishedAt ?? null),
                        },
                    });

                    const reloaded = await tx.player.findUnique({where: {id: created.id}, ...playerArgs});
                    if (!reloaded) throw new Error("Failed to load Player after create.");
                    return reloaded;
                }

                // Update
                const current = await tx.player.findUnique({
                    where: {id: initialId},
                    select: {id: true, slugKey: true},
                });
                if (!current) throw new Error("Player not found.");

                if (slugKeyNorm && current.slugKey !== slugKeyNorm) {
                    await ensureSlugKeyAvailable(tx, slugKeyNorm, current.id);
                }

                await tx.player.update({
                    where: {id: current.id},
                    data: {
                        name: asJson(name),
                        slug: asJson(slug),
                        slugKey: slugKeyNorm,

                        biography: asJson(biography),

                        profileImageMediaId: profileImageMediaId ?? null,
                        profileImageUrl: profileImageUrl ?? null,

                        role: toEnumOrNull<$Enums.PlayerRole>(role),
                        positionPrimary: toEnumOrNull<$Enums.PlayerPosition>(positionPrimary),
                        positionSecondary: toEnumOrNull<$Enums.PlayerPosition>(positionSecondary),
                        preferredFoot: toEnumOrNull<$Enums.PreferredFoot>(preferredFoot),
                        shirtNumber: toIntOrNull(shirtNumber as number | string | null),

                        dateOfBirth: toDateOrNull(dateOfBirth ?? null),
                        heightCm: toIntOrNull(heightCm as number | string | null),
                        weightKg: toIntOrNull(weightKg as number | string | null),

                        nationalityCountryId: nationalityCountryId ?? null,

                        joinedAt: toDateOrNull(joinedAt ?? null),
                        leftAt: toDateOrNull(leftAt ?? null),

                        status: status as $Enums.ContentStatus,
                        visibility: visibility as $Enums.Visibility,
                        isFeatured: Boolean(isFeatured),
                        pinnedOrder: toIntOrNull(pinnedOrder),

                        publishedAt: toDateOrNull(publishedAt ?? null),
                    },
                });

                const reloaded = await tx.player.findUnique({where: {id: current.id}, ...playerArgs});
                if (!reloaded) throw new Error("Failed to load Player after update.");
                return reloaded;
            });

            return saved;
        });
    }
}

export type {
    GetAllPlayersParams,
    GetAllPlayersResult,
} from "@/custom_models/admin/player/playerModels";
