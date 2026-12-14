import prisma from "@/custom_utils/prisma";
import {signalAppBackend} from "@/custom_services/appSignal";
import {
    MatchStageType,
    MatchStatusType,
    PrismaClient,
} from "@/generated/prisma/client";

import {
    BAMBOO_STAGE,
    BAMBOO_TOURNAMENT_ID,
    CURRENT_SEASON,
    FAV_TEAM_ID,
} from "@/config/apiConfigs";

import {seedRoundsAndMatchesFromBambooSmart} from "@/../prisma/seeder/project/apiSeeds/roundsSeeder.smart";
import {seedStandingsFromBambooSmart} from "@/../prisma/seeder/project/apiSeeds/standingsSeeder.smart";
import {seedTeamsFromBambooSmart} from "@/../prisma/seeder/project/apiSeeds/teamsSeeder.smart";
import {seedPlayersFromBambooSmart} from "@/../prisma/seeder/project/apiSeeds/playersSeeder.smart";
import {seedMatchStatsFromBambooSmart} from "@/../prisma/seeder/project/apiSeeds/statsSeeder.smart";
import {seedBambooPlayerStatsByLoop} from "@/../prisma/seeder/project/apiSeeds/playerStatsSeeder.smart";
import logger from "@/custom_services/logger";

/* -------------------- config -------------------- */
const LEAGUE_EXT_ID: number = Number(BAMBOO_TOURNAMENT_ID);
const SEASON = CURRENT_SEASON;
const STAGE = BAMBOO_STAGE || "RegularSeason";

const FAST_MS = 60_000;
const SLOW_MS = 10 * 60_000;

const STANDINGS_FAST_MS = 60_000;
const STANDINGS_SLOW_MS = 10 * 60_000;

const TEAMS_EVERY_MS = 12 * 60 * 60_000;
const PLAYERS_EVERY_MS = 6 * 60 * 60_000;

const POST_MATCH_BOOST_MS = 30 * 60_000;
const MAX_JITTER_MS = 10_000;

/** Stats-specific adaptive intervals */
const STATS_SUPER_FAST_MS = 20_000;
const STATS_FAST_MS = 30_000;
const STATS_MEDIUM_MS = 3 * 60_000;
const STATS_SLOW_MS = 30 * 60_000;

/* ---------------- internal state -------------- */
type TaskName = "rounds" | "standings" | "teams" | "players" | "stats";
const inFlight = new Map<TaskName, boolean>();
const timers = new Set<NodeJS.Timeout>();
let stopped = false;

const workerPrisma: PrismaClient = prisma;

const jitter = (ms: number) => ms + Math.floor(Math.random() * MAX_JITTER_MS);

async function runWithLock(name: TaskName, fn: () => Promise<void>) {
    if (inFlight.get(name)) return;
    inFlight.set(name, true);
    try {
        await fn();
        logger.rateLimit("info", `ok-${name}`, 5 * 60_000, `[auto-sync] ${name}: ok`);
        // The mobile app's backend reads the same tables; this tells it to read them now.
        await signalAppBackend(name);
    } catch (err) {
        logger.error(`[auto-sync] ${name} failed: ${(err as Error).message}`);
    } finally {
        inFlight.set(name, false);
    }
}

async function isMatchWindow(now = new Date()): Promise<boolean> {
    const before = new Date(now.getTime() - 15 * 60_000);
    const after = new Date(now.getTime() + 120 * 60_000);
    const recentlyFinishedAfter = new Date(now.getTime() - POST_MATCH_BOOST_MS);

    const cnt = await workerPrisma.match.count({
        where: {
            season: {code: SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            league: {externalNumericId: LEAGUE_EXT_ID},
            OR: [
                {status: MatchStatusType.LIVE},
                {dateUtc: {gte: before, lte: after}},
                {
                    AND: [
                        {status: MatchStatusType.FINISHED},
                        {dateUtc: {gte: recentlyFinishedAfter, lte: now}},
                    ],
                },
            ],
        },
    });

    return cnt > 0;
}

async function getStatsDelay(now = new Date()): Promise<number> {
    const before = new Date(now.getTime() - 15 * 60_000);
    const after = new Date(now.getTime() + 120 * 60_000);
    const recentlyFinishedAfter = new Date(now.getTime() - POST_MATCH_BOOST_MS);
    const soon = new Date(now.getTime() + 6 * 60 * 60_000);

    const activeOrWindowCount = await workerPrisma.match.count({
        where: {
            season: {code: SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            league: {externalNumericId: LEAGUE_EXT_ID},
            OR: [
                {status: MatchStatusType.LIVE},
                {dateUtc: {gte: before, lte: after}},
                {
                    AND: [
                        {status: MatchStatusType.FINISHED},
                        {dateUtc: {gte: recentlyFinishedAfter, lte: now}},
                    ],
                },
            ],
        },
    });

    if (activeOrWindowCount > 8) return STATS_SUPER_FAST_MS;
    if (activeOrWindowCount > 0) return STATS_FAST_MS;

    const upcomingCount = await workerPrisma.match.count({
        where: {
            season: {code: SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            league: {externalNumericId: LEAGUE_EXT_ID},
            dateUtc: {gt: now, lte: soon},
        },
    });

    if (upcomingCount > 0) return STATS_MEDIUM_MS;
    return STATS_SLOW_MS;
}

/* ------------------- tasks ------------------- */
async function syncRounds() {
    await seedRoundsAndMatchesFromBambooSmart(workerPrisma, LEAGUE_EXT_ID, SEASON, STAGE);
}

async function syncStandings() {
    await seedStandingsFromBambooSmart(workerPrisma, LEAGUE_EXT_ID, SEASON);
}

async function syncTeams() {
    await seedTeamsFromBambooSmart(workerPrisma, LEAGUE_EXT_ID);
}

/**
 * Returns all externalNumericId values for teams that belong to the current league.
 */
async function listLeagueTeamExternalIds(): Promise<number[]> {
    const teams = await workerPrisma.team.findMany({
        where: {
            externalNumericId: {not: null},
            currentLeague: {externalNumericId: LEAGUE_EXT_ID},
        },
        select: {externalNumericId: true},
    });

    return teams
        .map(t => t.externalNumericId)
        .filter((id): id is number => typeof id === "number" && Number.isFinite(id));
}

async function syncPlayers() {
    // Prefer syncing all teams in the league. If none found yet, fallback to FAV_TEAM_ID.
    const teamIds = await listLeagueTeamExternalIds();
    const idsToSync: number[] =
        teamIds.length > 0 ? teamIds : [FAV_TEAM_ID];

    for (const teamExtId of idsToSync) {
        await seedPlayersFromBambooSmart(workerPrisma, teamExtId, {ensureTeam: false});
    }
}

/**
 * Stats sync strategy:
 * 1) Players: per-player loop using PlayerSyncMeta (precise, links to Player).
 * 2) Teams: wide scan filtered to team-only rows to update MatchTeamStats.
 */
// Narrow the stats fetch to hot games (LIVE / near start / just finished)
async function listHotGameIds(now: Date = new Date()): Promise<number[]> {
    const before = new Date(now.getTime() - 15 * 60_000);
    const after = new Date(now.getTime() + 120 * 60_000);
    const recentlyFinishedAfter = new Date(now.getTime() - POST_MATCH_BOOST_MS);

    const hot = await workerPrisma.match.findMany({
        where: {
            season: {code: SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            league: {externalNumericId: LEAGUE_EXT_ID},
            OR: [
                {status: MatchStatusType.LIVE},
                {dateUtc: {gte: before, lte: after}},
                {
                    AND: [
                        {status: MatchStatusType.FINISHED},
                        {dateUtc: {gte: recentlyFinishedAfter, lte: now}},
                    ],
                },
            ],
        },
        select: {externalNumericId: true},
    });

    return hot
        .map(m => m.externalNumericId)
        .filter((id): id is number => Number.isFinite(id));
}

async function syncStats() {
    // 1) Per-player loop to keep player links fresh
    await seedBambooPlayerStatsByLoop(workerPrisma, LEAGUE_EXT_ID, SEASON, STAGE);

    // 2) Team totals focused sync for hot games, to surface live scores fast
    const hotIds = await listHotGameIds();
    if (hotIds.length > 0) {
        // Pull team totals per game to minimize payload and speed up writes
        for (const gid of hotIds) {
            await seedMatchStatsFromBambooSmart(
                workerPrisma,
                LEAGUE_EXT_ID,
                SEASON,
                STAGE,
                "team-only",
                {gameId: gid}
            );
        }
    } else {
        // Fallback wide scan when there is no hot game window
        await seedMatchStatsFromBambooSmart(
            workerPrisma,
            LEAGUE_EXT_ID,
            SEASON,
            STAGE,
            "team-only"
        );
    }
}

/* --------------- adaptive loops --------------- */
function loopAdaptive(
    name: TaskName,
    getDelay: () => Promise<number>,
    job: () => Promise<void>,
) {
    const tick = async () => {
        if (stopped) return;
        let delay = SLOW_MS;
        try {
            await runWithLock(name, job);
            if (stopped) return;
            delay = await getDelay();
        } catch (e) {
            logger.error(`[auto-sync] tick error (${name}); retrying: ${(e as Error).message}`);
        } finally {
            if (!stopped) {
                const t = setTimeout(() => {
                    timers.delete(t);
                    void tick();
                }, jitter(delay));
                timers.add(t);
            }
        }
    };
    void tick();
}

export function startBambooAutoSync(): void {
    if (stopped) return;
    logger.info(`[auto-sync] starting league=${LEAGUE_EXT_ID}, season=${SEASON}, stage=${STAGE}`);

    // Boot warm-up (non-blocking)
    runWithLock("teams", syncTeams);
    runWithLock("players", syncPlayers);

    loopAdaptive("rounds", async () => (await isMatchWindow()) ? FAST_MS : SLOW_MS, syncRounds);
    loopAdaptive("standings", async () => (await isMatchWindow()) ? STANDINGS_FAST_MS : STANDINGS_SLOW_MS, syncStandings);
    loopAdaptive("stats", () => getStatsDelay(), syncStats);

    (async function loopTeams() {
        if (stopped) return;
        await runWithLock("teams", syncTeams);
        if (stopped) return;
        const t = setTimeout(loopTeams, jitter(TEAMS_EVERY_MS));
        timers.add(t);
    })();

    (async function loopPlayers() {
        if (stopped) return;
        await runWithLock("players", syncPlayers);
        if (stopped) return;
        const t = setTimeout(loopPlayers, jitter(PLAYERS_EVERY_MS));
        timers.add(t);
    })();

    const shutdown = async (sig: string) => {
        if (stopped) return;
        logger.warn(`[auto-sync] received ${sig}, shutting down...`);
        stopped = true;
        for (const t of timers) clearTimeout(t);
        timers.clear();
        try {
            await workerPrisma.$disconnect();
        } finally {
            process.exit(0);
        }
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
}
