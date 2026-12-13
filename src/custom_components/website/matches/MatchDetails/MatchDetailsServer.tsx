import {competitionLogos} from "@/config/competitionLogos";
import {matchVideoKey} from "@/custom_utils/matchVideo";
import {listMatchPhotos} from "@/custom_services/admin/matchPhotos";
import type {MatchPhoto} from "@/custom_utils/matchPhotos";
import {readMetrics, type MatchMetrics} from "../../redesign/matchMetrics";
import type {JSX} from "react";
import {headers} from "next/headers";
import {redirect} from "next/navigation";
import MatchQueries from "@/db/queries/MatchQueries";
import {defaultLng} from "@/config/localizationConfig";
import {buildAbsoluteUrl, pathBase} from "@/custom_utils/urlUtils";
import type {MultiLangValue} from "@nextjs-shared/shared";

import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import PostQueries from "@/db/queries/PostQueries";
import {resolveImageUrl} from "@/custom_utils/imageUrlUtils";
import {safeTicketUrl,ticketSettingKey} from "@/custom_utils/matchTickets";
import prisma from "@/custom_utils/prisma";

/* ----------------------------- Types & helpers ---------------------------- */

export interface TeamSideModel {
    id: string;
    name: MultiLangValue | null;
    logo: string | null;
    score: number | null;
    coachName?: MultiLangValue | null;
    primaryColor?: string | null;
    secondaryColor?: string | null;
}

export interface TeamStatsModel {
    expectedGoals?: number | null;
    shotsOnTarget?: number | null;
    shotsOffTarget?: number | null;
    totalScoringAtt?: number | null;
    passes?: number | null;
    accuratePasses?: number | null;
    tackles?: number | null;
    ballPossessionPct?: number | null;
    corners?: number | null;
    crosses?: number | null;

    /* extra metrics */
    blockedShots?: number | null;
    shotsInsideArea?: number | null;
    shotsOutsideArea?: number | null;
    dribbles?: number | null;
    wonDribbles?: number | null;
    longBalls?: number | null;
    accurateLongBalls?: number | null;
    duels?: number | null;
    duelsWon?: number | null;
    offsides?: number | null;
    yellowCards?: number | null;
    redCards?: number | null;
    foulsCommitted?: number | null;
    foulsDrawn?: number | null;
    touchesInOppBox?: number | null;
    possWonAtt3rd?: number | null;
    bigChances?: number | null;

    savedShotsByGK?: number | null;
}

export interface RelatedPostModel {
    href: string;
    title: MultiLangValue;
    image: string | null;
    publishedISO: string | null;
}

export interface MatchScorer {
    name: MultiLangValue | null;
    minute: number | null;
    isPenalty?: boolean;
    isOwnGoal?: boolean;
}

export interface MatchParticipant {
    position: string | null;
    shirtNumber: number | null;
    starting: boolean | null;
    id: string;
    teamId: string;
    name: MultiLangValue | null;
    href: string | null;
    metrics: MatchMetrics;
}

export interface MatchDetailsModel {
    photos?: MatchPhoto[];
    matchVideoUrl?: string;
    participants: MatchParticipant[];
    fullStats: {home: MatchMetrics; away: MatchMetrics};
    statsUpdatedISO: string | null;

    id: string;
    externalNumericId: number;
    href: string;
    dateISO: string | null;
    localDate: string | null;
    localHour: string | null;
    status: string;
    stage: string;
    stageRaw?: string | null;
    roundName?: string | null;
    dayOfWeek?: number | null;
    currentMinute?: number | null; // stays currentMinute

    leagueName: MultiLangValue | null;
    leagueLogo: string | null;
    seasonCode: string;
    roundNumber: number | null;
    stadiumName: MultiLangValue | null;

    home: TeamSideModel;
    away: TeamSideModel;

    /* scorers are top-level (no events object) */
    homeScorers: ReadonlyArray<MatchScorer>;
    awayScorers: ReadonlyArray<MatchScorer>;

    stats: { home: TeamStatsModel; away: TeamStatsModel } | null;
    ticketUrl?: string | null;
    engineUrl?: string | null;
    relatedPost?: RelatedPostModel | null;
}

function firstNonNull<T>(...vals: ReadonlyArray<T | null | undefined>): T | null {
    for (const v of vals) if (v != null) return v as T;
    return null;
}

/* ------- read goal minutes & flags from provider raw JSON (safe) ---------- */

type JsonRec = Record<string, unknown>;
const isRecord = (v: unknown): v is JsonRec => typeof v === "object" && v !== null && !Array.isArray(v);

const asNumber = (n: unknown): number | null => {
    if (typeof n === "number" && Number.isFinite(n)) return n;
    if (typeof n === "string") {
        const parsed = Number(n);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
};

function extractGoalMinutesFromRaw(raw: unknown): number[] {
    const minutes: number[] = [];

    const pushNums = (arr: unknown): void => {
        if (!Array.isArray(arr)) return;
        for (const v of arr) {
            const n = asNumber(v);
            if (n !== null && n > 0 && n < 200) minutes.push(n);
        }
    };

    const scanObjectsWithMinute = (arr: unknown): void => {
        if (!Array.isArray(arr)) return;
        for (const item of arr) {
            if (!isRecord(item)) continue;
            const cand = asNumber((item as JsonRec).minute ?? (item as JsonRec).time ?? (item as JsonRec).min);
            if (cand !== null && cand > 0 && cand < 200) minutes.push(cand);
        }
    };

    if (isRecord(raw)) {
        if ("goalTimes" in raw) pushNums((raw as JsonRec).goalTimes);
        if ("goalMinutes" in raw) pushNums((raw as JsonRec).goalMinutes);
        if ("scoringMinutes" in raw) pushNums((raw as JsonRec).scoringMinutes);
        if ("goals" in raw) scanObjectsWithMinute((raw as JsonRec).goals);
        if ("events" in raw && Array.isArray((raw as JsonRec).events)) {
            for (const ev of (raw as JsonRec).events as unknown[]) {
                if (!isRecord(ev)) continue;
                const typeVal = String((ev as JsonRec).type ?? (ev as JsonRec).kind ?? "").toLowerCase();
                if (!typeVal.includes("goal")) continue;
                const m = asNumber((ev as JsonRec).minute ?? (ev as JsonRec).time ?? (ev as JsonRec).min);
                if (m !== null && m > 0 && m < 200) minutes.push(m);
            }
        }
    }

    const uniq = Array.from(new Set(minutes));
    uniq.sort((a, b) => a - b);
    return uniq;
}

function extractFlagsFromRaw(raw: unknown): { penaltyAt: number[]; ownGoalAt: number[] } {
    const penaltyAt: number[] = [];
    const ownGoalAt: number[] = [];

    const note = (minute: number | null, isP?: unknown, isOG?: unknown): void => {
        if (minute === null) return;
        if (isP === true || String(isP).toLowerCase() === "true") penaltyAt.push(minute);
        if (isOG === true || String(isOG).toLowerCase() === "true" || String(isOG).toUpperCase() === "OG") {
            ownGoalAt.push(minute);
        }
    };

    if (isRecord(raw) && Array.isArray((raw as JsonRec).events)) {
        for (const ev of (raw as JsonRec).events as unknown[]) {
            if (!isRecord(ev)) continue;
            const typeVal = String((ev as JsonRec).type ?? (ev as JsonRec).kind ?? "").toLowerCase();
            if (!typeVal.includes("goal")) continue;
            const m = asNumber((ev as JsonRec).minute ?? (ev as JsonRec).time ?? (ev as JsonRec).min);
            note(m, (ev as JsonRec).isPenalty ?? (ev as JsonRec).penalty, (ev as JsonRec).isOwnGoal ?? (ev as JsonRec).ownGoal ?? (ev as JsonRec).og);
        }
    }

    return {penaltyAt, ownGoalAt};
}

async function collectScorersByTeam(matchId: string): Promise<Record<string, ReadonlyArray<MatchScorer>>> {
    const stats = await prisma.matchPlayerStats.findMany({
        where: {matchId},
        include: {player: true},
    });

    const byTeam = new Map<string, MatchScorer[]>();

    for (const s of stats) {
        const goals = typeof s.goals === "number" && Number.isFinite(s.goals) ? s.goals : 0;
        if (goals <= 0) continue;

        const raw = s.raw as unknown;
        const minutes = extractGoalMinutesFromRaw(raw);
        const {penaltyAt, ownGoalAt} = extractFlagsFromRaw(raw);

        const name: MultiLangValue | null = (s.player?.name as MultiLangValue) ?? null;
        const entries: MatchScorer[] = [];

        if (minutes.length > 0) {
            for (const m of minutes.slice(0, goals)) {
                entries.push({
                    name,
                    minute: m,
                    isPenalty: penaltyAt.includes(m),
                    isOwnGoal: ownGoalAt.includes(m),
                });
            }
        } else {
            for (let i = 0; i < goals; i += 1) entries.push({name, minute: null});
        }

        const arr = byTeam.get(s.teamId) ?? [];
        arr.push(...entries);
        arr.sort((a, b) => {
            if (a.minute === null && b.minute === null) return 0;
            if (a.minute === null) return 1;
            if (b.minute === null) return -1;
            return a.minute - b.minute;
        });
        byTeam.set(s.teamId, arr);
    }

    const out: Record<string, ReadonlyArray<MatchScorer>> = {};
    for (const [k, v] of byTeam.entries()) out[k] = v;
    return out;
}

/* --------------------------------- Server --------------------------------- */

export async function loadMatchDetailsModel(
    {
        params: {lng = defaultLng, idOrExt},
    }: {
        params: { lng?: string; idOrExt: string };
    }): Promise<MatchDetailsModel> {
    const q = new MatchQueries();
    if (!/^-?\d{1,10}$/.test(idOrExt) && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrExt)) redirect(`/${lng}/home`);
    const ext = Number(idOrExt);
    if (Number.isFinite(ext) && (ext < -2147483648 || ext > 2147483647)) redirect(`/${lng}/home`);
    const row = Number.isFinite(ext) ? await q.getMatchByExternalNumericId(ext) : await q.getMatchById(idOrExt);

    if (!row) redirect(`/${lng}/home`);
    const ticketSetting = await prisma.systemSetting.findUnique({where:{key:ticketSettingKey(row.id)},select:{value:true}});

    const mq = new MediaQueries();
    const homeLogo =
        (row.homeTeam.logoUrl?.trim?.() ?? "") ||
        (row.homeTeam.logoMedia ? mq.generateFullUrl(row.homeTeam.logoMedia as MediaWithRelations) : "");
    const awayLogo =
        (row.awayTeam.logoUrl?.trim?.() ?? "") ||
        (row.awayTeam.logoMedia ? mq.generateFullUrl(row.awayTeam.logoMedia as MediaWithRelations) : "");

    const h = await headers();
    const href = buildAbsoluteUrl(`/matches/${row.externalNumericId}`, {localeCode: lng, headers: h});

    const homeStats = row.matchTeamStats.find((s) => s.teamId === row.homeTeamId) ?? null;
    const awayStats = row.matchTeamStats.find((s) => s.teamId === row.awayTeamId) ?? null;

    // Related post
    const postQueries = new PostQueries();
    const relatedPostRow = await postQueries.getFirstPublishedPostByMatchId(row.id);
    let relatedPost: RelatedPostModel | null = null;
    if (relatedPostRow) {
        const img = resolveImageUrl(relatedPostRow) || null;
        const d = relatedPostRow.publishedAt ?? relatedPostRow.createdAt ?? null;
        relatedPost = {
            href: pathBase(`/blog/${relatedPostRow.slugKey ?? relatedPostRow.id}`, lng),
            title: (relatedPostRow.title as MultiLangValue) ?? {},
            image: img,
            publishedISO: d ? new Date(d).toISOString() : null,
        };
    }

    // Scorers
    const scorersByTeam = await collectScorersByTeam(row.id);

    const playerStats = await prisma.matchPlayerStats.findMany({
        where: {matchId: row.id},
        include: {player: true},
        orderBy: [{minutesPlayed: "desc"}, {sourcePlayerNumericId: "asc"}],
    });
    const participants = playerStats.map(s => ({
        id: s.id,
        position: s.player?.positionPrimary ?? null,
        shirtNumber: s.player?.shirtNumber ?? null,
        starting: (() => { const raw=s.raw as Record<string,unknown> | null; return raw && typeof raw.SubIn === "number" && typeof raw.totalMinutesPlayed === "number" ? raw.totalMinutesPlayed > 0 && raw.SubIn === 0 : null; })(),
        teamId: s.teamId,
        name: (s.player?.name as MultiLangValue) ?? null,
        href: s.player?.status === "PUBLISHED" && s.player?.visibility === "PUBLIC" ? pathBase(`/players/${s.player.slugKey || s.player.id}`, lng) : null,
        metrics: readMetrics(s.raw),
    }));
    const timestamps = [homeStats?.sourceUpdatedAt, awayStats?.sourceUpdatedAt, ...playerStats.map(s => s.sourceUpdatedAt)].filter((d): d is Date => d instanceof Date);

    const model: MatchDetailsModel = {
        participants,
        fullStats: {home: readMetrics(homeStats?.raw), away: readMetrics(awayStats?.raw)},
        statsUpdatedISO: timestamps.length ? new Date(Math.max(...timestamps.map(d => d.getTime()))).toISOString() : null,
        id: row.id,
        externalNumericId: row.externalNumericId,
        href,
        dateISO: row.dateUtc ? new Date(row.dateUtc).toISOString() : null,
        localDate: row.localDate ?? null,
        localHour: row.localHour ?? null,
        status: row.status,
        stage: row.stage,
        stageRaw: row.stageRaw ?? null,
        roundName: row.round?.name ?? null,
        dayOfWeek: row.dayOfWeek ?? null,
        currentMinute: row.currentMinute ?? null,

        leagueName: (row.league.name as MultiLangValue) ?? null,
        leagueLogo: competitionLogos[row.league.externalNumericId]?.detail ?? null,
        seasonCode: row.season.code,
        roundNumber: row.round?.roundNumber ?? null,
        stadiumName: (row.stadium?.name as MultiLangValue) ?? null,

        home: {
            id: row.homeTeam.id,
            name: (row.homeTeam.name as MultiLangValue) ?? null,
            logo: homeLogo || null,
            score: row.homeScore ?? null,
            coachName: (row.homeTeam.coachName as MultiLangValue) ?? null,
            primaryColor: row.homeTeam.primaryColor ?? null,
            secondaryColor: row.homeTeam.secondaryColor ?? null,
        },
        away: {
            id: row.awayTeam.id,
            name: (row.awayTeam.name as MultiLangValue) ?? null,
            logo: awayLogo || null,
            score: row.awayScore ?? null,
            coachName: (row.awayTeam.coachName as MultiLangValue) ?? null,
            primaryColor: row.awayTeam.primaryColor ?? null,
            secondaryColor: row.awayTeam.secondaryColor ?? null,
        },

        homeScorers: scorersByTeam[row.homeTeamId] ?? [],
        awayScorers: scorersByTeam[row.awayTeamId] ?? [],

        stats:
            homeStats || awayStats
                ? {
                    home: {
                        expectedGoals: firstNonNull(homeStats?.expectedGoals),
                        shotsOnTarget: firstNonNull(homeStats?.shotsOnTarget),
                        shotsOffTarget: firstNonNull(homeStats?.shotsOffTarget),
                        totalScoringAtt: firstNonNull(homeStats?.totalScoringAtt),
                        passes: firstNonNull(homeStats?.passes),
                        accuratePasses: firstNonNull(homeStats?.accuratePasses),
                        tackles: firstNonNull(homeStats?.tackles),
                        ballPossessionPct: firstNonNull(homeStats?.ballPossessionPct),
                        corners: firstNonNull(homeStats?.corners),
                        crosses: firstNonNull(homeStats?.crosses),

                        blockedShots: firstNonNull(homeStats?.blockedShots),
                        shotsInsideArea: firstNonNull(homeStats?.shotsInsideArea),
                        shotsOutsideArea: firstNonNull(homeStats?.shotsOutsideArea),
                        dribbles: firstNonNull(homeStats?.dribbles),
                        wonDribbles: firstNonNull(homeStats?.wonDribbles),
                        longBalls: firstNonNull(homeStats?.longBalls),
                        accurateLongBalls: firstNonNull(homeStats?.accurateLongBalls),
                        duels: firstNonNull(homeStats?.duels),
                        duelsWon: firstNonNull(homeStats?.duelsWon),
                        offsides: firstNonNull(homeStats?.offsides),
                        yellowCards: firstNonNull(homeStats?.yellowCards),
                        redCards: firstNonNull(homeStats?.redCards),
                        foulsCommitted: firstNonNull(homeStats?.foulsCommitted),
                        foulsDrawn: firstNonNull(homeStats?.foulsDrawn),
                        touchesInOppBox: firstNonNull(homeStats?.touchesInOppBox),
                        possWonAtt3rd: firstNonNull(homeStats?.possWonAtt3rd),
                        bigChances: firstNonNull(homeStats?.bigChances),
                        savedShotsByGK: firstNonNull(homeStats?.savedShotsByGK),
                    },
                    away: {
                        expectedGoals: firstNonNull(awayStats?.expectedGoals),
                        shotsOnTarget: firstNonNull(awayStats?.shotsOnTarget),
                        shotsOffTarget: firstNonNull(awayStats?.shotsOffTarget),
                        totalScoringAtt: firstNonNull(awayStats?.totalScoringAtt),
                        passes: firstNonNull(awayStats?.passes),
                        accuratePasses: firstNonNull(awayStats?.accuratePasses),
                        tackles: firstNonNull(awayStats?.tackles),
                        ballPossessionPct: firstNonNull(awayStats?.ballPossessionPct),
                        corners: firstNonNull(awayStats?.corners),
                        crosses: firstNonNull(awayStats?.crosses),

                        blockedShots: firstNonNull(awayStats?.blockedShots),
                        shotsInsideArea: firstNonNull(awayStats?.shotsInsideArea),
                        shotsOutsideArea: firstNonNull(awayStats?.shotsOutsideArea),
                        dribbles: firstNonNull(awayStats?.dribbles),
                        wonDribbles: firstNonNull(awayStats?.wonDribbles),
                        longBalls: firstNonNull(awayStats?.longBalls),
                        accurateLongBalls: firstNonNull(awayStats?.accurateLongBalls),
                        duels: firstNonNull(awayStats?.duels),
                        duelsWon: firstNonNull(awayStats?.duelsWon),
                        offsides: firstNonNull(awayStats?.offsides),
                        yellowCards: firstNonNull(awayStats?.yellowCards),
                        redCards: firstNonNull(awayStats?.redCards),
                        foulsCommitted: firstNonNull(awayStats?.foulsCommitted),
                        foulsDrawn: firstNonNull(awayStats?.foulsDrawn),
                        touchesInOppBox: firstNonNull(awayStats?.touchesInOppBox),
                        possWonAtt3rd: firstNonNull(awayStats?.possWonAtt3rd),
                        bigChances: firstNonNull(awayStats?.bigChances),
                        savedShotsByGK: firstNonNull(awayStats?.savedShotsByGK),
                    },
                }
                : null,
        ticketUrl: safeTicketUrl(ticketSetting?.value),
        engineUrl: row.engineUrl ?? null,
        relatedPost,
    };

    model.matchVideoUrl = model.status === "FINISHED" ? (await prisma.systemSetting.findUnique({where:{key:matchVideoKey(model.id)}}))?.value||"" : "";
    model.photos = model.status === "FINISHED" ? await listMatchPhotos(model.id) : [];
    return model;
}

export default async function MatchDetailsServer(props: {params: {lng?: string; idOrExt: string}}): Promise<JSX.Element> {
    const model = await loadMatchDetailsModel(props);
    const MatchDetailsClient = (await import('./MatchDetailsClient')).default;
    return <MatchDetailsClient model={model} lng={props.params.lng ?? defaultLng}/>;
}
