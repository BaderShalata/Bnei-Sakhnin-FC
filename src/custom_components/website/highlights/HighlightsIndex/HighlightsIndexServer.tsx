import prisma from "@/custom_utils/prisma";
import type {JSX} from "react";
import {Prisma} from "@/generated/prisma/client";
import type {SortModel, FilterModel} from "@nextjs-shared/shared";
import {defaultLng} from "@/config/localizationConfig";
import {pathBase} from "@/custom_utils/urlUtils";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import MatchHighlightQueries, {
    type GetAllMatchHighlightsResult,
    type MatchHighlightWithRelations
} from "@/db/queries/MatchHighlightQueries";
import type {MultiLangValue} from "@nextjs-shared/shared";
import MediaQueries from "@/db/queries/MediaQueries";
import HighlightsIndexClient from "./HighlightsIndexClient";

export interface HighlightCardModel {
    id: string;
    href: string;
    title: MultiLangValue;
    tag?: MultiLangValue;
    dateISO: string | null;
    durationSec: number | null;
    image: string | null;
    summary?: {
        homeName?: string | null;
        awayName?: string | null;
        homeScore?: number | null;
        awayScore?: number | null;
        homeLogoUrl?: string | null;
        awayLogoUrl?: string | null;
        competition?: string | null;
    };
}

export interface HighlightsPaginationModel {
    currentPage: number;
    totalPages: number;
    basePath: string; // locale-aware /highlights
}

const PAGE_SIZE = 12 as const;

const SORTS: ReadonlyArray<SortModel> = [
    {field: "eventDate", operation: "desc"},
    {field: "publishedAt", operation: "desc"},
    {field: "createdAt", operation: "desc"},
];

/* -------------------- helpers: safe JSON & media fallbacks -------------------- */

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
    const ps = getString(root, "poster");
    if (ps) return ps;
    const th = getString(root, "thumbnail");
    if (th) return th;

    const posterObj = isRecord(root.poster as unknown)
        ? (root.poster as Record<string, unknown>)
        : undefined;
    const posterUrl = posterObj ? getString(posterObj, "url") : null;
    if (posterUrl) return posterUrl;

    const thumbObj = isRecord(root.thumbnail as unknown)
        ? (root.thumbnail as Record<string, unknown>)
        : undefined;
    const thumbUrl = thumbObj ? getString(thumbObj, "url") : null;
    return thumbUrl ?? null;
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

function looksLikeI18nObject(obj: Record<string, unknown>): boolean {
    const keys = Object.keys(obj);
    if (keys.length === 0) return false;
    const allowed = new Set<string>(["ara", "ar", "en", "eng", "he", "heb"]);
    return keys.every((k) => allowed.has(k) && typeof obj[k] === "string");
}

function extractSummaryMeta(highlightJson: Prisma.JsonValue | null): HighlightCardModel["summary"] | undefined {
    if (!highlightJson || typeof highlightJson !== "object") return undefined;
    const root = highlightJson as Record<string, unknown>;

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

/* --------------------------------- server --------------------------------- */

export default async function HighlightsIndexServer(
    {
        params: {lng = defaultLng} = {} as { lng?: string },
        paging: {page = 1} = {},
    }: {
        params?: { lng?: string };
        paging?: { page?: number };
    }
): Promise<JSX.Element> {
    const queries = new MatchHighlightQueries();
    const mq = new MediaQueries();

    const filters: FilterModel[] = [
        {field: "visibility", operation: "=", value: "PUBLIC"},
    ];

    const result: GetAllMatchHighlightsResult<MatchHighlightWithRelations> | null = await queries.getAllMatchHighlights({
        withTotalCounts: true,
        pagination: {
            page: 1,
            pageSize: Math.max(1, await prisma.matchHighlight.count({where:{visibility:"PUBLIC"}})),
            filters,
            sorts: [...SORTS],
        },
    });

    const items: HighlightCardModel[] = (result?.data ?? []).map((h) => {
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
            title: parseToMultiLangValue(h.title),
            tag: parseToMultiLangValue(h.highlight),
            dateISO: date ? date.toISOString() : null,
            durationSec: typeof h.durationSeconds === "number" ? h.durationSeconds : null,
            image,
            summary,
        };
    });

    // Imported rounds share an import date: show the highest round first
    // within that date, while preserving chronological order across seasons.
    const roundNumber = (item: HighlightCardModel): number => {
        const title = Object.values(item.title ?? {}).join(" ");
        const match = title.match(/(?:מחזור|الجولة|round)\s*(\d+)/i);
        return match ? Number(match[1]) : -1;
    };
    items.sort((a, b) => {
        const dayA = a.dateISO?.slice(0, 10) ?? "";
        const dayB = b.dateISO?.slice(0, 10) ?? "";
        if (dayA !== dayB) return dayB.localeCompare(dayA);
        return roundNumber(b) - roundNumber(a);
    });

    const total = typeof result?.totalCount === "number" ? result?.totalCount : 0;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

    const pagination: HighlightsPaginationModel = {
        currentPage: page,
        totalPages,
        basePath: pathBase("/highlights", lng),
    };

    return <HighlightsIndexClient items={items} pagination={pagination}/>;
}

