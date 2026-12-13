import {
    Prisma,
    PrismaClient,
    SyncProvider,
    Match,
    Team,
    MatchTeamStats,
    MatchPlayerStats,
} from "@/generated/prisma/client";
import {BAMBOO_API_IID} from "@/config/apiConfigs";
import {BASE_BACKEND_API} from "@/constants";

/** Endpoint configuration */
const API_PATH = "/api/football/stats";
const DEBUG = true;

/** Strongly typed shape for Bamboo stats rows. */
type CommonFields = {
    id: string;
    instanceId?: string | null;
    createdAt?: number | null;
    updatedAt?: number | null;

    playerId: number; // -1 for team totals, >= 0 for player rows
    playerOptaId?: number | string | null;

    teamId: number;
    teamOptaId?: string | null;

    gameId: number;
    gameOptaId?: string | null;

    round?: number | null;
    seasonName?: string | null; // "25/26"
    stage?: string | null; // "RegularSeason"
    tournamentId?: number | null; // 902
};

/** Selected metrics we normalize to our DB columns. */
type KnownMetrics = {
    expectedGoals?: number | null;
    expectedGoalsByShot?: number | null;
    Goal?: number | null;
    Assist?: number | null;
    passes?: number | null;
    accuratePasses?: number | null;
    totalScoringAtt?: number | null;
    OnTarget?: number | null;
    OffTarget?: number | null;
    blockedShot?: number | null;
    Cross?: number | null;
    accurateCrosses?: number | null;
    Corner?: number | null;
    ShotInsidetheArea?: number | null;
    ShotOutsidetheArea?: number | null;
    dribble?: number | null;
    wonDribble?: number | null;
    longBall?: number | null;
    accurateLongBall?: number | null;
    tackles?: number | null;
    tacklesSuccess?: number | null;
    ballPossession?: number | null; // percent
    foul?: number | null;
    opponentFoul?: number | null;
    duel?: number | null;
    duelWon?: number | null;
    Offside?: number | null;
    YellowCard?: number | null;
    RedCard?: number | null;
    touchesInOppBox?: number | null;
    possWonAtt3rd?: number | null;
    chanceTotal?: number | null;

    // Conceded / GK impact
    CopedGoal?: number | null;
    CopedPenaltyShot?: number | null;
    CopedPenaltyShot_Goal?: number | null;
    CopedAttemptOnTargetSavedbyGK?: number | null;
    ThreatToGK?: number | null;
    cleanNet?: number | null;

    // Player-centric additions
    totalMinutesPlayed?: number | null;
    SubIn?: number | null;
    SubOut?: number | null;
};

type BambooStatsRow = CommonFields &
    KnownMetrics & {
    [k: string]: unknown;
};

type BambooStatsResponse = {
    data?: Record<string, BambooStatsRow>;
};

/** Utilities */
const toInputJson = (v: unknown): Prisma.InputJsonValue =>
    JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;

const asInt = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null;

const asFloat = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? v : null;

const nonEmpty = (s?: string | null): string | null => {
    const x = (s ?? "").trim();
    return x.length ? x : null;
};

const fromEpochSec = (sec?: number | null): Date | null =>
    typeof sec === "number" && Number.isFinite(sec) ? new Date(sec * 1000) : null;

/** Fetch stats from Bamboo — supports optional gameId filter. */
async function fetchBambooStats(
    tournamentId: number,
    seasonName: string,
    stage: string,
    gameId?: number
): Promise<BambooStatsRow[]> {
    const url = new URL(API_PATH, BASE_BACKEND_API);
    url.searchParams.set("format", "json");
    url.searchParams.set("iid", BAMBOO_API_IID);

    const filter: Record<string, unknown> = {tournamentId, seasonName, stage};
    if (typeof gameId === "number") filter.gameId = gameId;

    url.searchParams.set("filter", JSON.stringify(filter));

    if (DEBUG) console.log(`[Bamboo] GET ${url.toString()}`);

    const res = await fetch(url.toString(), {
        method: "GET",
        headers: {Accept: "application/json"},
        cache: "no-store",
    });
    if (!res.ok) {
        throw new Error(`Bamboo stats API ${res.status}: ${await res.text()}`);
    }

    const json = (await res.json()) as BambooStatsResponse;
    const map = json?.data ?? {};
    return Object.values(map).filter(Boolean);
}

/** Ensure minimal Team stub if not present (by externalNumericId). */
async function ensureTeamByExternalId(
    prisma: PrismaClient,
    externalNumericId: number
): Promise<Team> {
    const found = await prisma.team.findFirst({
        where: {externalNumericId},
    });
    if (found) return found;

    return prisma.team.create({
        data: {
            externalNumericId,
        },
    });
}

/** Resolve a match by Bamboo game id (we expect rounds seeder to have created it). */
async function resolveMatchByGameId(
    prisma: PrismaClient,
    gameId: number
): Promise<Match | null> {
    return prisma.match.findFirst({
        where: {externalNumericId: gameId},
    });
}

/** Resolve Player by PlayerSyncMeta if exists (provider=BAMBOO, externalId=String(playerId)). */
type PlayerIdOnly = Prisma.PlayerSyncMetaGetPayload<{ select: { playerId: true } }>;

async function resolvePlayerIdByBambooNumericId(
    prisma: PrismaClient,
    playerNumericId: number
): Promise<string | null> {
    const meta: PlayerIdOnly | null = await prisma.playerSyncMeta.findUnique({
        where: {
            provider_externalId: {
                provider: SyncProvider.BAMBOO,
                externalId: String(playerNumericId),
            },
        },
        select: {playerId: true},
    });

    return meta?.playerId ?? null;
}

/** Normalize stats into our columns. */
function normalizeMetrics(row: BambooStatsRow): {
    team: Omit<
        MatchTeamStats,
        | "id"
        | "matchId"
        | "teamId"
        | "provider"
        | "externalId"
        | "sourceInstanceId"
        | "sourceUpdatedAt"
        | "raw"
        | "createdAt"
        | "updatedAt"
    >;
    player: Omit<
        MatchPlayerStats,
        | "id"
        | "matchId"
        | "teamId"
        | "playerId"
        | "provider"
        | "externalId"
        | "sourceInstanceId"
        | "sourceUpdatedAt"
        | "sourcePlayerNumericId"
        | "sourcePlayerOptaId"
        | "raw"
        | "createdAt"
        | "updatedAt"
    >;
} {
    const team: Partial<MatchTeamStats> = {
        expectedGoals: asFloat(row.expectedGoals),
        expectedGoalsByShot: asFloat(row.expectedGoalsByShot),
        goals: asInt(row.Goal),
        assists: asInt(row.Assist),
        passes: asInt(row.passes),
        accuratePasses: asInt(row.accuratePasses),
        totalScoringAtt: asInt(row.totalScoringAtt),
        shotsOnTarget: asInt(row.OnTarget),
        shotsOffTarget: asInt(row.OffTarget),
        blockedShots: asInt(row.blockedShot),
        crosses: asInt(row.Cross),
        accurateCrosses: asInt(row.accurateCrosses),
        corners: asInt(row.Corner),
        shotsInsideArea: asInt(row.ShotInsidetheArea),
        shotsOutsideArea: asInt(row.ShotOutsidetheArea),
        dribbles: asInt(row.dribble),
        wonDribbles: asInt(row.wonDribble),
        longBalls: asInt(row.longBall),
        accurateLongBalls: asInt(row.accurateLongBall),
        tackles: asInt(row.tackles),
        tacklesSuccess: asInt(row.tacklesSuccess),
        ballPossessionPct: asFloat(row.ballPossession),
        foulsCommitted: asInt(row.foul),
        foulsDrawn: asInt(row.opponentFoul),
        duels: asInt(row.duel),
        duelsWon: asInt(row.duelWon),
        offsides: asInt(row.Offside),
        yellowCards: asInt(row.YellowCard),
        redCards: asInt(row.RedCard),
        touchesInOppBox: asInt(row.touchesInOppBox),
        possWonAtt3rd: asInt(row.possWonAtt3rd),
        bigChances: asInt(row.chanceTotal),
        concededGoals: asInt(row.CopedGoal),
        concededPenalties: asInt(row.CopedPenaltyShot),
        concededPenaltiesGoal: asInt(row.CopedPenaltyShot_Goal),
        savedShotsByGK: asInt(row.CopedAttemptOnTargetSavedbyGK),
        threatToGK: asInt(row.ThreatToGK),
        cleanSheet: asInt(row.cleanNet),
    };

    const player: Partial<MatchPlayerStats> = {
        expectedGoals: team.expectedGoals ?? null,
        expectedGoalsByShot: team.expectedGoalsByShot ?? null,
        goals: team.goals ?? null,
        assists: team.assists ?? null,
        passes: team.passes ?? null,
        accuratePasses: team.accuratePasses ?? null,
        totalScoringAtt: team.totalScoringAtt ?? null,
        shotsOnTarget: team.shotsOnTarget ?? null,
        shotsOffTarget: team.shotsOffTarget ?? null,
        blockedShots: team.blockedShots ?? null,
        crosses: team.crosses ?? null,
        accurateCrosses: team.accurateCrosses ?? null,
        corners: team.corners ?? null,
        shotsInsideArea: team.shotsInsideArea ?? null,
        shotsOutsideArea: team.shotsOutsideArea ?? null,
        dribbles: team.dribbles ?? null,
        wonDribbles: team.wonDribbles ?? null,
        longBalls: team.longBalls ?? null,
        accurateLongBalls: team.accurateLongBalls ?? null,
        tackles: team.tackles ?? null,
        tacklesSuccess: team.tacklesSuccess ?? null,
        ballPossessionPct: team.ballPossessionPct ?? null,
        foulsCommitted: team.foulsCommitted ?? null,
        foulsDrawn: team.foulsDrawn ?? null,
        duels: team.duels ?? null,
        duelsWon: team.duelsWon ?? null,
        offsides: team.offsides ?? null,
        yellowCards: team.yellowCards ?? null,
        redCards: team.redCards ?? null,
        touchesInOppBox: team.touchesInOppBox ?? null,
        possWonAtt3rd: team.possWonAtt3rd ?? null,
        bigChances: team.bigChances ?? null,

        minutesPlayed: asInt(row.totalMinutesPlayed),
        subIn: asInt(row.SubIn),
        subOut: asInt(row.SubOut),
    };

    return {
        team: team as MatchTeamStats,
        player: player as MatchPlayerStats,
    };
}

/** Upsert one team stats row. */
async function upsertTeamStats(
    prisma: PrismaClient,
    row: BambooStatsRow,
    match: Match,
    team: Team
): Promise<void> {
    const {team: metrics} = normalizeMetrics(row);
    const srcUpdated = fromEpochSec(row.updatedAt ?? null) ?? undefined;

    await prisma.matchTeamStats.upsert({
        where: {
            provider_externalId: {
                provider: SyncProvider.BAMBOO,
                externalId: row.id,
            },
        },
        create: {
            matchId: match.id,
            teamId: team.id,
            provider: SyncProvider.BAMBOO,
            externalId: row.id,
            sourceInstanceId: nonEmpty(row.instanceId) ?? undefined,
            sourceUpdatedAt: srcUpdated,
            raw: toInputJson(row),
            ...metrics,
        },
        update: {
            matchId: match.id,
            teamId: team.id,
            sourceInstanceId: nonEmpty(row.instanceId) ?? undefined,
            sourceUpdatedAt: srcUpdated ?? undefined,
            raw: toInputJson(row),
            ...metrics,
        },
    });
}

/** Upsert one player stats row (playerId >= 0). */
async function upsertPlayerStats(
    prisma: PrismaClient,
    row: BambooStatsRow,
    match: Match,
    team: Team
): Promise<void> {
    const {player: metrics} = normalizeMetrics(row);
    const srcUpdated = fromEpochSec(row.updatedAt ?? null) ?? undefined;

    let resolvedPlayerId: string | null = null;
    if (row.playerId >= 0) {
        resolvedPlayerId = await resolvePlayerIdByBambooNumericId(
            prisma,
            row.playerId
        );
    }

    await prisma.matchPlayerStats.upsert({
        where: {
            provider_externalId: {
                provider: SyncProvider.BAMBOO,
                externalId: row.id,
            },
        },
        create: {
            matchId: match.id,
            teamId: team.id,
            playerId: resolvedPlayerId ?? undefined,

            provider: SyncProvider.BAMBOO,
            externalId: row.id,

            sourceInstanceId: nonEmpty(row.instanceId) ?? undefined,
            sourceUpdatedAt: srcUpdated,
            sourcePlayerNumericId: row.playerId >= 0 ? row.playerId : undefined,
            sourcePlayerOptaId:
                typeof row.playerOptaId === "string"
                    ? nonEmpty(row.playerOptaId) ?? undefined
                    : typeof row.playerOptaId === "number"
                        ? String(row.playerOptaId)
                        : undefined,

            raw: toInputJson(row),
            ...metrics,
        },
        update: {
            matchId: match.id,
            teamId: team.id,
            playerId: resolvedPlayerId ?? undefined,

            sourceInstanceId: nonEmpty(row.instanceId) ?? undefined,
            sourceUpdatedAt: srcUpdated ?? undefined,
            sourcePlayerNumericId: row.playerId >= 0 ? row.playerId : undefined,
            sourcePlayerOptaId:
                typeof row.playerOptaId === "string"
                    ? nonEmpty(row.playerOptaId) ?? undefined
                    : typeof row.playerOptaId === "number"
                        ? String(row.playerOptaId)
                        : undefined,

            raw: toInputJson(row),
            ...metrics,
        },
    });
}

/** Aggregation result for computed scores per match (from team rows only). */
export type MatchScoreSummary = {
    matchId: string;
    gameId: number;
    goalsByTeamId: Record<string, number>; // key = Team.id (UUID string)
};

/**
 * Public seeder — fetch, resolve, and persist stats.
 * mode:
 *  - "all": team + player rows
 *  - "team-only": only team totals (playerId === -1)
 *  - "player-only": only player rows (playerId >= 0)
 *
 * Returns a summary of computed scores per match (from team rows).
 */
export async function seedMatchStatsFromBambooSmart(
    prisma: PrismaClient,
    tournamentId: number,
    seasonName: string,
    stage: string,
    mode: "all" | "team-only" | "player-only" = "all",
    opts?: { gameId?: number }
): Promise<MatchScoreSummary[]> {
    if (DEBUG) {
        console.info(
            `[Bamboo] Fetch stats t=${tournamentId} s=${seasonName} stage=${stage} mode=${mode}` +
            (opts?.gameId ? ` gameId=${opts.gameId}` : "")
        );
    }

    const rows = await fetchBambooStats(tournamentId, seasonName, stage, opts?.gameId);
    if (!rows.length) {
        console.warn(
            `[Bamboo] No stats rows for tournament ${tournamentId}, season ${seasonName}, stage ${stage}` +
            (opts?.gameId ? `, gameId=${opts.gameId}` : "")
        );
        return [];
    }

    const scoreAggByGame = new Map<number, MatchScoreSummary>();

    let processed = 0;
    for (const row of rows) {
        // Filter by mode early
        if (mode === "team-only" && row.playerId !== -1) continue;
        if (mode === "player-only" && row.playerId === -1) continue;

        const match = await resolveMatchByGameId(prisma, row.gameId);
        if (!match) {
            console.warn(
                `[Bamboo] Skip stats ${row.id} — match not found for gameId=${row.gameId}`
            );
            continue;
        }

        const team = await ensureTeamByExternalId(prisma, row.teamId);

        if (row.playerId === -1) {
            await upsertTeamStats(prisma, row, match, team);

            // Accumulate team goals into in-memory summary (from team totals)
            const existing = scoreAggByGame.get(row.gameId);
            const goals = asInt(row.Goal) ?? 0;
            if (existing) {
                existing.goalsByTeamId[team.id] = goals;
            } else {
                scoreAggByGame.set(row.gameId, {
                    matchId: match.id,
                    gameId: row.gameId,
                    goalsByTeamId: {[team.id]: goals},
                });
            }

            if (DEBUG) {
                console.log(
                    `[Bamboo] Accumulate score game=${row.gameId} teamId=${team.id} goals=${goals}`
                );
            }
        } else {
            await upsertPlayerStats(prisma, row, match, team);
        }

        processed += 1;
    }

    if (DEBUG) {
        console.info(`[Bamboo] Stats seeding completed. Rows processed: ${processed}.`);
    }

    return Array.from(scoreAggByGame.values());
}
