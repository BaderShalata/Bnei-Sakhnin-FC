import type {JSX} from "react";
import {Prisma} from "@/generated/prisma/client";
import MatchHighlightQueries, {
    type GetAllMatchHighlightsResult, type MatchHighlightWithRelations, } from "@/db/queries/MatchHighlightQueries";
import type {MultiLangValue} from "@nextjs-shared/shared";
import MediaQueries from "@/db/queries/MediaQueries";
import type {SortModel, FilterModel} from "@nextjs-shared/shared";
import {defaultLng} from "@/config/localizationConfig";
import {pathBase} from "@/custom_utils/urlUtils";

/* ----------------------------- Types ----------------------------- */
/** Scoreboard/summary shown on thumbnails */
export interface HighlightSummaryModel {
    homeName?: string | null;
    awayName?: string | null;
    homeScore?: number | null;
    awayScore?: number | null;
    homeLogoUrl?: string | null;
    awayLogoUrl?: string | null;
    competition?: string | null;
}

/** Model passed to the client */
export interface HighlightCardModel {
    id: string;
    href: string;
    title: MultiLangValue;
    tag?: MultiLangValue;        // small label highlighted inside the title
    dateISO: string | null;      // eventDate || publishedAt || createdAt
    durationSec: number | null;  // formatted on the client (mm:ss)
    image: string | null;        // resolved absolute URL or null
    summary?: HighlightSummaryModel;
}

const SORTS: ReadonlyArray<SortModel> = [
    {field: "createdAt", operation: "desc"},
    {field: "publishedAt", operation: "desc"},
];

/* ----------------------------- Helpers (no `any`) ----------------------------- */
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

function posterFromDetails(details: Prisma.JsonValue | null | undefined): string | null {
    if (!details || typeof details !== "object") return null;
    const root = details as Record<string, unknown>;
    // Accept: poster (string), poster.url, thumbnail (string), thumbnail.url
    const directPoster = getString(root, "poster");
    if (directPoster) return directPoster;
    const directThumb = getString(root, "thumbnail");
    if (directThumb) return directThumb;

    const posterObj = isRecord(root.poster as unknown) ? (root.poster as Record<string, unknown>) : undefined;
    const posterUrl = posterObj ? getString(posterObj, "url") : null;
    if (posterUrl) return posterUrl;

    const thumbObj = isRecord(root.thumbnail as unknown) ? (root.thumbnail as Record<string, unknown>) : undefined;
    const thumbUrl = thumbObj ? getString(thumbObj, "url") : null;
    return thumbUrl ?? null;
}

function looksLikeI18nObject(obj: Record<string, unknown>): boolean {
    const keys = Object.keys(obj);
    if (keys.length === 0) return false;
    const allowed = new Set<string>(["ara", "ar", "en", "eng", "he", "heb"]);
    return keys.every((k) => allowed.has(k) && typeof obj[k] === "string");
}

/** Extract structured summary from `highlight` JSON (if present). */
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
    const homeScore =
        getNumber(s, "homeScore") ?? getNumber(s, "scoreA") ?? pickNum(s, ["home", "score"]);
    const awayScore =
        getNumber(s, "awayScore") ?? getNumber(s, "scoreB") ?? pickNum(s, ["away", "score"]);
    const competition = getString(s, "competition") ?? getString(s, "tournament") ?? getString(s, "league");

    const homeLogoUrl =
        getString(s, "homeLogoUrl") ?? pickStr(s, ["home", "logoUrl"]) ?? pickStr(s, ["teamA", "logoUrl"]);
    const awayLogoUrl =
        getString(s, "awayLogoUrl") ?? pickStr(s, ["away", "logoUrl"]) ?? pickStr(s, ["teamB", "logoUrl"]);

    if (
        !homeName && !awayName &&
        homeScore === null && awayScore === null &&
        !competition && !homeLogoUrl && !awayLogoUrl
    ) {
        return undefined;
    }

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

/** Prefer coverMedia, else image/video poster, else YouTube thumb. */
function bestCoverUrl(h: MatchHighlightWithRelations, mq: MediaQueries): string | null {
    if (h.coverMedia) return mq.generateFullUrl(h.coverMedia);

    if (h.videoMedia) {
        const mt = (h.videoMedia.mimeType || "").toLowerCase();
        if (mt.startsWith("image/")) return mq.generateFullUrl(h.videoMedia);

        const p = posterFromDetails(h.videoMedia.details);
        if (p) {
            return p.startsWith("/") ? joinEndpoint(h.videoMedia.server?.endpoint ?? null, p) : p;
        }
    }

    const id = youtubeIdFromUrl(h.youtubeUrl ?? null);
    return id ? youtubeThumb(id) : null;
}

/* ----------------------------- Server component ----------------------------- */
type ServerParams = { params?: { lng?: string } };

export default async function MatchHighlightsServer(
    {params: {lng = defaultLng} = {} as { lng?: string }}: ServerParams
): Promise<JSX.Element> {
    const queries = new MatchHighlightQueries();
    const mq = new MediaQueries();

    // Only public highlights
    const filters: FilterModel[] = [{field: "visibility", operation: "=", value: "PUBLIC"}];

    const result: GetAllMatchHighlightsResult<MatchHighlightWithRelations> | null = await queries.getAllMatchHighlights({
        withTotalCounts: false,
        pagination: {
            page: 1,
            pageSize: 5, // 1 feature + 4 small cards
            filters,
            sorts: [...SORTS],
        },
    });

    const items: HighlightCardModel[] = (result?.data ?? []).map((h: MatchHighlightWithRelations) => {
        const date: Date | null =
            ((h.eventDate as Date | null) ?? null) ||
            ((h.publishedAt as Date | null) ?? null) ||
            ((h.createdAt as Date | null) ?? null) ||
            null;

        const href = h.slugKey
            ? pathBase(`/highlights/${h.slugKey}`, lng)
            : pathBase(`/highlights/${h.id}`, lng);

        const image = bestCoverUrl(h, mq);
        const summary = extractSummaryMeta(h.highlight as Prisma.JsonValue | null);

        return {
            id: h.id,
            href,
            title: (h.title ?? {}) as MultiLangValue,
            tag: (h.highlight ?? undefined) as MultiLangValue | undefined,
            dateISO: date ? date.toISOString() : null,
            durationSec: typeof h.durationSeconds === "number" ? h.durationSeconds : null,
            image,
            summary,
        };
    });

    const Client = (await import("./MatchHighlightsClient")).default;
    return <Client items={items}/>;
}
