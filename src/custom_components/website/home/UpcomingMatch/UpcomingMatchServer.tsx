import type {JSX} from "react";
import {getTranslations} from "@/app/i18n/server_translation";
import UpcomingMatchClient, {type UpcomingMatchViewModel} from "./UpcomingMatchClient";
import {CURRENT_SEASON, FAV_TEAM_ID} from "@/config/apiConfigs";
import {safeTicketUrl, ticketSettingKey} from "@/custom_utils/matchTickets";
import prisma from "@/custom_utils/prisma";
import {Prisma, MatchStageType} from "@/generated/prisma/client";
import MediaQueries, {mediaArgs, type MediaWithRelations} from "@/db/queries/MediaQueries";
import {getStringFromPrismaJson} from "@nextjs-shared/shared";

/* ----------------------- typed includes for Prisma ----------------------- */
const teamSelect = {
    externalNumericId: true,
    name: true,
    logoUrl: true,
    logoMedia: { include: mediaArgs.include },
} satisfies Prisma.TeamSelect;

const matchInclude = {
    homeTeam: { select: teamSelect },
    awayTeam: { select: teamSelect },
    stadium: { select: { name: true } },
    league: { select: { name: true } },
} satisfies Prisma.MatchInclude;

type MatchWithRelations = Prisma.MatchGetPayload<{ include: typeof matchInclude }>;

/* ------------------------------- helpers -------------------------------- */
function isNonEmpty(s?: string | null): s is string {
    return typeof s === "string" && s.trim() !== "";
}

function mapLocale(iso3: string): string {
    if (iso3 === "ara") return "ar-EG";
    if (iso3 === "heb") return "he-IL";
    return "en-US";
}

function diffAbs(a?: Date | null, b?: Date | null): number {
    const ax = a ? a.getTime() : Number.POSITIVE_INFINITY;
    const bx = b ? b.getTime() : Number.POSITIVE_INFINITY;
    return Math.abs(ax - bx);
}

/* ------------------------------ DB lookups ------------------------------ */
async function getNextFavMatch(now: Date): Promise<MatchWithRelations | null> {
    return prisma.match.findFirst({
        where: {
            season: {code: CURRENT_SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            dateUtc: {gte: now},
            OR: [
                {homeTeam: {externalNumericId: FAV_TEAM_ID}},
                {awayTeam: {externalNumericId: FAV_TEAM_ID}},
            ],
        },
        orderBy: {dateUtc: "asc"},
        include: matchInclude,
    });
}

async function getNearestFavMatch(now: Date): Promise<MatchWithRelations | null> {
    const [prev, next] = await Promise.all([
        prisma.match.findFirst({
            where: {
                season: {code: CURRENT_SEASON},
                stage: MatchStageType.REGULAR_SEASON,
                dateUtc: {lte: now},
                OR: [
                    {homeTeam: {externalNumericId: FAV_TEAM_ID}},
                    {awayTeam: {externalNumericId: FAV_TEAM_ID}},
                ],
            },
            orderBy: {dateUtc: "desc"},
            include: matchInclude,
        }),
        prisma.match.findFirst({
            where: {
                season: {code: CURRENT_SEASON},
                stage: MatchStageType.REGULAR_SEASON,
                dateUtc: {gte: now},
                OR: [
                    {homeTeam: {externalNumericId: FAV_TEAM_ID}},
                    {awayTeam: {externalNumericId: FAV_TEAM_ID}},
                ],
            },
            orderBy: {dateUtc: "asc"},
            include: matchInclude,
        }),
    ]);

    if (prev && next) {
        return diffAbs(prev.dateUtc, now) <= diffAbs(next.dateUtc, now) ? prev : next;
    }
    return next ?? prev ?? null;
}

async function getNextGenericMatch(now: Date): Promise<MatchWithRelations | null> {
    return prisma.match.findFirst({
        where: {
            season: {code: CURRENT_SEASON},
            stage: MatchStageType.REGULAR_SEASON,
            dateUtc: {gte: now},
        },
        orderBy: {dateUtc: "asc"},
        include: matchInclude,
    });
}

async function getNearestGenericMatch(now: Date): Promise<MatchWithRelations | null> {
    const [prev, next] = await Promise.all([
        prisma.match.findFirst({
            where: {
                season: {code: CURRENT_SEASON},
                stage: MatchStageType.REGULAR_SEASON,
                dateUtc: {lte: now},
            },
            orderBy: {dateUtc: "desc"},
            include: matchInclude,
        }),
        prisma.match.findFirst({
            where: {
                season: {code: CURRENT_SEASON},
                stage: MatchStageType.REGULAR_SEASON,
                dateUtc: {gte: now},
            },
            orderBy: {dateUtc: "asc"},
            include: matchInclude,
        }),
    ]);

    if (prev && next) {
        return diffAbs(prev.dateUtc, now) <= diffAbs(next.dateUtc, now) ? prev : next;
    }
    return next ?? prev ?? null;
}

function teamLogoUrl(
    m: MatchWithRelations["homeTeam"] | MatchWithRelations["awayTeam"],
    mediaQueries: MediaQueries,
    fallback: "/assets/images/teams/1.png" | "/assets/images/teams/2.png"
): string {
    if (m?.logoMedia) {
        const vm = mediaQueries.generateMediaFileViewModel(
            m.logoMedia as unknown as MediaWithRelations
        );
        if (isNonEmpty(vm?.url)) return vm.url;
    }
    if (isNonEmpty(m?.logoUrl)) return m!.logoUrl!;
    return fallback;
}

/* ====================================================================== */
export default async function UpcomingMatchServer(
    {
        params: {lng} = {} as { lng?: string },
    }: {
        params?: { lng?: string };
    }): Promise<JSX.Element> {
    const {t, iso3Locale} = await getTranslations(lng);
    const mediaQueries = new MediaQueries();
    const now = new Date();

    // 1) Try next match for favorite team
    const chosen =
        (await getNextFavMatch(now)) ??
        // 2) If none, nearest (past/future) for favorite team
        (await getNearestFavMatch(now)) ??
        // 3) If still none, next generic match in season
        (await getNextGenericMatch(now)) ??
        // 4) Finally nearest generic match
        (await getNearestGenericMatch(now));

    if (!chosen) {
        return (
            <section className="relative overflow-hidden py-12 text-white text-center">
                <span aria-hidden className="absolute inset-0 -z-10 bg-black/90"/>
                <p className="text-sm opacity-80">{t("noMatches") ?? "No matches found"}</p>
            </section>
        );
    }

    const locale: string = mapLocale(iso3Locale);

    const homeName: string = getStringFromPrismaJson(chosen.homeTeam?.name, iso3Locale) ?? t("unknown");
    const awayName: string = getStringFromPrismaJson(chosen.awayTeam?.name, iso3Locale) ?? t("unknown");
    const stadiumName: string = getStringFromPrismaJson(chosen.stadium?.name, iso3Locale) ?? t("unknown");

    const homeLogo: string = teamLogoUrl(chosen.homeTeam, mediaQueries, "/assets/images/teams/1.png");
    const awayLogo: string = teamLogoUrl(chosen.awayTeam, mediaQueries, "/assets/images/teams/2.png");

    const dt = chosen.dateUtc ? new Date(chosen.dateUtc) : now;

    const isUpcoming = Boolean(chosen.dateUtc && chosen.dateUtc > now && ["UNKNOWN", "SCHEDULED"].includes(chosen.status));
    const ticketSetting = isUpcoming ? await prisma.systemSetting.findUnique({
        where: {key: ticketSettingKey(chosen.id)}, select: {value: true},
    }) : null;

    const vm: UpcomingMatchViewModel = {
        isUpcoming,
        ticketUrl: safeTicketUrl(ticketSetting?.value),
        heading: t("upcomingMatch"),
        teamA: {
            name: homeName,
            logo: homeLogo,
            scorePlaceholder: "–",
        },
        teamB: {
            name: awayName,
            logo: awayLogo,
            scorePlaceholder: "–",
        },
        date: dt.toLocaleDateString(locale, {month: "long", day: "2-digit", year: "numeric"}).toUpperCase(),
        stadium: stadiumName,
        time: dt.toLocaleTimeString(locale, {hour: "2-digit", minute: "2-digit", hour12: true}).toLowerCase(),
    };

    return <UpcomingMatchClient match={vm}/>;
}
