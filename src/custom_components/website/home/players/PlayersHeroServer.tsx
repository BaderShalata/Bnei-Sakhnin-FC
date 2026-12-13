import type {JSX } from "react";
import PlayersHeroClient from "@/custom_components/website/home/players/PlayersHeroClient";
import PlayerQueries, {type GetAllPlayersResult, type PlayerWithRelations} from "@/db/queries/PlayerQueries";
import MediaQueries, { type MediaWithRelations } from "@/db/queries/MediaQueries";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import type {FilterModel, SortModel} from "@nextjs-shared/shared";
import { $Enums } from "@/generated/prisma/client";
import {
    PLAYER_POSITION_LABELS, PLAYER_ROLE_LABELS, type ContentStatusModel, type VisibilityModel, FALLBACK_PLAYER_IMAGE, } from "@/config/dbEnumMaperConfig";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import {getStringFromPrismaJson} from "@nextjs-shared/shared";

/* -------------------------------- image resolver -------------------------------- */
const MQ = new MediaQueries();
function resolvePlayerImageUrl(p: PlayerWithRelations): string | null {
    const m = p.profileImageMedia as MediaWithRelations | null | undefined;
    if (m) {
        const vm = MQ.generateMediaFileViewModel(m);
        const url = (vm?.url ?? "").trim();
        if (url) return url;
    }
    const fallback = (p.profileImageUrl ?? "").trim();
    return fallback || null;
}

/* ------------------------------ featured selection ------------------------------ */
/* Use role fallback when positionPrimary is missing */
const DEF_SET = new Set<$Enums.PlayerPosition>(["RB", "RWB", "CB", "LB", "LWB"]);
const FWD_SET = new Set<$Enums.PlayerPosition>(["RW", "LW", "SS", "ST", "CF"]);

function pickFeatured(players: PlayerWithRelations[]): PlayerWithRelations[] {
    const isDef = (p: PlayerWithRelations) =>
        (p.positionPrimary && DEF_SET.has(p.positionPrimary)) || p.role === "DF";

    const isFwd = (p: PlayerWithRelations) =>
        (p.positionPrimary && FWD_SET.has(p.positionPrimary)) || p.role === "FW";

    const gk = players.find((p) => p.positionPrimary === "GK" || p.role === "GK");

    const defenders = players.filter(isDef).slice(0, 2);
    const forwards = players.filter(isFwd).slice(0, 2);

    const used = new Set<string>([
        ...(gk ? [gk.id] : []),
        ...defenders.map((d) => d.id),
        ...forwards.map((f) => f.id),
    ]);

    const rest = players.filter((p) => !used.has(p.id));
    return [...defenders, gk, ...forwards, ...rest].filter(Boolean).slice(0, 5) as PlayerWithRelations[];
}

/* ------------------------------ position resolution ----------------------------- */
/**
 * Priority:
 *   1) JSON label (positionPrimaryLabel/positionLabel/positionI18n) via getStringFromPrismaJson.
 *   2) Enum position label (PLAYER_POSITION_LABELS).
 *   3) Role label (PLAYER_ROLE_LABELS)  ← fixes empty positions with your current DB.
 *   4) Empty ML.
 */
function resolvePositionML(p: PlayerWithRelations): MultiLangValue {
    // If you later add a JSON/i18n label on the model, we’ll pick it up here.
    const pExtended = p as PlayerWithRelations & {
        positionPrimaryLabel?: unknown;
        positionLabel?: unknown;
        positionI18n?: unknown;
    };

    const jsonLabel =
        pExtended.positionPrimaryLabel ?? pExtended.positionLabel ?? pExtended.positionI18n ?? null;

    const fromJson = getStringFromPrismaJson(jsonLabel, undefined);
    if (fromJson && fromJson.trim()) {
        const s = fromJson.trim();
        return { ara: s, eng: s, heb: s };
    }

    if (p.positionPrimary && PLAYER_POSITION_LABELS[p.positionPrimary]) {
        return PLAYER_POSITION_LABELS[p.positionPrimary];
    }

    if (p.role && PLAYER_ROLE_LABELS[p.role]) {
        return PLAYER_ROLE_LABELS[p.role];
    }

    return generateEmptyMultiLangValueFromLanguages(languages);
}

/* ------------------------------------- sorts ------------------------------------ */
const SORTS = [
    { field: "pinnedOrder", operation: "asc" },
    { field: "createdAt", operation: "desc" },
] satisfies ReadonlyArray<SortModel>;

/* ------------------------------------ server ------------------------------------ */
export default async function PlayersHeroServer(): Promise<JSX.Element> {
    const queries = new PlayerQueries();

    const filters: FilterModel[] = [
        { field: "status", operation: "=", value: "PUBLISHED" as ContentStatusModel },
        { field: "visibility", operation: "=", value: "PUBLIC" as VisibilityModel },
    ];

    const result: GetAllPlayersResult<PlayerWithRelations> | null = await queries.getAllPlayers({
        withTotalCounts: false,
        pagination: {
            page: 1,
            pageSize: 40,
            filters,
            sorts: [...SORTS],
        },
    });

    const all = (result?.data ?? []) as PlayerWithRelations[];
    const featured = pickFeatured(all);

    const lineup = featured.map((p) => {
        const img = resolvePlayerImageUrl(p) ?? FALLBACK_PLAYER_IMAGE;

        return {
            id: p.id,
            name: parseToMultiLangValue(p.name),
            number: p.shirtNumber != null ? String(p.shirtNumber) : "",
            position: resolvePositionML(p),
            img,
        };
    });

    return <PlayersHeroClient lineup={lineup} />;
}

