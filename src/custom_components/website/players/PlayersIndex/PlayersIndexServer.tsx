import type {JSX} from "react";
import PlayerQueries, {type GetAllPlayersResult, PlayerWithRelations} from "@/db/queries/PlayerQueries";
import type {SortModel, FilterModel} from "@nextjs-shared/shared";
import {defaultLng} from "@/config/localizationConfig";
import {pathBase} from "@/custom_utils/urlUtils";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import MediaQueries, {type MediaWithRelations} from "@/db/queries/MediaQueries";
import PlayersIndexClient from "./PlayersIndexClient";
import type {ContentStatus, Visibility} from "@/generated/prisma/client";

export interface PlayerCardModel {
    id: string;
    href: string;
    name: MultiLangValue;
    role: string | null;
    positionPrimary: string | null;
    shirtNumber: number | null;
    image: string | null;
}

export interface PlayersPaginationModel {
    currentPage: number;
    totalPages: number;
    basePath: string; // locale-aware /players
}

const PAGE_SIZE = 24 as const;

const SORTS: ReadonlyArray<SortModel> = [
    {field: "pinnedOrder", operation: "asc"},
    {field: "publishedAt", operation: "desc"},
    {field: "createdAt", operation: "desc"},
];

export default async function PlayersIndexServer(
    {
        params: {lng = defaultLng} = {} as { lng?: string },
        paging: {page = 1} = {},
    }: {
        params?: { lng?: string };
        paging?: { page?: number };
    }
): Promise<JSX.Element> {
    const queries = new PlayerQueries();

    const filters: FilterModel[] = [
        {field: "status", operation: "=", value: "PUBLISHED" as ContentStatus},
        {field: "visibility", operation: "=", value: "PUBLIC" as Visibility},
    ];

    const result: GetAllPlayersResult<PlayerWithRelations> | null = await queries.getAllPlayers({
        withTotalCounts: true,
        pagination: {
            page: 1,
            pageSize: PAGE_SIZE,
            filters,
            sorts: [...SORTS],
        },
    });

    const totalPublished = result?.totalCount ?? 0;
    const extraPages = await Promise.all(Array.from({length: Math.max(0, Math.ceil(totalPublished / PAGE_SIZE) - 1)}, (_, i) => queries.getAllPlayers({pagination: {page: i + 2, pageSize: PAGE_SIZE, filters, sorts: [...SORTS]}})));
    const roster = [ ...(result?.data ?? []), ...extraPages.flatMap(r => r?.data ?? []) ];
    const mq = new MediaQueries();

    const items: PlayerCardModel[] = roster.map((p) => {
        const img =
            (p.profileImageMedia
                ? mq.generateFullUrl(p.profileImageMedia as MediaWithRelations)
                : "") || (p.profileImageUrl?.trim?.() ?? "");
        return {
            id: p.id,
            href: pathBase(`/players/${p.id}`, lng),
            name: parseToMultiLangValue(p.name),
            role: p.role ?? null,
            positionPrimary: p.positionPrimary ?? null,
            shirtNumber: typeof p.shirtNumber === "number" ? p.shirtNumber : null,
            image: img || null,
        };
    });

    return <PlayersIndexClient items={items}/>;
}

