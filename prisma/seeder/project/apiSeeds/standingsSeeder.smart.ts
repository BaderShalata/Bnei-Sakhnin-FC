import {
    PrismaClient,
    Prisma,
    MatchStageType,
    League,
    Season,
    Team,
} from "@/generated/prisma/client";
import {BAMBOO_API_IID} from "@/config/apiConfigs";
import {BASE_BACKEND_API} from "@/constants";

/* ------------------ Config ------------------ */
const API_PATH = "/api/football/standings";
const DEBUG = true;

/* ------------------ Types ------------------- */
type BambooStandingRow = {
    id: number;                 // team external numeric id
    position?: number;
    points?: number;
    goalsScored?: number;
    goalsReceived?: number;
    losses?: number;
    draws?: number;
    wins?: number;
    gamesCount?: number;
    name?: string | null;
    hebrewName?: string | null;
    arabicName?: string | null;
    penaltyPoints?: number | null;
};

type BambooStandingsResponse = {
    // e.g. { "RegularSeason": [ rows... ], "ChampionshipRound": [ ... ] }
    data?: Record<string, BambooStandingRow[]>;
};

/* ------------------ Utils ------------------- */
const toInputJson = (v: unknown): Prisma.InputJsonValue =>
    JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null): string | null => {
    const x = (s ?? "").trim();
    return x.length ? x : null;
};

function mapStageType(stage?: string | null): MatchStageType {
    const s = (stage ?? "").toLowerCase();
    if (s === "regularseason" || s === "regular_season") return MatchStageType.REGULAR_SEASON;
    if (s.includes("play")) return MatchStageType.PLAYOFFS;
    if (s.includes("cup")) return MatchStageType.CUP;
    if (s.includes("qualif")) return MatchStageType.QUALIFICATION;
    if (s.includes("champ")) return MatchStageType.CHAMPIONSHIP_ROUND;
    if (s.includes("releg")) return MatchStageType.RELEGATION_ROUND;
    return MatchStageType.UNKNOWN;
}

/* --------------- External fetch -------------- */
async function fetchBambooStandings(
    tournamentId: number,
    seasonName: string
): Promise<Record<string, BambooStandingRow[]>> {
    const url = new URL(API_PATH, BASE_BACKEND_API);
    url.searchParams.set("format", "json");
    url.searchParams.set("iid", BAMBOO_API_IID);
    url.searchParams.set("filter", JSON.stringify({tournamentId, seasonName}));

    if (DEBUG) console.info(`[Bamboo] Standings URL: ${url.toString()}`);
    // ==> https://cdnapi.bamboo-video.com/api/football/standings?format=json&iid=...&filter=...

    const res = await fetch(url.toString(), {
        method: "GET",
        headers: {Accept: "application/json"},
        cache: "no-store",
    });
    if (!res.ok) {
        throw new Error(`Bamboo standings API ${res.status}: ${await res.text()}`);
    }
    const json = (await res.json()) as BambooStandingsResponse;
    return json?.data ?? {};
}

/* --------------- Ensure helpers -------------- */
async function ensureLeague(
    prisma: PrismaClient,
    extId: number,
    // standings payload does not include tournamentName; keep optional
    tournamentName?: string | null
): Promise<League> {
    const found = await prisma.league.findFirst({where: {externalNumericId: extId}});
    if (found) return found;

    return prisma.league.create({
        data: {
            externalNumericId: extId,
            name: toInputJson({eng: nonEmpty(tournamentName) ?? undefined}),
        },
    });
}

async function ensureSeason(prisma: PrismaClient, code: string): Promise<Season> {
    const found = await prisma.season.findFirst({where: {code}});
    if (found) return found;

    const m = code.match(/^(\d{2})\/(\d{2})$/);
    let startYear: number | null = null;
    let endYear: number | null = null;
    if (m) {
        const s = Number(m[1]), e = Number(m[2]);
        startYear = s <= 29 ? 2000 + s : 1900 + s;
        endYear = e <= 29 ? 2000 + e : 1900 + e;
    }

    return prisma.season.create({
        data: {code, startYear: startYear ?? undefined, endYear: endYear ?? undefined},
    });
}

async function ensureTeamFromStandingRow(
    prisma: PrismaClient,
    row: BambooStandingRow,
    league: League | null = null
): Promise<Team> {
    const extId = row?.id;
    if (!Number.isFinite(extId)) {
        throw new Error(`Invalid team id in standings: ${row?.id}`);
    }

    const found = await prisma.team.findFirst({where: {externalNumericId: extId}});
    if (found) return found;

    const leagueIdToAttach = league?.id ?? null;

    return prisma.team.create({
        data: {
            externalNumericId: extId,
            name: toInputJson({
                eng: nonEmpty(row?.name) ?? undefined,
                heb: nonEmpty(row?.hebrewName) ?? undefined,
                ara: nonEmpty(row?.arabicName) ?? undefined,
            }),
            ...(leagueIdToAttach ? {currentLeague: {connect: {id: leagueIdToAttach}}} : {}),
        },
    });
}

async function ensureTeamSeasonLink(
    prisma: PrismaClient,
    team: Team,
    season: Season,
    league: League
): Promise<void> {
    const exists = await prisma.teamSeasonLeague.findFirst({
        where: {teamId: team.id, seasonId: season.id},
    });
    if (exists) return;

    await prisma.teamSeasonLeague.create({
        data: {teamId: team.id, seasonId: season.id, leagueId: league.id},
    });
}

/* ---------------- Upsert standing ---------------- */
async function upsertLeagueStanding(
    prisma: PrismaClient,
    args: {
        league: League;
        season: Season;
        stage: MatchStageType;
        team: Team;
        row: BambooStandingRow;
    }
) {
    const {league, season, stage, team, row} = args;

    const goalsFor = row.goalsScored ?? 0;
    const goalsAgainst = row.goalsReceived ?? 0;
    const goalDiff = goalsFor - goalsAgainst;

    await prisma.leagueStanding.upsert({
        where: {
            leagueId_seasonId_stage_teamId: {
                leagueId: league.id,
                seasonId: season.id,
                stage,
                teamId: team.id,
            },
        },
        update: {
            position: row.position ?? 0,
            points: row.points ?? 0,
            gamesCount: row.gamesCount ?? 0,
            wins: row.wins ?? 0,
            draws: row.draws ?? 0,
            losses: row.losses ?? 0,
            goalsFor,
            goalsAgainst,
            goalDiff,
            penaltyPoints: row.penaltyPoints ?? null,
        },
        create: {
            leagueId: league.id,
            seasonId: season.id,
            stage,
            teamId: team.id,

            position: row.position ?? 0,
            points: row.points ?? 0,
            gamesCount: row.gamesCount ?? 0,
            wins: row.wins ?? 0,
            draws: row.draws ?? 0,
            losses: row.losses ?? 0,
            goalsFor,
            goalsAgainst,
            goalDiff,
            penaltyPoints: row.penaltyPoints ?? null,
        },
    });
}

/* ---------------- Public seeder ---------------- */
export async function seedStandingsFromBambooSmart(
    prisma: PrismaClient,
    tournamentId: number,   // e.g., 902
    seasonName: string      // e.g., "25/26"
): Promise<void> {
    if (DEBUG) console.info(`[Bamboo] Fetch standings t=${tournamentId} s=${seasonName}`);
    const byStage = await fetchBambooStandings(tournamentId, seasonName);

    const league = await ensureLeague(prisma, tournamentId, /* tournamentName? */ undefined);
    const season = await ensureSeason(prisma, seasonName);

    const stages = Object.keys(byStage);
    if (!stages.length) {
        console.warn(`[Bamboo] No standings returned for tournament ${tournamentId}, season ${seasonName}`);
        return;
    }

    for (const stageKey of stages) {
        const stageType = mapStageType(stageKey);
        const rows = (byStage[stageKey] ?? []).filter(Boolean);

        for (const row of rows) {
            try {
                const team = await ensureTeamFromStandingRow(prisma, row, league);
                await ensureTeamSeasonLink(prisma, team, season, league);
                await upsertLeagueStanding(prisma, {league, season, stage: stageType, team, row});
            } catch (e) {
                console.error(`[Bamboo] Standing upsert failed (team extId=${row?.id}): ${(e as Error).message}`);
            }
        }

        if (DEBUG) console.info(`[Bamboo] Stage ${stageKey} (${stageType}) processed (${rows.length} rows).`);
    }

    if (DEBUG) console.info(`[Bamboo] Standings seeding completed.`);
}
