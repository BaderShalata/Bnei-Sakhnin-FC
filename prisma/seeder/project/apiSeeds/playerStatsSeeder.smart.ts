import {
    Prisma,
    PrismaClient,
    SyncProvider,
    Match,
    Team,
    MatchPlayerStats,
    Player,
    PlayerSyncMeta,
} from "@/generated/prisma/client";
import {BAMBOO_API_IID} from "@/config/apiConfigs";
import {BASE_BACKEND_API} from "@/constants";

/** Endpoint configuration */
const API_PATH = "/api/football/stats";

/** Behavior flags */
const DEBUG = true;
const CREATE_MISSING_PLAYERS = true; // set false if you never want to auto-create Player + PlayerSyncMeta

/** Shared input/output helpers (no `any`). */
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

/** Strongly typed shape for Bamboo stats rows (subset we use). */
type CommonFields = {
    id: string;
    instanceId?: string | null;
    createdAt?: number | null;
    updatedAt?: number | null;

    playerId: number; // -1 team totals, >=0 player
    playerOptaId?: number | string | null;

    teamId: number;
    teamOptaId?: string | null;

    gameId: number;
    gameOptaId?: string | null;

    round?: number | null;
    seasonName?: string | null; // e.g. "25/26"
    stage?: string | null; // e.g. "RegularSeason"
    tournamentId?: number | null; // e.g. 902
};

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
    ballPossession?: number | null;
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

    CopedGoal?: number | null;
    CopedPenaltyShot?: number | null;
    CopedPenaltyShot_Goal?: number | null;
    CopedAttemptOnTargetSavedbyGK?: number | null;
    ThreatToGK?: number | null;
    cleanNet?: number | null;

    totalMinutesPlayed?: number | null;
    SubIn?: number | null;
    SubOut?: number | null;
};

type BambooStatsRow = CommonFields &
    KnownMetrics & {
    [k: string]: unknown; // keep additional keys strongly opaque
};

type BambooStatsResponse = {
    data?: Record<string, BambooStatsRow>;
};

/** Normalize metrics for MatchPlayerStats columns. */
function normalizePlayerMetrics(row: BambooStatsRow): Omit<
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
> {
    return {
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

        minutesPlayed: asInt(row.totalMinutesPlayed),
        subIn: asInt(row.SubIn),
        subOut: asInt(row.SubOut),
    } as Omit<MatchPlayerStats, /* excluded above */ never>;
}

/** Fetch stats from Bamboo with a strict filter (player-based loop). */
async function fetchBambooPlayerStats(
    playerNumericId: number,
    tournamentId: number,
    seasonName: string,
    stage: string
): Promise<BambooStatsRow[]> {
    const url = new URL(API_PATH, BASE_BACKEND_API);
    url.searchParams.set("format", "json");
    url.searchParams.set("iid", BAMBOO_API_IID);
    url.searchParams.set(
        "filter",
        JSON.stringify({tournamentId, seasonName, stage, playerId: playerNumericId})
    );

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

/** Persistence helpers */
async function ensureTeamByExternalId(
    prisma: PrismaClient,
    externalNumericId: number
): Promise<Team> {
    const found = await prisma.team.findFirst({where: {externalNumericId}});
    if (found) return found;

    return prisma.team.create({
        data: {externalNumericId},
    });
}

async function resolveMatchByGameId(
    prisma: PrismaClient,
    gameId: number
): Promise<Match | null> {
    return prisma.match.findFirst({where: {externalNumericId: gameId}});
}

/** Resolve or create Player + PlayerSyncMeta (provider=BAMBOO, externalId=String(n)). */
type PlayerMetaLite = Prisma.PlayerSyncMetaGetPayload<{
    select: { id: true; playerId: true; externalId: true };
}>;

async function ensurePlayerWithMeta(
    prisma: PrismaClient,
    bambooPlayerNumericId: number,
    createIfMissing: boolean
): Promise<{ playerId: string | null; meta: PlayerMetaLite | null }> {
    const externalId = String(bambooPlayerNumericId);
    const existing = await prisma.playerSyncMeta.findUnique({
        where: {
            provider_externalId: {
                provider: SyncProvider.BAMBOO,
                externalId,
            },
        },
        select: {id: true, playerId: true, externalId: true},
    });

    if (existing) return {playerId: existing.playerId, meta: existing};

    if (!createIfMissing) return {playerId: null, meta: null};

    // Create a minimal Player and attach a PlayerSyncMeta
    const player: Player = await prisma.player.create({
        data: {},
    });

    const meta: PlayerSyncMeta = await prisma.playerSyncMeta.create({
        data: {
            playerId: player.id,
            provider: SyncProvider.BAMBOO,
            externalId,
            lastImportedAt: new Date(),
        },
    });

    return {
        playerId: player.id,
        meta: {id: meta.id, playerId: player.id, externalId: meta.externalId},
    };
}

/** Upsert one player's stats row. */
async function upsertPlayerStats(
    prisma: PrismaClient,
    row: BambooStatsRow,
    match: Match,
    team: Team,
    resolvedPlayerId: string | null
): Promise<void> {
    const metrics = normalizePlayerMetrics(row);
    const srcUpdated = fromEpochSec(row.updatedAt ?? null) ?? undefined;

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

/** The class that loops over players and seeds their stats. */
export class BambooPlayerStatsSeeder {
    private readonly prisma: PrismaClient;

    constructor(prisma: PrismaClient) {
        this.prisma = prisma;
    }

    /** Loop over all PlayerSyncMeta[BAMBOO] and ingest stats for each one. */
    public async seedAllPlayersStats(
        tournamentId: number,
        seasonName: string,
        stage: string
    ): Promise<void> {
        if (DEBUG) {
            console.info(
                `[Bamboo] Player stats seeding (loop over players) t=${tournamentId} s=${seasonName} stage=${stage}`
            );
        }

        const metas = await this.prisma.playerSyncMeta.findMany({
            where: {
                provider: SyncProvider.BAMBOO,
                disabledAutoSync: false,
            },
            select: {
                playerId: true,
                externalId: true,
            },
        });

        let processedRows = 0;
        for (const meta of metas) {
            const numericId = Number(meta.externalId);
            if (!Number.isFinite(numericId)) {
                console.warn(
                    `[Bamboo] Skip player with non-numeric externalId=${meta.externalId}`
                );
                continue;
            }

            let rows: BambooStatsRow[] = [];
            try {
                rows = await fetchBambooPlayerStats(
                    numericId,
                    tournamentId,
                    seasonName,
                    stage
                );
            } catch (e) {
                console.error(
                    `[Bamboo] Fetch failed for playerId=${numericId}: ${(e as Error).message}`
                );
                continue;
            }

            for (const row of rows) {
                try {
                    if (row.playerId < 0) {
                        // Defensive: player loop should not return team totals.
                        continue;
                    }

                    const match = await resolveMatchByGameId(this.prisma, row.gameId);
                    if (!match) {
                        console.warn(
                            `[Bamboo] Skip stats ${row.id} — match not found for gameId=${row.gameId}`
                        );
                        continue;
                    }

                    const team = await ensureTeamByExternalId(this.prisma, row.teamId);

                    // We already know this player's meta; use it directly.
                    const resolvedPlayerId = meta.playerId ?? null;

                    await upsertPlayerStats(
                        this.prisma,
                        row,
                        match,
                        team,
                        resolvedPlayerId
                    );
                    processedRows += 1;
                } catch (e) {
                    console.error(
                        `[Bamboo] Failed to upsert stats ${row.id}: ${(e as Error).message}`
                    );
                }
            }
        }

        if (DEBUG) {
            console.info(
                `[Bamboo] Player stats seeding completed. Rows processed: ${processedRows}.`
            );
        }
    }

    /**
     * Wide-scan mode (optional): fetch all rows once for the tournament/season/stage,
     * auto-create Player + PlayerSyncMeta when missing, then upsert player stats.
     * Useful when you do not have metas yet and want to populate playerSyncMeta[] as you go.
     */
    public async seedByScanningAllRows(
        tournamentId: number,
        seasonName: string,
        stage: string
    ): Promise<void> {
        const url = new URL(API_PATH, BASE_BACKEND_API);
        url.searchParams.set("format", "json");
        url.searchParams.set("iid", BAMBOO_API_IID);
        url.searchParams.set(
            "filter",
            JSON.stringify({tournamentId, seasonName, stage})
        );

        if (DEBUG) console.log(`[Bamboo] GET (wide scan) ${url.toString()}`);

        const res = await fetch(url.toString(), {
            method: "GET",
            headers: {Accept: "application/json"},
            cache: "no-store",
        });
        if (!res.ok) {
            throw new Error(`Bamboo stats API ${res.status}: ${await res.text()}`);
        }

        const json = (await res.json()) as BambooStatsResponse;
        const rows = Object.values(json?.data ?? {}).filter(Boolean);

        let processed = 0;
        for (const row of rows) {
            // Only players (skip team totals)
            if (row.playerId < 0) continue;

            try {
                const match = await resolveMatchByGameId(this.prisma, row.gameId);
                if (!match) {
                    console.warn(
                        `[Bamboo] Skip stats ${row.id} — match not found for gameId=${row.gameId}`
                    );
                    continue;
                }

                const team = await ensureTeamByExternalId(this.prisma, row.teamId);

                const {playerId: ensuredPlayerId} = await ensurePlayerWithMeta(
                    this.prisma,
                    row.playerId,
                    CREATE_MISSING_PLAYERS
                );

                await upsertPlayerStats(
                    this.prisma,
                    row,
                    match,
                    team,
                    ensuredPlayerId
                );
                processed += 1;
            } catch (e) {
                console.error(
                    `[Bamboo] Failed to upsert stats ${row.id}: ${(e as Error).message}`
                );
            }
        }

        if (DEBUG) {
            console.info(
                `[Bamboo] Wide-scan player stats seeding completed. Rows processed: ${processed}.`
            );
        }
    }
}

/** Convenience function if you prefer functional API over class instantiation. */
export async function seedBambooPlayerStatsByLoop(
    prisma: PrismaClient,
    tournamentId: number,
    seasonName: string,
    stage: string
): Promise<void> {
    const seeder = new BambooPlayerStatsSeeder(prisma);
    await seeder.seedAllPlayersStats(tournamentId, seasonName, stage);
}

export async function seedBambooPlayerStatsByScan(
    prisma: PrismaClient,
    tournamentId: number,
    seasonName: string,
    stage: string
): Promise<void> {
    const seeder = new BambooPlayerStatsSeeder(prisma);
    await seeder.seedByScanningAllRows(tournamentId, seasonName, stage);
}
