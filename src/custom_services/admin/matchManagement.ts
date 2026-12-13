import prisma from "@/custom_utils/prisma";
import {Prisma, MatchStatusType} from "@/generated/prisma/client";
import {getStringFromPrismaJson, isValidUUID} from "@nextjs-shared/shared";
import {CURRENT_SEASON, FAV_TEAM_ID} from "@/config/apiConfigs";
import {matchStatuses, matchLocalToUtc, matchLocalInput, matchEditableFields, readMatchLocks, parseMatchScore, type MatchListData, type AdminMatchRow} from "@/custom_utils/adminMatches";
import {normalizeTicketUrl, safeTicketUrl, ticketSettingKey} from "@/custom_utils/matchTickets";

export class MatchEditError extends Error {
    constructor(public code: "invalid" | "conflict" | "missing" | "invalidDate") { super(code); }
}

export const upcomingMatchWhere = (now: Date): Prisma.MatchWhereInput => ({OR: [
    {status: "LIVE"},
    {AND: [{status: {notIn: ["FINISHED", "CANCELLED", "LIVE"]}}, {OR: [{dateUtc: {gte: now}}, {dateUtc: null}]}]},
]});

export async function listAdminMatches(params: URLSearchParams, lng: string): Promise<MatchListData> {
    const season = (params.get("season") || CURRENT_SEASON).slice(0, 30);
    const q = (params.get("q") || "").trim().slice(0, 100);
    const tab = params.get("tab") || "upcoming";
    const status = params.get("status");
    const teamWhere: Prisma.MatchWhereInput = {OR: [{homeTeam: {externalNumericId: FAV_TEAM_ID}}, {awayTeam: {externalNumericId: FAV_TEAM_ID}}]};
    const conditions: Prisma.MatchWhereInput[] = [teamWhere, {season: {code: season}}];
    if (status && matchStatuses.includes(status as MatchStatusType)) conditions.push({status: status as MatchStatusType});
    if (q) {
        const search: Prisma.MatchWhereInput[] = [];
        for (const language of ["ara", "heb", "eng"]) {
            search.push({homeTeam: {name: {path: [language], string_contains: q, mode: "insensitive"}}}, {awayTeam: {name: {path: [language], string_contains: q, mode: "insensitive"}}});
        }
        if (/^\d{1,9}$/.test(q)) search.push({externalNumericId: Number(q)});
        conditions.push({OR: search});
    }
    const base: Prisma.MatchWhereInput = {AND: conditions};
    const upcoming = upcomingMatchWhere(new Date());
    const where: Prisma.MatchWhereInput = {AND: [base, ...(tab === "all" ? [] : [tab === "past" ? {NOT: upcoming} : upcoming])]};
    const [all, coming, total, seasonRows, stadiumRows, manualLeagues, teams] = await Promise.all([
        prisma.match.count({where: base}), prisma.match.count({where: {AND: [base, upcoming]}}), prisma.match.count({where}),
        prisma.match.findMany({where: teamWhere, distinct: ["seasonId"], select: {season: {select: {code: true}}}}),
        prisma.stadium.findMany({select: {id: true, name: true}}),
        prisma.league.findMany({where: {externalNumericId: {lt: 0}}, select: {id: true, name: true}}),
        prisma.team.findMany({select: {id: true, name: true, externalNumericId: true}}),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / 15));
    const rawPage = Number(params.get("page") ?? 1);
    const page = Math.min(totalPages, Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1);
    const rows = await prisma.match.findMany({where, skip: (page - 1) * 15, take: 15,
        orderBy: [{dateUtc: {sort: tab === "upcoming" ? "asc" : "desc", nulls: "last"}}, {id: "asc"}],
        include: {homeTeam: {select: {name: true}}, awayTeam: {select: {name: true}}, league: {select: {name: true}}, stadium: {select: {name: true}}, matchSyncMeta: {where: {provider: "BAMBOO"}, select: {fieldLocks: true}}},
    });
    const links = await prisma.systemSetting.findMany({where: {key: {in: rows.map(m => ticketSettingKey(m.id))}}, select: {key: true, value: true}});
    const ticketMap = new Map(links.map(x => [x.key, safeTicketUrl(x.value)]));
    const local = (value: Prisma.JsonValue | null | undefined) => value ? getStringFromPrismaJson(value, lng) || "—" : "—";
    const result: AdminMatchRow[] = rows.map(m => ({id: m.id, externalId: m.externalNumericId, home: local(m.homeTeam.name), away: local(m.awayTeam.name), league: local(m.league.name),
        dateUtc: m.dateUtc?.toISOString() ?? null, stadiumId: m.stadiumId, stadium: m.stadium ? local(m.stadium.name) : "",
        homeScore: m.homeScore, awayScore: m.awayScore, status: m.status, ticketUrl: ticketMap.get(ticketSettingKey(m.id)) ?? null,
        version: (m.updatedAt ?? m.createdAt).toISOString(), manual: m.externalNumericId < 0 || m.matchSyncMeta.some(meta => matchEditableFields.some(key => readMatchLocks(meta.fieldLocks)[key])),
    }));
    return {rows: result, page, totalPages, total, counts: {all, upcoming: coming, past: all - coming}, season,
        seasons: [...new Set([CURRENT_SEASON, season, ...seasonRows.map(s => s.season.code)])].sort().reverse(),
        manualLeagues: manualLeagues.map(m => ({id: m.id, name: local(m.name)})),
        teams: teams.map(t => ({id: t.id, name: local(t.name)})).sort((a, b) => a.name.localeCompare(b.name)),
        favoriteTeamId: teams.find(t => t.externalNumericId === FAV_TEAM_ID)?.id ?? null,
        stadiums: stadiumRows.map(s => ({id: s.id, name: local(s.name)})).sort((a, b) => a.name.localeCompare(b.name)),
    };
}

export async function saveAdminMatch(input: unknown, db: Prisma.TransactionClient) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new MatchEditError("invalid");
    const data = input as Record<string, unknown>;
    if (data.create === true) return createAdminMatch(data, db);
    if (typeof data.id !== "string" || !isValidUUID(data.id) || typeof data.version !== "string") throw new MatchEditError("invalid");
    // Both the provider and editor lock the same row before changing match data or field locks.
    await db.$queryRaw`SELECT id FROM "Match" WHERE id = ${data.id}::uuid FOR UPDATE`;
    const match = await db.match.findUnique({where: {id: data.id}});
    if (!match) throw new MatchEditError("missing");
    if ((match.updatedAt ?? match.createdAt).toISOString() !== data.version) throw new MatchEditError("conflict");
    const meta = await db.matchSyncMeta.findUnique({where: {provider_externalId: {provider: "BAMBOO", externalId: String(match.externalNumericId)}}});
    const locks = readMatchLocks(meta?.fieldLocks);
    const update: Prisma.MatchUncheckedUpdateInput = {updatedAt: new Date()};
    if (data.resetManual === true) {
        for (const key of matchEditableFields) delete locks[key];
    } else {
        if (typeof data.kickoff !== "string" || typeof data.status !== "string" || !matchStatuses.includes(data.status as MatchStatusType)) throw new MatchEditError("invalid");
        if (data.stadiumId !== null && (typeof data.stadiumId !== "string" || !isValidUUID(data.stadiumId))) throw new MatchEditError("invalid");
        let dateUtc: string | null;
        try { dateUtc = matchLocalToUtc(data.kickoff); } catch { throw new MatchEditError("invalidDate"); }
        let home: number | null, away: number | null;
        try { home = parseMatchScore(data.homeScore); away = parseMatchScore(data.awayScore); } catch { throw new MatchEditError("invalid"); }
        if ((home === null) !== (away === null) || (data.status === "FINISHED" && home === null)) throw new MatchEditError("invalid");
        if (data.kickoff !== matchLocalInput(match.dateUtc?.toISOString() ?? null)) {
            update.dateUtc = dateUtc ? new Date(dateUtc) : null;
            update.localDate = data.kickoff ? `${data.kickoff.slice(8, 10)}.${data.kickoff.slice(5, 7)}.${data.kickoff.slice(2, 4)}` : null;
            update.localHour = data.kickoff ? data.kickoff.slice(11) : null;
            update.dayOfWeek = dateUtc ? new Date(data.kickoff.slice(0, 10) + "T12:00:00Z").getUTCDay() : null;
            for (const key of ["dateUtc", "localDate", "localHour", "dayOfWeek"]) locks[key] = true;
        }
        if (data.stadiumId !== match.stadiumId) {
            if (data.stadiumId && !await db.stadium.findUnique({where: {id: data.stadiumId as string}, select: {id: true}})) throw new MatchEditError("invalid");
            update.stadiumId = data.stadiumId as string | null; locks.stadiumId = true;
        }
        if (data.status !== match.status || home !== match.homeScore || away !== match.awayScore) {
            update.status = data.status as MatchStatusType; update.homeScore = home; update.awayScore = away;
            update.currentMinute = null; update.statusRaw = null;
            for (const key of ["status", "homeScore", "awayScore", "statusRaw", "currentMinute"]) locks[key] = true;
        }
        let ticketUrl: string | null;
        try { ticketUrl = normalizeTicketUrl(data.ticketUrl); } catch { throw new MatchEditError("invalid"); }
        const key = ticketSettingKey(match.id);
        if (ticketUrl) await db.systemSetting.upsert({where: {key}, create: {key, value: ticketUrl}, update: {value: ticketUrl}});
        else await db.systemSetting.deleteMany({where: {key}});
    }
    if (match.externalNumericId >= 0) await db.matchSyncMeta.upsert({where: {provider_externalId: {provider: "BAMBOO", externalId: String(match.externalNumericId)}},
        create: {matchId: match.id, provider: "BAMBOO", externalId: String(match.externalNumericId), fieldLocks: locks}, update: {fieldLocks: locks}});
    const saved = await db.match.update({where: {id: match.id}, data: update});
    return {id: saved.id, externalId: saved.externalNumericId};
}

async function createAdminMatch(data: Record<string, unknown>, db: Prisma.TransactionClient) {
    const {leagueId, opponentId, venue, kickoff, stadiumId, season, status} = data;
    if (typeof leagueId !== "string" || !isValidUUID(leagueId) ||
        typeof opponentId !== "string" || !isValidUUID(opponentId) ||
        (venue !== "home" && venue !== "away") ||
        typeof kickoff !== "string" || !kickoff || typeof season !== "string" ||
        (stadiumId !== null && (typeof stadiumId !== "string" || !isValidUUID(stadiumId))) ||
        (status !== "SCHEDULED" && status !== "FINISHED")) throw new MatchEditError("invalid");

    let kickoffUtc: string | null;
    try { kickoffUtc = matchLocalToUtc(kickoff); } catch { throw new MatchEditError("invalidDate"); }
    if (!kickoffUtc) throw new MatchEditError("invalidDate");

    let homeScore: number | null, awayScore: number | null;
    try { homeScore = parseMatchScore(data.homeScore); awayScore = parseMatchScore(data.awayScore); }
    catch { throw new MatchEditError("invalid"); }
    if (status === "FINISHED" ? homeScore === null || awayScore === null : homeScore !== null || awayScore !== null) {
        throw new MatchEditError("invalid");
    }

    const [league, seasonRow, club, opponent, stadium] = await Promise.all([
        db.league.findFirst({where: {id: leagueId, externalNumericId: {lt: 0}}, select: {id: true}}),
        db.season.findUnique({where: {code: season}, select: {id: true}}),
        db.team.findUnique({where: {externalNumericId: FAV_TEAM_ID}, select: {id: true}}),
        db.team.findUnique({where: {id: opponentId}, select: {id: true}}),
        stadiumId ? db.stadium.findUnique({where: {id: stadiumId}, select: {id: true}}) : null,
    ]);
    if (!league || !seasonRow || !club || !opponent || club.id === opponent.id || (stadiumId && !stadium)) {
        throw new MatchEditError("invalid");
    }

    // Serialize assignment of local IDs, which are negative to avoid Bamboo IDs.
    await db.$queryRaw`SELECT 1 AS locked FROM (SELECT pg_advisory_xact_lock(1496403018)) AS lock`;
    const homeTeamId = venue === "home" ? club.id : opponent.id;
    const awayTeamId = venue === "home" ? opponent.id : club.id;
    const dateUtc = new Date(kickoffUtc);
    const context = {leagueId, seasonId: seasonRow.id, homeTeamId, awayTeamId, dateUtc};
    const existing = await db.match.findFirst({where: context, select: {id: true, externalNumericId: true}});
    if (existing) throw new MatchEditError("conflict");

    const lowest = await db.match.aggregate({_min: {externalNumericId: true}});
    const match = await db.match.create({data: {
        ...context,
        externalNumericId: Math.min(0, lowest._min.externalNumericId ?? 0) - 1,
        stage: "CUP",
        status,
        homeScore,
        awayScore,
        stadiumId,
        localDate: kickoff.slice(8, 10) + "." + kickoff.slice(5, 7) + "." + kickoff.slice(2, 4),
        localHour: kickoff.slice(11),
        dayOfWeek: new Date(kickoff.slice(0, 10) + "T12:00:00Z").getUTCDay(),
    }, select: {id: true, externalNumericId: true}});
    return {id: match.id, externalId: match.externalNumericId};
}
