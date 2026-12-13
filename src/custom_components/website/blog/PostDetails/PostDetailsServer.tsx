import type {JSX} from "react";
import {headers} from "next/headers";
import {notFound} from "next/navigation";
import {getTranslations} from "@/app/i18n/server_translation";
import {isValidUUID, type MultiLangValue} from "@nextjs-shared/shared";
import PostQueries from "@/db/queries/PostQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import PostDetailsClient from "./PostDetailsClient";
import {buildAbsoluteUrl, pathBase} from "@/custom_utils/urlUtils";
import {ReadonlyHeaders} from "next/dist/server/web/spec-extension/adapters/headers";
import {resolveImageUrl} from "@/custom_utils/imageUrlUtils";
import MatchQueries from "@/db/queries/MatchQueries";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import {defaultLng} from "@/config/localizationConfig";
import prisma from "@/custom_utils/prisma";
import {loadMatchDetailsModel, type MatchDetailsModel} from '../../matches/MatchDetails/MatchDetailsServer';

/* ------------------------------------------------------------------------- */
/* Strict types for the related match & scorers                              */
/* ------------------------------------------------------------------------- */
export interface RelatedMatchSide {
    name: MultiLangValue | null;
    logo: string | null;
    score: number | null;
}

export interface MatchScorer {
    /** Player name as multi-lang if available (fallbacks applied on client). */
    name: MultiLangValue | null;
    /** Minute of the goal when available; null if unknown. */
    minute: number | null;
    /** Flags inferred from raw provider payload when present. */
    isPenalty?: boolean;
    isOwnGoal?: boolean;
}

export interface RelatedMatchModel {
    href: string;
    dateISO: string | null;
    localHour: string | null;
    stadiumName: MultiLangValue | null;
    status: string;
    leagueName: MultiLangValue | null;

    home: RelatedMatchSide;
    away: RelatedMatchSide;

    /** New: list of scorers (names + minutes) per team */
    homeScorers: ReadonlyArray<MatchScorer>;
    awayScorers: ReadonlyArray<MatchScorer>;
}

export interface PostDetailsModel {
    matchDetails?: MatchDetailsModel | null;
    relatedPosts?: {id:string;href:string;title:MultiLangValue;image:string|null;dateISO:string}[];
    id: string;
    href: string;                // absolute URL (for share/copy)
    title: MultiLangValue;
    summary: MultiLangValue;
    content: MultiLangValue;
    categoryName?: MultiLangValue | null;
    publishedISO: string | null;
    authorName?: string | null;
    image: string | null;        // safe for <Image />
    readingTimeMin?: number | null;

    relatedMatch?: RelatedMatchModel | null;
}

/* ------------------------------------------------------------------------- */
/* Utilities for reading goal minutes from unknown provider JSON             */
/* (No `any`. We defensively inspect `unknown` with type guards.)            */
/* ------------------------------------------------------------------------- */

type JsonRec = Record<string, unknown>;

function isRecord(v: unknown): v is JsonRec {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asNumber(n: unknown): number | null {
    if (typeof n === "number" && Number.isFinite(n)) return n;
    if (typeof n === "string") {
        const parsed = Number(n);
        return Number.isFinite(parsed) ? parsed : null;
    }
    return null;
}

/**
 * Attempt to extract goal minutes from a variety of common shapes used by feeds:
 * - { goalTimes: number[] }
 * - { goalMinutes: number[] }  / { scoringMinutes: number[] }
 * - { goals: [{ minute: 34 }, { time: 78 }] }
 * - { events: [{ type: 'goal', minute: 34, isPenalty: true, isOwnGoal: false }, ...] }
 *
 * We only return the minutes (sorted asc, unique). OG/P flags are captured elsewhere when possible.
 */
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
            const cand = asNumber(item.minute ?? item.time ?? item.min);
            if (cand !== null && cand > 0 && cand < 200) minutes.push(cand);
        }
    };

    if (isRecord(raw)) {
        if ("goalTimes" in raw) pushNums(raw.goalTimes);
        if ("goalMinutes" in raw) pushNums(raw.goalMinutes);
        if ("scoringMinutes" in raw) pushNums(raw.scoringMinutes);
        if ("goals" in raw) scanObjectsWithMinute(raw.goals);
        if ("events" in raw) {
            // only include goal-like events
            const events = raw.events;
            if (Array.isArray(events)) {
                for (const ev of events) {
                    if (!isRecord(ev)) continue;
                    const typeVal = String(ev.type ?? ev.kind ?? "").toLowerCase();
                    if (typeVal.includes("goal")) {
                        const m = asNumber(ev.minute ?? ev.time ?? ev.min);
                        if (m !== null && m > 0 && m < 200) minutes.push(m);
                    }
                }
            }
        }
    }

    // Deduplicate & sort
    const uniq = Array.from(new Set(minutes));
    uniq.sort((a, b) => a - b);
    return uniq;
}

/**
 * Attempt to read penalty / own-goal flags from typical shapes, when present.
 * Returns arrays of indices (parallel to the minutes array) that are penalties/OG.
 * If we cannot detect, arrays are empty and the client will just render names+minutes.
 */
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

    if (isRecord(raw) && Array.isArray(raw.events)) {
        for (const ev of raw.events) {
            if (!isRecord(ev)) continue;
            const typeVal = String(ev.type ?? ev.kind ?? "").toLowerCase();
            if (!typeVal.includes("goal")) continue;
            const m = asNumber(ev.minute ?? ev.time ?? ev.min);
            note(m, ev.isPenalty ?? ev.penalty, ev.isOwnGoal ?? ev.ownGoal ?? ev.og);
        }
    }

    return {penaltyAt, ownGoalAt};
}

/* ------------------------------------------------------------------------- */
/* Build scorers by team for a given match                                   */

/* ------------------------------------------------------------------------- */

async function collectScorersByTeam(matchId: string): Promise<Record<string, ReadonlyArray<MatchScorer>>> {
    // Load per-player stats (includes `raw` for richer info)
    const stats = await prisma.matchPlayerStats.findMany({
        where: {matchId},
        include: {player: true}, // player.name is MultiLang Json
        orderBy: [{teamId: "asc"}],
    });

    const byTeam = new Map<string, MatchScorer[]>();

    for (const s of stats) {
        const goals = typeof s.goals === "number" && Number.isFinite(s.goals) ? s.goals : 0;
        if (goals <= 0) continue;

        const raw = s.raw as unknown;
        const minutes = extractGoalMinutesFromRaw(raw);
        const {penaltyAt, ownGoalAt} = extractFlagsFromRaw(raw);

        // Construct as many entries as goals; if minutes are missing, use null.
        const name: MultiLangValue | null = (s.player?.name as MultiLangValue) ?? null;
        const list: MatchScorer[] = [];

        if (minutes.length > 0) {
            for (const m of minutes.slice(0, goals)) {
                list.push({
                    name,
                    minute: m,
                    isPenalty: penaltyAt.includes(m),
                    isOwnGoal: ownGoalAt.includes(m),
                });
            }
        } else {
            // Provider didn't send minute-level breakdown
            for (let i = 0; i < goals; i += 1) {
                list.push({name, minute: null});
            }
        }

        const teamId = s.teamId;
        const arr = byTeam.get(teamId) ?? [];
        arr.push(...list);
        // Keep chronological order by minute when available
        arr.sort((a, b) => {
            if (a.minute === null && b.minute === null) return 0;
            if (a.minute === null) return 1;
            if (b.minute === null) return -1;
            return a.minute - b.minute;
        });
        byTeam.set(teamId, arr);
    }

    // Convert to a plain object keyed by DB team UUID
    const result: Record<string, ReadonlyArray<MatchScorer>> = {};
    for (const [k, v] of byTeam.entries()) result[k] = v;
    return result;
}

/* ------------------------------------------------------------------------- */
/* Server component                                                           */
/* ------------------------------------------------------------------------- */

export default async function PostDetailsServer(
    {params: {lng, slug} = {} as { lng?: string; slug: string }}
): Promise<JSX.Element> {
    const {t} = await getTranslations(lng);
    const queries = new PostQueries();

    let post = await queries.getPostBySlugKey(slug);
    if (!post && isValidUUID(slug)) post = await queries.getPostById(slug);
    if (!post || post.status!=="PUBLISHED" || post.visibility!=="PUBLIC") return notFound();
    const relatedRows=await queries.getAllPosts({withTotalCounts:false,pagination:{page:1,pageSize:4,filters:[{field:"status",operation:"=",value:"PUBLISHED"},{field:"visibility",operation:"=",value:"PUBLIC"}],sorts:[{field:"publishedAt",operation:"desc"},{field:"createdAt",operation:"desc"}]}});

    const imageUrl: string = resolveImageUrl(post);
    const publishedDate: Date = post.publishedAt ?? post.createdAt ?? null;
    const publishedISO: string | null = publishedDate ? new Date(publishedDate).toISOString() : null;

    const readingTimeStored: number | null = Number(post.readingTimeMin ?? 0) || null;

    const h: ReadonlyHeaders = await headers();
    const shareUrl: string = buildAbsoluteUrl(`/blog/${slug}`, {localeCode: lng, headers: h});

    // Build related match model if this post is linked to a match
    let relatedMatch: RelatedMatchModel | null = null;
    if (post.match?.id) {
        const mq = new MatchQueries();
        const m = await mq.getMatchById(post.match.id);
        if (m) {
            const mediaQ = new MediaQueries();
            const homeLogo =
                (m.homeTeam.logoUrl?.trim?.() ?? "") ||
                (m.homeTeam.logoMedia ? mediaQ.generateFullUrl(m.homeTeam.logoMedia as MediaWithRelations) : "");
            const awayLogo =
                (m.awayTeam.logoUrl?.trim?.() ?? "") ||
                (m.awayTeam.logoMedia ? mediaQ.generateFullUrl(m.awayTeam.logoMedia as MediaWithRelations) : "");

            // Collect scorers grouped by team (by DB UUID)
            const byTeam = await collectScorersByTeam(m.id);
            const homeScorers = byTeam[m.homeTeam.id] ?? [];
            const awayScorers = byTeam[m.awayTeam.id] ?? [];

            relatedMatch = {
                href: pathBase(`/matches/${m.externalNumericId}`, lng ?? defaultLng),
                dateISO: m.dateUtc ? new Date(m.dateUtc).toISOString() : null,
                localHour: m.localHour ?? null,
                stadiumName: (m.stadium?.name as MultiLangValue) ?? null,
                status: m.status,
                leagueName: (m.league.name as MultiLangValue) ?? null,
                home: {
                    name: (m.homeTeam.name as MultiLangValue) ?? null,
                    logo: homeLogo || null,
                    score: m.homeScore ?? null,
                },
                away: {
                    name: (m.awayTeam.name as MultiLangValue) ?? null,
                    logo: awayLogo || null,
                    score: m.awayScore ?? null,
                },
                homeScorers,
                awayScorers,
            };
        }
    }

    const model: PostDetailsModel = {
        matchDetails: post.match?.id && relatedMatch?.status === 'FINISHED' ? await loadMatchDetailsModel({params: {lng: lng ?? defaultLng, idOrExt: post.match.id}}) : null,
        id: post.id,
        relatedPosts:(relatedRows?.data??[]).filter(p=>p.id!==post.id).slice(0,3).map(p=>({id:p.id,href:pathBase(`/blog/${p.slugKey||p.id}`,lng??defaultLng),title:parseToMultiLangValue(p.title),image:resolveImageUrl(p)||null,dateISO:new Date(p.publishedAt??p.createdAt).toISOString()})),
        href: shareUrl,
        title: parseToMultiLangValue(post.title),
        summary: parseToMultiLangValue(post.summary),
        content: parseToMultiLangValue(post.content),
        categoryName: parseToMultiLangValue(post.category?.name),
        publishedISO,
        authorName: post.authorName ?? null,
        image: imageUrl || null,
        readingTimeMin: readingTimeStored,
        relatedMatch,
    };

    return <PostDetailsClient model={model} translations={{backToBlog: t("backToBlog")}}/>;
}

