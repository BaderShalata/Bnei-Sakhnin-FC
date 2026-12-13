import {competitionLogos} from "@/config/competitionLogos";
import {BAMBOO_TOURNAMENT_ID} from "@/config/apiConfigs";
import type {JSX} from "react";
import {defaultLng} from "@/config/localizationConfig";
import {pathBase} from "@/custom_utils/urlUtils";
import {getTranslations} from "@/app/i18n/server_translation";
import type {MultiLangValue} from "@nextjs-shared/shared";

import {parseToMultiLangValue} from "@nextjs-shared/shared";
import MatchQueries, {
    type MatchListItem,
    type MatchStatusFilter,
    type MatchSortKey,
    type TeamOption,
} from "@/db/queries/MatchQueries";
import type {MatchStageType} from "@/generated/prisma/client";
import MatchesIndexClient, {
    type MatchesClientModel,
    type MatchesFilterState,
    type MatchesFilterOptions,
} from "./MatchesIndexClient";
import {computeMonthKey} from "../shared/dates";

/* ---------- local helpers ---------- */

export interface MatchCardModel {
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
    monthKey: string; // YYYY-MM or "TBD"
}

export interface MatchesPaginationModel {
    currentPage: number;
    totalPages: number;
    totalCount: number;
    basePath: string;
}

const PAGE_SIZE = 20 as const;

const toCard = (lng: string, x: MatchListItem): MatchCardModel => ({
    id: x.id,
    href: pathBase(`/matches/${x.externalNumericId}`, lng),
    leagueName: x.league.name,
    leagueLogo: competitionLogos[x.league.externalNumericId]?.card ?? null,
    stadiumName: x.stadiumName,
    seasonCode: x.seasonCode,
    roundNumber: x.roundNumber,
    dateISO: x.dateUtc,
    localDate: x.localDate,
    localHour: x.localHour,
    status: x.status,
    home: {name: x.home.name, logo: x.home.logoUrl, score: x.home.score},
    away: {name: x.away.name, logo: x.away.logoUrl, score: x.away.score},
    monthKey: computeMonthKey(x.dateUtc, x.localDate),
});

type ServerParams = {
    lng?: string;
    leagueExternalId?: number;
    season?: string;
    stage?: MatchStageType;
    status?: MatchStatusFilter;
    teamId?: string;
    month?: string;
    sort?: MatchSortKey;
    page?: number;
};

export default async function MatchesIndexServer(
    {
        params: {
            lng = defaultLng,
            leagueExternalId,
            season,
            stage,
            status = "UPCOMING",
            teamId,
            month,
            sort,
            page = 1,
        } = {},
    }: {
        params?: ServerParams;
    }): Promise<JSX.Element> {
    const loadedPage = Math.min(100, Math.max(1, Math.floor(page) || 1));
    const selectedSort = sort ?? (status === "UPCOMING" ? "date_asc" : "date_desc");
    const includeManualCompetitions = leagueExternalId === Number(BAMBOO_TOURNAMENT_ID);
    const queries = new MatchQueries();
    const {t} = await getTranslations(lng);

    const seasons = leagueExternalId ? await queries.listSeasonsForLeague(leagueExternalId) : [];
    const selectedSeason = season ?? seasons[0] ?? undefined;

    const teams: ReadonlyArray<TeamOption> =
        leagueExternalId && selectedSeason
            ? await queries.listTeamsForLeagueSeason(leagueExternalId, selectedSeason)
            : [];

    // Months list is independent of status so it doesn't disappear when switching
    const months: string[] =
        leagueExternalId
            ? await queries.listMonthsForFilters({
                leagueExternalId,
                includeManualCompetitions,
                seasonCode: selectedSeason,
                stage,
                teamUuid: teamId,
                search: undefined,
            })
            : [];

    const {data, totalCount} = await queries.getMatches(
        {
            leagueExternalId,
            includeManualCompetitions,
            seasonCode: selectedSeason,
            stage,
            status,
            teamUuid: teamId,
            month,
            search: undefined,
        },
        selectedSort,
        {page: 1, pageSize: PAGE_SIZE * loadedPage}
    );

    const items: MatchCardModel[] = data.map((d) => toCard(lng, d));

    const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
    const pagination: MatchesPaginationModel = {
        currentPage: loadedPage,
        totalCount,
        totalPages,
        basePath: pathBase("/matches", lng),
    };

    const current: MatchesFilterState = {
        season: selectedSeason,
        status,
        teamId: teamId ?? undefined,
        month: month ?? undefined,
        sort: selectedSort,
        page,
    };

    const options: MatchesFilterOptions = {
        seasons,
        teams: teams.map((t) => ({
            id: t.id,
            label: parseToMultiLangValue(t.name),
            logo: t.logoUrl ?? null,
        })),
        sorts: [
            {key: "date_desc", label: t("sortNewest")},
            {key: "date_asc", label: t("sortOldest")},
            {key: "round_desc", label: t("sortRoundDesc")},
            {key: "round_asc", label: t("sortRoundAsc")},
        ],
        months,
    };

    const model: MatchesClientModel = {
        items,
        options,
        current,
        pagination,
        i18n: {
            title: t("matches"),
            filters: {
                season: t("season"),
                team: t("team"),
                status: t("status"),
                sort: t("sort"),
                allTeams: t("allTeams"),
                allStatuses: t("allStatuses"),
                month: t("month"),
            },
            statuses: {
                ALL: t("all"),
                UPCOMING: t("upcoming"),
                LIVE: t("live"),
                FINISHED: t("finished"),
            },
            empty: t("noMatches"),
        },
    };

    return <MatchesIndexClient model={model}/>;
}

