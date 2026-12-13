import {normalizeFacebookVideoUrl} from "@/custom_utils/facebookVideo";
import type {JSX} from "react";
import {headers} from "next/headers";
import {notFound} from "next/navigation";
import {getTranslations} from "@/app/i18n/server_translation";
import {isValidUUID, type MultiLangValue} from "@nextjs-shared/shared";
import {buildAbsoluteUrl, pathBase} from "@/custom_utils/urlUtils";
import MatchHighlightQueries, {
    type GetAllMatchHighlightsResult, type MatchHighlightWithRelations
} from "@/db/queries/MatchHighlightQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {Prisma} from "@/generated/prisma/client";

/* ----------------------------- types ----------------------------- */

export interface HighlightSummaryModel {
    homeName?: string | null;
    awayName?: string | null;
    homeScore?: number | null;
    awayScore?: number | null;
    homeLogoUrl?: string | null;
    awayLogoUrl?: string | null;
    competition?: string | null;
}

export type HighlightVideoModel =
    | { kind: "youtube"; url: string; id: string }
    | { kind: "facebook"; url: string }
    | { kind: "file"; url: string; mime: string }
    | null;

export interface HighlightDetailsModel {
    id: string;
    href: string;               // absolute URL for share/copy
    title: MultiLangValue;
    tag?: MultiLangValue;
    image: string | null;       // poster/cover (also used when video cannot load)
    video: HighlightVideoModel; // YouTube or native file
    dateISO: string | null;
    durationSec: number | null;
    viewsCount: number;
    summary?: HighlightSummaryModel;
}

export interface HighlightTeaserModel {
    id: string;
    href: string;
    title: MultiLangValue;
    image: string | null;
    durationSec: number | null;
    summary?: HighlightSummaryModel;
}

/* ------------------------ helpers (no any) ------------------------ */

function isRecord(v: unknown): v is Record<string, unknown> {
    return typeof v === "object" && v !== null && !Array.isArray(v);
}

function getString(obj: Record<string, unknown>, key: string): string | null {
    const v = obj[key];
    return typeof v === "string" && v.trim().length > 0 ? v : null;
}

function getNumber(obj: Record<string, unknown>, key: string): number | null {
    const v = obj[key];
    return typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null;
}

function pickStr(obj: Record<string, unknown>, path: ReadonlyArray<string>): string | null {
    let cur: unknown = obj;
    for (const k of path) {
        if (!isRecord(cur)) return null;
        cur = cur[k];
    }
    return typeof cur === "string" && cur.trim().length > 0 ? cur : null;
}

function pickNum(obj: Record<string, unknown>, path: ReadonlyArray<string>): number | null {
    let cur: unknown = obj;
    for (const k of path) {
        if (!isRecord(cur)) return null;
        cur = cur[k];
    }
    return typeof cur === "number" && Number.isFinite(cur) ? Math.trunc(cur) : null;
}

function youtubeIdFromUrl(url: string | null | undefined): string | null {
    if (!url) return null;
    try {
        const u = new URL(url);
        const host = u.hostname.replace(/^www\./, "");
        if (host === "youtu.be") {
            return u.pathname.split("/").filter(Boolean)[0] ?? null;
        }
        const v = u.searchParams.get("v");
        if (v) return v;
        const m = u.pathname.match(/\/(embed|v)\/([^/?#]+)/i);
        return m?.[2] ?? null;
    } catch {
        return null;
    }
}

function youtubeThumb(id: string): string {
    return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

function posterFromDetails(details: Prisma.JsonValue | null | undefined): string | null {
    if (!details || typeof details !== "object") return null;
    const root = details as Record<string, unknown>;
    const ps = getString(root, "poster") ?? (isRecord(root.poster as unknown) ? getString(root.poster as Record<string, unknown>, "url") : null);
    const th = getString(root, "thumbnail") ?? (isRecord(root.thumbnail as unknown) ? getString(root.thumbnail as Record<string, unknown>, "url") : null);
    return ps ?? th ?? null;
}

function joinEndpoint(endpoint: string | null | undefined, path: string): string {
    if (!endpoint || !path.startsWith("/")) return path;
    try {
        const u = new URL(endpoint);
        u.pathname = path;
        return u.toString();
    } catch {
        return path;
    }
}

function looksLikeI18nObject(obj: Record<string, unknown>): boolean {
    const keys = Object.keys(obj);
    if (keys.length === 0) return false;
    const allowed = new Set<string>(["ara", "ar", "en", "eng", "he", "heb"]);
    return keys.every((k) => allowed.has(k) && typeof obj[k] === "string");
}

function extractSummaryMeta(json: Prisma.JsonValue | null): HighlightSummaryModel | undefined {
    if (!json || typeof json !== "object") return undefined;
    const root = json as Record<string, unknown>;
    const meta = isRecord(root.meta as unknown) ? (root.meta as Record<string, unknown>) : undefined;
    const s = meta ?? root;
    if (!isRecord(s)) return undefined;
    if (looksLikeI18nObject(s)) return undefined;

    const homeName =
        getString(s, "homeName") ?? pickStr(s, ["home", "name"]) ?? pickStr(s, ["teamA", "name"]);
    const awayName =
        getString(s, "awayName") ?? pickStr(s, ["away", "name"]) ?? pickStr(s, ["teamB", "name"]);
    const homeScore = getNumber(s, "homeScore") ?? getNumber(s, "scoreA") ?? pickNum(s, ["home", "score"]);
    const awayScore = getNumber(s, "awayScore") ?? getNumber(s, "scoreB") ?? pickNum(s, ["away", "score"]);
    const competition = getString(s, "competition") ?? getString(s, "tournament") ?? getString(s, "league");

    const homeLogoUrl =
        getString(s, "homeLogoUrl") ?? pickStr(s, ["home", "logoUrl"]) ?? pickStr(s, ["teamA", "logoUrl"]);
    const awayLogoUrl =
        getString(s, "awayLogoUrl") ?? pickStr(s, ["away", "logoUrl"]) ?? pickStr(s, ["teamB", "logoUrl"]);

    if (
        !homeName && !awayName &&
        homeScore === null && awayScore === null &&
        !competition && !homeLogoUrl && !awayLogoUrl
    ) return undefined;

    return {
        homeName: homeName ?? null,
        awayName: awayName ?? null,
        homeScore: homeScore ?? null,
        awayScore: awayScore ?? null,
        competition: competition ?? null,
        homeLogoUrl: homeLogoUrl ?? null,
        awayLogoUrl: awayLogoUrl ?? null,
    };
}

function bestCoverUrl(h: MatchHighlightWithRelations, mq: MediaQueries): string | null {
    if (h.coverMedia) return mq.generateFullUrl(h.coverMedia);
    if (h.videoMedia) {
        const mt = (h.videoMedia.mimeType || "").toLowerCase();
        if (mt.startsWith("image/")) return mq.generateFullUrl(h.videoMedia);
        const p = posterFromDetails(h.videoMedia.details);
        if (p) return p.startsWith("/") ? joinEndpoint(h.videoMedia.server?.endpoint ?? null, p) : p;
    }
    const id = youtubeIdFromUrl(h.youtubeUrl ?? null);
    return id ? youtubeThumb(id) : null;
}

/* ------------------------------- server ------------------------------- */

type ServerParams = { params: { lng?: string; slug: string } };

export default async function HighlightDetailsServer(
    {params: {lng, slug}}: ServerParams
): Promise<JSX.Element> {
    const {t, iso3Locale} = await getTranslations(lng);
    const queries = new MatchHighlightQueries();
    const mq = new MediaQueries();

    let h = await queries.getMatchHighlightBySlugKey(slug);
    if (!h && isValidUUID(slug)) h = await queries.getMatchHighlightById(slug);
    if (!h || h.visibility === "PRIVATE") return notFound();

    const cover = bestCoverUrl(h, mq);

    const date: Date | null =
        ((h.eventDate as Date | null) ?? null) ||
        ((h.publishedAt as Date | null) ?? null) ||
        ((h.createdAt as Date | null) ?? null) ||
        null;

    // Build video model
    let video: HighlightVideoModel = null;
    const mt = h.videoMedia ? (h.videoMedia.mimeType || "").toLowerCase() : "";
    if (h.videoSource === "FACEBOOK" && normalizeFacebookVideoUrl(h.facebookUrl)) {
        video = {kind:"facebook",url:normalizeFacebookVideoUrl(h.facebookUrl)!};
    } else if (h.videoSource === "YOUTUBE" && h.youtubeUrl) {
        const id = youtubeIdFromUrl(h.youtubeUrl);
        if (id) video = {kind: "youtube", url: h.youtubeUrl, id};
    } else if (h.videoSource === "MEDIA" && h.videoMedia && mt.startsWith("video/")) {
        video = {kind: "file", url: mq.generateFullUrl(h.videoMedia), mime: h.videoMedia.mimeType};
    }

    const hdrs = await headers();
    const href = buildAbsoluteUrl(`/highlights/${slug}`, {localeCode: lng, headers: hdrs});

    const model: HighlightDetailsModel = {
        id: h.id,
        href,
        title: parseToMultiLangValue(h.title),
        tag: parseToMultiLangValue(h.highlight),
        image: cover,
        video,
        dateISO: date ? date.toISOString() : null,
        durationSec: typeof h.durationSeconds === "number" ? h.durationSeconds : null,
        viewsCount: typeof h.viewsCount === "number" ? h.viewsCount : 0,
        summary: extractSummaryMeta(h.highlight as Prisma.JsonValue | null),
    };

    // Load more highlights: pick latest 6 excluding current
    const result: GetAllMatchHighlightsResult<MatchHighlightWithRelations> | null = await queries.getAllMatchHighlights({
        pagination: {
            page: 1,
            pageSize: 12,
            filters: [{field: "visibility", operation: "=", value: "PUBLIC"}],
            sorts: [{field: "eventDate", operation: "desc"}, {field: "createdAt", operation: "desc"}],
        },
    });

    const morePool = (result?.data ?? []).filter((x) => x.id !== h.id).slice(0, 6);
    const more: HighlightTeaserModel[] = morePool.map((x) => ({
        id: x.id,
        href: pathBase(`/highlights/${x.slugKey ?? x.id}`, iso3Locale),
        title: parseToMultiLangValue(x.title),
        image: bestCoverUrl(x, mq),
        durationSec: typeof x.durationSeconds === "number" ? x.durationSeconds : null,
        summary: extractSummaryMeta(x.highlight as Prisma.JsonValue | null),
    }));

    const Client = (await import("./HighlightDetailsClient")).default;
    return <Client model={model} more={more} translations={{backToHighlights: t("backToHighlights")}}/>;
}

