"use client";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type {MatchSortKey, MatchStatusFilter} from "@/db/queries/MatchQueries";
export type TeamFilterOption = {
    id: string;
    label: MultiLangValue | null;
    logo: string | null;
};

export type SortOption = { key: MatchSortKey; label: string };

export type MatchesFilterOptions = {
    seasons: ReadonlyArray<string>;
    teams: ReadonlyArray<TeamFilterOption>;
    sorts: ReadonlyArray<SortOption>;
    months?: ReadonlyArray<string>;
};

export type MatchesFilterState = {
    season?: string;
    teamId?: string;
    status?: MatchStatusFilter;
    month?: string; // "YYYY-MM" or empty
    sort?: MatchSortKey;
    page?: number;
};

export type MatchCardModel = {
    id: string;
    href: string;
    leagueName: MultiLangValue | null;
    leagueLogo?: string | null;
    stadiumName?: MultiLangValue | null;
    seasonCode: string;
    roundNumber: number | null;
    dateISO: string | null;
    localDate: string | null;
    localHour: string | null;
    status: string;
    home: { name: MultiLangValue | null; logo: string | null; score: number | null };
    away: { name: MultiLangValue | null; logo: string | null; score: number | null };
    monthKey: string; // "YYYY-MM" or "TBD"
};

export type MatchesPaginationModel = {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    basePath: string;
};

export type MatchesClientModel = {
    items: ReadonlyArray<MatchCardModel>;
    current: MatchesFilterState;
    options: MatchesFilterOptions;
    pagination: MatchesPaginationModel;
    i18n: {
        title: string;
        filters: {
            season: string;
            team: string;
            status: string;
            sort: string;
            allTeams: string;
            allStatuses: string;
            month: string;
        };
        statuses: Record<MatchStatusFilter | "ALL", string>;
        empty: string;
    };
};

type Group = { key: string; label: string; items: ReadonlyArray<MatchCardModel> };

/* ---------------- Component ---------------- */


export {default} from "@/custom_components/website/redesign/FixturesPage";
