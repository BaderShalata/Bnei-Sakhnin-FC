import type {JSX} from "react";
import MatchesIndexServer from "@/custom_components/website/matches/MatchesIndex/MatchesIndexServer";
import type {MatchSortKey, MatchStatusFilter} from "@/db/queries/MatchQueries";
import type {MatchStageType} from "@/generated/prisma/client";
import {BAMBOO_TOURNAMENT_ID, FAV_TEAM_ID} from "@/config/apiConfigs";
import TeamQueries, {TeamWithRelations} from "@/db/queries/TeamQueries";

type Params = Promise<{ lng?: string }>;
type SearchParams = Promise<{
    season?: string;
    teamId?: string;
    status?: MatchStatusFilter;
    month?: string;
    sort?: MatchSortKey;
    page?: string;
    leagueExternalId?: string;
    stage?: MatchStageType;
}>;

export default async function Page({params, searchParams}: {
    params: Params;
    searchParams: SearchParams
}): Promise<JSX.Element> {
    const {lng} = await params;
    const sp = await searchParams;

    const pageNum: number = Number(sp.page);
    const page: number = Number.isSafeInteger(pageNum) && pageNum > 0 ? pageNum : 1;

    const leagueExternalId = typeof sp.leagueExternalId === "string" ? Number(sp.leagueExternalId) : Number(BAMBOO_TOURNAMENT_ID);
    const team: TeamWithRelations | null = await new TeamQueries().getByExternalNumericId(FAV_TEAM_ID);

    return (
        <MatchesIndexServer
            params={{
                lng,
                leagueExternalId,
                season: sp.season,
                stage: sp.stage,
                status: ["ALL","UPCOMING","LIVE","FINISHED"].includes(sp.status||"") ? sp.status : "UPCOMING",
                teamId: sp.teamId ?? team?.id,
                month: sp.month,
                sort: ["date_asc","date_desc","round_asc","round_desc"].includes(sp.sort||"") ? sp.sort : undefined,
                page,
            }}
        />
    );
}
