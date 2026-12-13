import type {JSX} from "react";
import {headers} from "next/headers";
import {notFound} from "next/navigation";
import {getTranslations} from "@/app/i18n/server_translation";
import {isValidUUID, type MultiLangValue} from "@nextjs-shared/shared";
import PlayerQueries, {type GetAllPlayersResult, PlayerWithRelations} from "@/db/queries/PlayerQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import {buildAbsoluteUrl, pathBase} from "@/custom_utils/urlUtils";
import {ReadonlyHeaders} from "next/dist/server/web/spec-extension/adapters/headers";
import type {AggregatedPlayerStats, AdvancedAggregates, PlayerRecentMatch} from "@/db/queries/PlayerQueries";

/* -------------------------------------------------------------------------- */
/* Types                                                                       */
/* -------------------------------------------------------------------------- */
export interface PlayerStatsModel {
    appearances: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
}

export interface PlayerAdvancedModel extends AdvancedAggregates {}

export interface PlayerRecentMatchModel {
    matchId: string;
    dateISO: string | null;
    stage: string;
    isHome: boolean;
    opponentName: MultiLangValue | null;
    scoreText: string | null;
    result: "W" | "D" | "L" | null;

    minutes: number;
    goals: number;
    assists: number;
    expectedGoals: number | null;
    yellowCards: number;
    redCards: number;
}

export interface PlayerDetailsModel {
    id: string;
    href: string; // absolute URL for share/copy
    name: MultiLangValue;
    biography: MultiLangValue;
    image: string | null; // tall portrait
    role: string | null;
    positionPrimary: string | null;
    positionSecondary: string | null;
    shirtNumber: number | null;
    preferredFoot: string | null;
    birthISO: string | null;
    age: number | null;
    heightCm: number | null;
    weightKg: number | null;
    nationalityName?: MultiLangValue | null;
    stats: PlayerStatsModel; // totals
    advanced: PlayerAdvancedModel;
    league: PlayerStatsModel;
    cup: PlayerStatsModel;
    recent: ReadonlyArray<PlayerRecentMatchModel>;
}

export interface PlayerTeaserModel {
    id: string;
    href: string;
    name: MultiLangValue;
    image: string | null;
    shirtNumber: number | null;
    role: string | null;
}

type ServerParams = { params: { lng?: string; slug: string } };

/* Small helper to sample N items randomly */
function sample<T>(arr: ReadonlyArray<T>, n: number): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, n);
}

function mapSimple(s: AggregatedPlayerStats["total"]): PlayerStatsModel {
    return {
        appearances: s.appearances,
        goals: s.goals,
        assists: s.assists,
        yellowCards: s.yellowCards,
        redCards: s.redCards,
    };
}

export default async function PlayerDetailsServer(
    {params: {lng, slug}}: ServerParams
): Promise<JSX.Element> {
    const {t, iso3Locale} = await getTranslations(lng);
    const queries = new PlayerQueries();
    const mq = new MediaQueries();

    let p = await queries.getPlayerBySlugKey(slug);
    if (!p && isValidUUID(slug)) p = await queries.getPlayerById(slug);
    if (!p || p.status !== "PUBLISHED" || p.visibility !== "PUBLIC") return notFound();

    const img =
        (p.profileImageUrl?.trim?.() ?? "") ||
        (p.profileImageMedia
            ? mq.generateFullUrl(p.profileImageMedia as MediaWithRelations)
            : "");

    const birthDate: Date | null = p.dateOfBirth ?? null;
    const birthISO: string | null = birthDate ? new Date(birthDate).toISOString() : null;
    const age: number | null =
        birthDate ? Math.max(0, Math.floor((Date.now() - birthDate.getTime()) / 31557600000)) : null;

    const h: ReadonlyHeaders = await headers();
    const shareUrl: string = buildAbsoluteUrl(`/players/${slug}`, {localeCode: lng, headers: h});

    // Load stats bundle (advanced + recent + simple totals)
    const bundle = await queries.getAdvancedStatsAndRecentMatches(p.id, 5, "26/27");

    const model: PlayerDetailsModel | null = bundle ? {
        id: p.id,
        href: shareUrl,
        name: parseToMultiLangValue(p.name),
        biography: parseToMultiLangValue(p.biography),
        image: img || null,
        role: p.role ?? null,
        positionPrimary: p.positionPrimary ?? null,
        positionSecondary: p.positionSecondary ?? null,
        shirtNumber: typeof p.shirtNumber === "number" ? p.shirtNumber : null,
        preferredFoot: p.preferredFoot ?? null,
        birthISO,
        age,
        heightCm: typeof p.heightCm === "number" ? p.heightCm : null,
        weightKg: typeof p.weightKg === "number" ? p.weightKg : null,
        nationalityName: parseToMultiLangValue(p.nationalityCountry?.name),

        stats: mapSimple(bundle.simple.total),
        league: mapSimple(bundle.simple.league),
        cup: mapSimple(bundle.simple.cup),
        advanced: bundle.aggregates,
        recent: bundle.recent.map((r: PlayerRecentMatch) => ({
            matchId: r.matchId,
            dateISO: r.dateISO,
            stage: r.stage,
            isHome: r.isHome,
            opponentName: r.opponentName,
            scoreText: r.scoreText,
            result: r.result,
            minutes: r.minutes,
            goals: r.goals,
            assists: r.assists,
            expectedGoals: r.expectedGoals,
            yellowCards: r.yellowCards,
            redCards: r.redCards,
        })),
    } : null;

    // Fetch many and pick 5 random, excluding current (more players)
    const result: GetAllPlayersResult<PlayerWithRelations> | null = await queries.getAllPlayers({
        pagination: {
            page: 1,
            pageSize: 100,
            filters: [{field:"status",operation:"=",value:"PUBLISHED"},{field:"visibility",operation:"=",value:"PUBLIC"}],
            sorts: [{field: "publishedAt", operation: "desc"}],
        },
    });

    const pool = (result?.data ?? []).filter((x) => x.id !== p.id);
    const picked = sample(pool, 5);

    const more: PlayerTeaserModel[] = picked.map((x) => {
        const slugOrId = x.id;
        return {
            id: x.id,
            href: pathBase(`/players/${slugOrId}`, iso3Locale),
            name: parseToMultiLangValue(x.name),
            image:
                (x.profileImageUrl?.trim?.() ?? "") ||
                (x.profileImageMedia ? mq.generateFullUrl(x.profileImageMedia as MediaWithRelations) : "") ||
                null,
            shirtNumber: typeof x.shirtNumber === "number" ? x.shirtNumber : null,
            role: x.role ?? null,
        };
    });

    const PlayerDetailsClient = (await import("./PlayerDetailsClient")).default;
    if(!model){
        return <></>
    }
    return (
        <PlayerDetailsClient
            model={model}
            more={more}
            translations={{backToPlayers: t("backToPlayers")}}
        />
    );
}

