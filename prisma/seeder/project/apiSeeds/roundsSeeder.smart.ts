import {
    PrismaClient,
    Prisma,
    SyncProvider,
    MatchStatusType,
    MatchStageType,
    League,
    Season,
    Stadium,
    Team,
    Match,
    MatchRound,
    MatchSyncMeta,
} from "@/generated/prisma/client";
import {unlockedMatchData} from "@/custom_utils/adminMatches";
import {BAMBOO_API_IID} from "@/config/apiConfigs";
import {BASE_BACKEND_API} from "@/constants";

// ------------------ Config ------------------
const API_PATH = "/api/football/round";
const DEBUG = true;

type BambooTeamObj = {
    name?: string | null;
    hebrewName?: string | null;
    arabicName?: string | null;
    leagues?: Record<string, number> | null;
    leagueId?: number | null;
    optaId?: string | null;
    color?: string | null;
    secondaryColor?: string | null;
    goalieColor?: string | null;
    playerColor?: string | null;
    stadiumId?: number | { id: number } | null;
    hebrewFullName?: string | null;
    hebrewCoachName?: string | null;
    logoUrl?: string | null;
    id?: number | null;
    _id?: { $id?: string } | null;
};

type BambooStadiumObj = {
    id?: number | null;
    name?: string | null;
    hebrewName?: string | null;
    arabicName?: string | null;
    _id?: { $id?: string } | null;
};

type BambooGame = {
    id: number;
    status?: number | null;
    homeTeamId?: BambooTeamObj | number | null;
    awayTeamId?: BambooTeamObj | number | null;
    stadiumId?: BambooStadiumObj | number | null;

    league?: number | null;     // tournamentId again
    round?: number | null;
    stage?: string | null;      // "RegularSeason"

    homeScore?: number | string | null;
    awayScore?: number | string | null;

    date?: { sec?: number | null; usec?: number | null } | null;
    stringDate?: string | null; // "23.08.25"
    day?: number | null;        // 0..6
    hour?: string | null;       // "20:15"

    refereeId?: number | null;
    currentMinute?: number | null;

    season?: string | null;     // "25/26"
    optaId?: string | null;
    engineURL?: string | null;

    instanceId?: string | null;
};

type BambooRound = {
    name?: string | null;                 // e.g. "1"
    tournamentId?: number | null;         // 902
    tournamentName?: string | null;       // "Ligat Ha Al"
    seasonName?: string | null;           // "25/26"
    categoryId?: number | null;           // 896
    categoryName?: string | null;         // "Israel"
    startDate?: string | null;            // "23.08.25"
    stage?: string | null;                // "RegularSeason"
    id?: number | null;                   // round number
    games?: {
        objects?: Record<string, BambooGame>;
        totalCount?: number | null;
    } | null;
    instanceId?: string | null;
};

type BambooRoundsResponse = { data?: BambooRound[]; meta?: { total?: number } };

// ------------------ Utils ------------------
const toInputJson = (v: unknown): Prisma.InputJsonValue =>
    JSON.parse(JSON.stringify(v ?? null)) as Prisma.InputJsonValue;

const nonEmpty = (s?: string | null) => {
    const x = (s ?? "").trim();
    return x.length ? x : null;
};

const parseDateFromSec = (sec?: number | null): Date | null =>
    typeof sec === "number" && Number.isFinite(sec) ? new Date(sec * 1000) : null;

const parseRoundStart = (ddmmyy?: string | null): Date | null => {
    // "23.08.25" -> UTC midnight
    const s = nonEmpty(ddmmyy);
    if (!s) return null;
    const m = s.match(/^(\d{2})\.(\d{2})\.(\d{2})$/);
    if (!m) return null;
    const d = Number(m[1]), mo = Number(m[2]), yy = Number(m[3]);
    const yyyy = yy <= 29 ? 2000 + yy : 1900 + yy;
    const dt = new Date(Date.UTC(yyyy, mo - 1, d));
    return Number.isNaN(dt.getTime()) ? null : dt;
};

const toNullableInt = (v: unknown): number | null => {
    if (typeof v === "number" && Number.isFinite(v)) {
        return Math.trunc(v);
    }
    if (typeof v === "string") {
        const trimmed = v.trim();
        if (!trimmed) return null;
        const n = Number(trimmed);
        if (Number.isFinite(n)) {
            return Math.trunc(n);
        }
        return null;
    }
    return null;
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

function mapStatusType(raw?: number | null, currentMinute?: number | null): MatchStatusType {
    // Bamboo commonly uses: 1 scheduled, 2 live, 3 finished (heuristic)
    if (raw == null) return MatchStatusType.UNKNOWN;
    if (raw === 1) return MatchStatusType.SCHEDULED;
    if (raw === 2) return MatchStatusType.LIVE;
    if (raw === 3) return MatchStatusType.FINISHED;
    // Fallback
    if (currentMinute && currentMinute > 0 && currentMinute < 120) return MatchStatusType.LIVE;
    return MatchStatusType.UNKNOWN;
}

// ------------------ External fetch ------------------
async function fetchBambooRounds(tournamentId: number, seasonName: string, stage: string) {
    const url = new URL(API_PATH, BASE_BACKEND_API);
    url.searchParams.set("format", "json");
    url.searchParams.set("iid", BAMBOO_API_IID);
    url.searchParams.set("filter", JSON.stringify({ tournamentId, seasonName, stage }));

    console.log(url.toString());
    // ==> https://cdnapi.bamboo-video.com/api/football/round?format=json&iid=...&filter=...

    const res = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
    });
    if (!res.ok) throw new Error(`Bamboo round API ${res.status}: ${await res.text()}`);
    const data = (await res.json()) as BambooRoundsResponse;
    return (data?.data ?? []).filter(Boolean);
}

// ------------------ Ensure helpers ------------------
async function ensureLeague(
    prisma: PrismaClient,
    extId: number,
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

    // try to populate start/end year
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

async function ensureStadium(prisma: PrismaClient, st?: BambooStadiumObj | number | null): Promise<Stadium | null> {
    let extId: number | null = null;
    let name: string | null = null, heb: string | null = null, ara: string | null = null;
    if (!st) return null;

    if (typeof st === "number") {
        extId = st;
    } else {
        extId = st?.id ?? null;
        name = nonEmpty(st?.name);
        heb = nonEmpty(st?.hebrewName);
        ara = nonEmpty(st?.arabicName);
    }
    if (!extId) return null;

    const found = await prisma.stadium.findFirst({where: {externalNumericId: extId}});
    if (found) return found;

    return prisma.stadium.create({
        data: {
            externalNumericId: extId,
            name: toInputJson({eng: name ?? undefined, heb: heb ?? undefined, ara: ara ?? undefined}),
            mongoObjectId: (typeof st === "object" ? st?._id?.$id ?? null : null) ?? undefined,
        },
    });
}

async function ensureTeamFromGameTeam(
    prisma: PrismaClient,
    t?: BambooTeamObj | number | null,
    league: League | null = null
): Promise<Team | null> {
    let extId: number | null = null;
    let obj: BambooTeamObj | null = null;

    if (!t) return null;
    if (typeof t === "number") {
        extId = t;
    } else {
        obj = t;
        extId = obj?.id ?? null;
    }
    if (!extId) return null;

    const found = await prisma.team.findFirst({where: {externalNumericId: extId}});
    if (found) return found;

    const leagueIdToAttach = league?.id ?? null;

    return prisma.team.create({
        data: {
            externalNumericId: extId,
            mongoObjectId: obj?._id?.$id ?? undefined,
            optaId: obj?.optaId ?? undefined,
            name: toInputJson({
                eng: nonEmpty(obj?.name) ?? undefined,
                heb: nonEmpty(obj?.hebrewName) ?? undefined,
                ara: nonEmpty(obj?.arabicName) ?? undefined,
            }),
            fullName: toInputJson({heb: nonEmpty(obj?.hebrewFullName) ?? undefined}),
            coachName: toInputJson({heb: nonEmpty(obj?.hebrewCoachName) ?? undefined}),
            primaryColor: nonEmpty(obj?.color) ?? undefined,
            secondaryColor: nonEmpty(obj?.secondaryColor) ?? undefined,
            goalieColor: nonEmpty(obj?.goalieColor) ?? undefined,
            playerColor: nonEmpty(obj?.playerColor) ?? undefined,
            logoUrl: nonEmpty(obj?.logoUrl) ?? undefined,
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
        data: {
            teamId: team.id,
            seasonId: season.id,
            leagueId: league.id,
        },
    });
}

async function ensureMatchRound(
    prisma: PrismaClient,
    league: League,
    season: Season,
    br: BambooRound
): Promise<MatchRound> {
    const roundNumber = Number(br?.id ?? br?.name ?? 0) || 0;
    const stageType = mapStageType(br?.stage);
    const startDate = parseRoundStart(br?.startDate);

    const existing = await prisma.matchRound.findFirst({
        where: {
            leagueId: league.id,
            seasonId: season.id,
            stage: stageType,
            roundNumber,
        },
    });
    if (existing) return existing;

    return prisma.matchRound.create({
        data: {
            leagueId: league.id,
            seasonId: season.id,
            stage: stageType,
            stageRaw: nonEmpty(br?.stage) ?? undefined,
            roundNumber,
            name: nonEmpty(br?.name) ?? undefined,
            startDate: startDate ?? undefined,
        },
    });
}

async function ensureMatchSyncMeta(
    tx: Prisma.TransactionClient,
    match: Match,
    externalId: string
): Promise<MatchSyncMeta> {
    const existing = await tx.matchSyncMeta.findUnique({
        where: {provider_externalId: {provider: SyncProvider.BAMBOO, externalId}},
    });
    if (existing) return existing;

    return tx.matchSyncMeta.create({
        data: {
            matchId: match.id,
            provider: SyncProvider.BAMBOO,
            externalId,
            fieldLocks: {},
            lastSnapshot: Prisma.DbNull,
            lastExternal: Prisma.DbNull,
            lastImportedAt: new Date(),
        },
    });
}

// ------------------ Match upsert ------------------
async function upsertOneMatch(
    prisma: PrismaClient,
    league: League,
    season: Season,
    round: MatchRound,
    g: BambooGame
): Promise<Match> {
    const externalId = String(g.id);
    const stageType = mapStageType(g.stage);
    const dateUtc = parseDateFromSec(g?.date?.sec ?? null);

    const status = mapStatusType(g.status ?? null, g.currentMinute ?? null);

    // Ensure dependent objects
    const st = await ensureStadium(prisma, g.stadiumId ?? null);
    const home = await ensureTeamFromGameTeam(prisma, g.homeTeamId ?? null, league);
    const away = await ensureTeamFromGameTeam(prisma, g.awayTeamId ?? null, league);
    if (!home || !away) {
        throw new Error(`Missing team(s) for game ${g.id}`);
    }
    await ensureTeamSeasonLink(prisma, home, season, league);
    await ensureTeamSeasonLink(prisma, away, season, league);

    // Upsert by external numeric id (unique)
    let match = await prisma.match.findFirst({
        where: {externalNumericId: g.id},
    });

    if (!match) {
        match = await prisma.match.create({
            data: {
                externalNumericId: g.id,
                optaId: nonEmpty(g.optaId) ?? undefined,
                leagueId: league.id,
                seasonId: season.id,
                roundId: round.id,
                stage: stageType,
                stageRaw: nonEmpty(g.stage) ?? undefined,

                dateUtc: dateUtc ?? undefined,
                localDate: nonEmpty(g.stringDate) ?? undefined,
                localHour: nonEmpty(g.hour) ?? undefined,
                dayOfWeek: g.day ?? undefined,

                stadiumId: st?.id ?? undefined,

                homeTeamId: home.id,
                awayTeamId: away.id,

                homeScore: toNullableInt(g.homeScore),
                awayScore: toNullableInt(g.awayScore),

                status,
                statusRaw: g.status ?? undefined,
                currentMinute: g.currentMinute ?? undefined,

                instanceId: nonEmpty(g.instanceId) ?? undefined,
                engineUrl: nonEmpty(g.engineURL) ?? undefined,

                additionalData: toInputJson({refereeId: g.refereeId ?? null}),
            },
        });

    } else {
        const nextHomeScore = toNullableInt(g.homeScore);
        const nextAwayScore = toNullableInt(g.awayScore);

        const matchId = match.id;
        match = await prisma.$transaction(async (tx) => {
            await tx.$queryRaw`SELECT id FROM "Match" WHERE id = ${matchId}::uuid FOR UPDATE`;
            const current = await tx.match.findUniqueOrThrow({where: {id: matchId}});
            const syncMeta = await tx.matchSyncMeta.findUnique({where: {
                provider_externalId: {provider: SyncProvider.BAMBOO, externalId},
            }});
            if (syncMeta?.disabledAutoSync) return current;
            return tx.match.update({
            where: {id: matchId},
            data: unlockedMatchData({
                // Do not change optaId on update to avoid unique constraint issues
                roundId: round.id, // safe to adjust if round re-linked
                stage: stageType,
                stageRaw: nonEmpty(g.stage) ?? current.stageRaw ?? undefined,

                dateUtc: dateUtc ?? current.dateUtc ?? undefined,
                localDate: nonEmpty(g.stringDate) ?? current.localDate ?? undefined,
                localHour: nonEmpty(g.hour) ?? current.localHour ?? undefined,
                dayOfWeek: g.day ?? current.dayOfWeek ?? undefined,

                stadiumId: st?.id ?? current.stadiumId ?? undefined,

                homeTeamId: home.id,
                awayTeamId: away.id,

                homeScore: nextHomeScore ?? current.homeScore ?? null,
                awayScore: nextAwayScore ?? current.awayScore ?? null,

                status,
                statusRaw: g.status ?? current.statusRaw ?? undefined,
                currentMinute: g.currentMinute ?? current.currentMinute ?? undefined,

                engineUrl: nonEmpty(g.engineURL) ?? current.engineUrl ?? undefined,

                additionalData: toInputJson({
                    ...(typeof current.additionalData === "object" ? current.additionalData : {}),
                    refereeId: g.refereeId ?? null,
                }),
            }, syncMeta?.fieldLocks),
            });
        });
    }

    // Ensure sync meta (audit trail)
    await prisma.$transaction(async (tx) => {
        const meta = await ensureMatchSyncMeta(tx, match!, externalId);
        if (meta.disabledAutoSync) {
            await tx.matchSyncMeta.update({
                where: {id: meta.id},
                data: {lastExternal: toInputJson(g), lastImportedAt: new Date()},
            });
            return;
        }
        await tx.matchSyncMeta.update({
            where: {id: meta.id},
            data: {
                lastExternal: toInputJson(g),
                lastImportedAt: new Date(),
            },
        });
    });

    return match!;
}

// ------------------ Public seeder API ------------------
export async function seedRoundsAndMatchesFromBambooSmart(
    prisma: PrismaClient,
    tournamentId: number,      // e.g. 902
    seasonName: string,        // e.g. "25/26"
    stage: string              // e.g. "RegularSeason"
): Promise<void> {
    if (DEBUG) console.info(`[Bamboo] Fetch rounds t=${tournamentId} s=${seasonName} stage=${stage}`);
    const rounds = await fetchBambooRounds(tournamentId, seasonName, stage);
    if (!rounds.length) {
        console.warn(`[Bamboo] No rounds returned for tournament ${tournamentId}, season ${seasonName}`);
        return;
    }

    const leagueName = rounds[0]?.tournamentName ?? undefined;
    const league = await ensureLeague(prisma, tournamentId, leagueName);
    const season = await ensureSeason(prisma, seasonName);

    for (const r of rounds) {
        try {
            const round = await ensureMatchRound(prisma, league, season, r);
            const games = Object.values(r?.games?.objects ?? {});
            for (const g of games) {
                try {
                    await upsertOneMatch(prisma, league, season, round, g);
                } catch (e) {
                    console.error(`[Bamboo] Failed to upsert match ${g.id}: ${(e as Error).message}`);
                }
            }
            if (DEBUG) console.info(`[Bamboo] Round ${round.roundNumber} processed (${games.length} games).`);
        } catch (e) {
            console.error(`[Bamboo] Failed to process round ${(r.name ?? r.id) ?? "?"}: ${(e as Error).message}`);
        }
    }

    if (DEBUG) console.info(`[Bamboo] Rounds & matches seeding completed.`);
}
