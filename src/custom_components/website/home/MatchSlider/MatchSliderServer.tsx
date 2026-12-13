import {JSX} from "react";
import MatchSliderClient from "@/custom_components/website/home/MatchSlider/MatchSliderClient";
import {getTranslations} from "@/app/i18n/server_translation";
import {CURRENT_SEASON, FAV_TEAM_ID} from "@/config/apiConfigs";
import prisma from "@/custom_utils/prisma";
import {Prisma, MatchStageType, MatchStatusType} from "@/generated/prisma/client";
import MediaQueries, {
    mediaArgs, type MediaWithRelations, } from "@/db/queries/MediaQueries";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import PostQueries from "@/db/queries/PostQueries";
import {pathBase} from "@/custom_utils/urlUtils";
import {defaultLng} from "@/config/localizationConfig";

/* ----------------------- Prisma typed selects/includes ----------------------- */
const teamSelect = {
    externalNumericId: true,
    name: true,
    logoUrl: true,
    logoMedia: { include: mediaArgs.include }, // include server for full URL generation
} satisfies Prisma.TeamSelect;

const matchInclude = {
    homeTeam: { select: teamSelect },
    awayTeam: { select: teamSelect },
    league: true,
    stadium: { select: { name: true } },
} satisfies Prisma.MatchInclude;

type MatchWithRelations = Prisma.MatchGetPayload<{ include: typeof matchInclude }>;

/* --------------------------------- helpers --------------------------------- */
function nonEmpty(s?: string | null): s is string {
    return typeof s === "string" && s.trim().length > 0;
}

function two(n: number) {
    return String(n).padStart(2, "0");
}

function fromUtcToLocalStrings(d?: Date | null): { date: string; hour: string } | null {
    if (!d) return null;
    const year = d.getFullYear();
    const yy = two(year % 100);
    const mm = two(d.getMonth() + 1);
    const dd = two(d.getDate());
    const HH = two(d.getHours());
    const MM = two(d.getMinutes());
    return {date: `${dd}.${mm}.${yy}`, hour: `${HH}:${MM}`};
}

function parseLocalToTs(localDate?: string | null, localHour?: string | null): number {
    const [dd, mm, yy] = (localDate ?? "").split(".").map(Number);
    const [HH, MM] = (localHour ?? "00:00").split(":").map(Number);
    if (!dd || !mm || yy == null) return Number.POSITIVE_INFINITY;
    return new Date(2000 + yy, (mm - 1) || 0, dd || 1, HH || 0, MM || 0, 0).getTime();
}

function matchTimestamp(m: MatchWithRelations): number {
    if (m.dateUtc) return new Date(m.dateUtc).getTime();
    return parseLocalToTs(m.localDate ?? undefined, m.localHour ?? undefined);
}

function pickLocalStrings(m: MatchWithRelations): { date: string; hour: string } {
    if (nonEmpty(m.localDate) && nonEmpty(m.localHour)) return {date: m.localDate!, hour: m.localHour!};
    const f = fromUtcToLocalStrings(m.dateUtc ? new Date(m.dateUtc) : null);
    return f ?? {date: "", hour: ""};
}

function teamLogoUrl(
    team: MatchWithRelations["homeTeam"] | MatchWithRelations["awayTeam"],
    mediaQueries: MediaQueries
): string | null {
    if (team?.logoMedia) {
        const vm = mediaQueries.generateMediaFileViewModel(
            team.logoMedia as unknown as MediaWithRelations
        );
        if (nonEmpty(vm?.url)) return vm.url;
    }
    if (nonEmpty(team?.logoUrl)) return team!.logoUrl!;
    return null;
}

/* --------------------------------- queries --------------------------------- */
async function getFavMatches(): Promise<MatchWithRelations[]> {
    const favId = Number(FAV_TEAM_ID);
    return prisma.match.findMany({
        where: {
            season: {code: CURRENT_SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            OR: [
                {homeTeam: {externalNumericId: favId}},
                {awayTeam: {externalNumericId: favId}},
            ],
        },
        include: matchInclude,
    });
}

/* ========================================================================== */
export default async function MatchSliderServer(
    {
        params: {lng} = {} as { lng?: string },
    }: {
        params?: { lng?: string };
    }): Promise<JSX.Element> {
    const {t} = await getTranslations(lng);
    const mediaQueries = new MediaQueries();

    // 1) Load matches
    const matches = await getFavMatches();
    if (!matches.length) return <p className="text-center py-6">{t("noMatches")}</p>;

    // 2) Preload related posts by matchId (published & public)
    const postQ = new PostQueries();
    const matchIds = matches.map((m) => m.id);
    const relatedPosts = await postQ.getPublishedPostsByMatchIds(matchIds);

    const postByMatchId: ReadonlyMap<string, typeof relatedPosts[number]> = new Map(
        relatedPosts
            .filter((p) => p.matchId)
            .map((p) => [p.matchId as string, p]),
    );

    // 3) Split & order WITHOUT Date.now()
    const finished = matches
        .filter((m) => m.status === MatchStatusType.FINISHED)
        .sort((a, b) => matchTimestamp(b) - matchTimestamp(a));

    const upcoming = matches
        .filter(
            (m) =>
                (m.status === MatchStatusType.SCHEDULED || m.status === MatchStatusType.LIVE || m.status === MatchStatusType.UNKNOWN) &&
                matchTimestamp(m) >= Date.now()
        )
        .sort((a, b) => matchTimestamp(a) - matchTimestamp(b));

    // 4) Map to client model
    const mapMatch = (m: MatchWithRelations, status: "finished" | "upcoming") => {
        const {date, hour} = pickLocalStrings(m);

        const homeName: MultiLangValue = parseToMultiLangValue(m.homeTeam?.name);
        const awayName: MultiLangValue = parseToMultiLangValue(m.awayTeam?.name);
        const stadiumName: MultiLangValue = parseToMultiLangValue(m.stadium?.name);
        const leagueName: MultiLangValue = parseToMultiLangValue(m.league?.name);

        const homeLogo: string | null = teamLogoUrl(m.homeTeam, mediaQueries);
        const awayLogo: string | null = teamLogoUrl(m.awayTeam, mediaQueries);

        const rp = postByMatchId.get(m.id) ?? null;
        const postHref: string | null = rp ? pathBase(`/blog/${rp.slugKey ?? rp.id}`, lng ?? defaultLng) : null;

        return {
            id: String(m.externalNumericId ?? m.id),
            date,
            hour,
            stadium: stadiumName,
            leagueName,
            status,
            team1: {
                name: homeName,
                logoUrl: homeLogo,
                score: status === "finished" ? (typeof m.homeScore === "number" ? m.homeScore : null) : null,
            },
            team2: {
                name: awayName,
                logoUrl: awayLogo,
                score: status === "finished" ? (typeof m.awayScore === "number" ? m.awayScore : null) : null,
            },
            postHref,
        };
    };

    const ordered = [
        ...finished.slice(0, 3).map((m) => mapMatch(m, "finished")),
        ...upcoming.map((m) => mapMatch(m, "upcoming")),
    ];

    if (!ordered.length) return <p className="text-center py-6">{t("noMatches")}</p>;

    return <MatchSliderClient matches={ordered}/>;
}

