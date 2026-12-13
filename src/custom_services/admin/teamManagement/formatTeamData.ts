import type {ResOfManageTeamFormData, ManageTeamResponseModel, ManageTeamLookupsResponseModel, } from "@/custom_models/admin/team/teamModels";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import TeamQueries, {TeamWithRelations} from "@/db/queries/TeamQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {Prisma} from "@/generated/prisma/client";
import LeagueQueries from "@/db/queries/LeagueQueries";
import StadiumQueries, {type GetAllStadiumsResult, StadiumWithRelations} from "@/db/queries/StadiumQueries";

function emptyManageTeamResponse(teamId: string | null): ManageTeamResponseModel {
    return {
        teamId: teamId ?? "",

        name: generateEmptyMultiLangValueFromLanguages(languages),
        fullName: generateEmptyMultiLangValueFromLanguages(languages),
        sponsorName: generateEmptyMultiLangValueFromLanguages(languages),
        coachName: generateEmptyMultiLangValueFromLanguages(languages),

        primaryColor: null,
        secondaryColor: null,
        goalieColor: null,
        playerColor: null,

        logo: undefined,
        logoMediaId: null,
        logoUrl: "",
        coverImgUrl: "",

        homeStadiumId: null,
        currentLeagueId: null,

        externalNumericId: null,
        mongoObjectId: "",
        optaId: "",
    };
}

function mapTeamToManageModel(entity: TeamWithRelations): ManageTeamResponseModel {
    const name: MultiLangValue = parseToMultiLangValue(entity.name);
    const fullName: MultiLangValue = parseToMultiLangValue(entity.fullName);
    const sponsorName: MultiLangValue = parseToMultiLangValue(entity.sponsorName);
    const coachName: MultiLangValue = parseToMultiLangValue(entity.coachName);

    return {
        teamId: entity.id,

        name, fullName, sponsorName, coachName,

        primaryColor: entity.primaryColor ?? null,
        secondaryColor: entity.secondaryColor ?? null,
        goalieColor: entity.goalieColor ?? null,
        playerColor: entity.playerColor ?? null,

        logo: undefined,
        logoMediaId: entity.logoMediaId ?? null,
        logoUrl: entity.logoUrl ?? "",
        coverImgUrl: entity.coverImgUrl ?? "",

        homeStadiumId: entity.homeStadiumId ?? null,
        currentLeagueId: entity.currentLeagueId ?? null,

        externalNumericId: entity.externalNumericId ?? null,
        mongoObjectId: entity.mongoObjectId ?? null,
        optaId: entity.optaId ?? null,
    };
}

export const formatTeamData = async ({teamId}: { teamId: string | null; }): Promise<ResOfManageTeamFormData> => {
    // Lookups: leagues
    const lq = new LeagueQueries();
    const result = await lq.getAllLeagues({
        pagination: {page: 1, pageSize: 1000, sorts: [{field: "createdAt", operation: "desc"}]},
    });
    const leaguesList: ManageTeamLookupsResponseModel["leaguesList"] = {
        data: result?.data.map((x: { id: string; name?: Prisma.JsonValue }) => ({
            id: x.id, name: parseToMultiLangValue(x.name)
        }) as SelectOptionModel) ?? [],
        pagination: {
            getMorePath: null,
            page: 1,
            pageSize: 10,
            totalCount: result?.totalCount,
            sorts: [],
            sortableFields: [],
            filters: []
        },
    };

    // Lookups: stadiums
    const sq = new StadiumQueries();
    const result2: GetAllStadiumsResult<StadiumWithRelations> | null = await sq.getAllStadiums({
        pagination: {page: 1, pageSize: 1000, sorts: [{field: "createdAt", operation: "desc"}]},
    });
    const stadiumsList: ManageTeamLookupsResponseModel["stadiumsList"] = {
        data: result2?.data.map((x: { id: string; name?: Prisma.JsonValue }) => ({
            id: x.id, name: parseToMultiLangValue(x.name)
        }) as SelectOptionModel) ?? [],
        pagination: {
            getMorePath: null,
            page: 1,
            pageSize: 10,
            totalCount: result2?.totalCount,
            sorts: [],
            sortableFields: [],
            filters: []
        },
    };

    // Model
    let model: ManageTeamResponseModel;
    if (!teamId) {
        model = emptyManageTeamResponse(null);
    } else {
        const q = new TeamQueries();
        const entity = await q.getTeamById(teamId);
        model = entity ? mapTeamToManageModel(entity) : emptyManageTeamResponse(teamId);

        if (model.logoMediaId) {
            const mq = new MediaQueries();
            const media = await mq.findMediaById(model.logoMediaId);
            if (media) model.logo = mq.generateMediaFileViewModel(media) as MediaFileViewModel;
        }
    }

    const lookups: ManageTeamLookupsResponseModel = {leaguesList, stadiumsList};
    return {lookups, formData: model};
};

