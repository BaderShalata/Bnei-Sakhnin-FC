import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";

import {SaveTeamRequestModel, TeamListInTableModel} from "@/custom_models/admin/team/teamModels";
import TeamQueries, {TeamWithRelations} from "@/db/queries/TeamQueries";
import {fullValidationSchema} from "@/custom_validations/admin/teamManagement/saveTeamValidation.server";
import {teamToListInTableRow} from "@/custom_services/admin/teamManagement/formatTableData";
import {signalAppBackend} from "@/custom_services/appSignal";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/team-management/save",
    requiresAuth: true,
    requiredPermission: [Permissions.CREATE_TEAM.key, Permissions.UPDATE_TEAM.key],
};

const strOrNull = (v?: string | null): string | null => typeof v === "string" && v.trim() !== "" ? v : null;

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data: unknown = await request.json();
    if (typeof data !== "object" || !data) data = {};

    const filters: Filters<SaveTeamRequestModel> = {
        teamId: ["toGoodUUID"],

        name: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        fullName: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        sponsorName: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        coachName: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        primaryColor: ["toGoodString"],
        secondaryColor: ["toGoodString"],
        goalieColor: ["toGoodString"],
        playerColor: ["toGoodString"],

        logoMediaId: ["toGoodUUID"],
        logoUrl: ["toGoodString"],
        coverImgUrl: ["toGoodString"],

        homeStadiumId: ["toGoodUUID"],
        currentLeagueId: ["toGoodUUID"],

        externalNumericId: [],
        mongoObjectId: ["toGoodString"],
        optaId: ["toGoodString"],
    };

    const sanitizedData = sanitize<Partial<SaveTeamRequestModel>>(data as Partial<SaveTeamRequestModel>, filters);
    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (_request: NextRequest, s: Partial<SaveTeamRequestModel>): Promise<ServerResponse<TeamListInTableModel>> => {
    const {iso3Locale, t} = await getTranslations();

    const saved: TeamWithRelations | null = await new TeamQueries().saveTeam({
        teamId: s.teamId,

        name: s.name ?? {},
        fullName: s.fullName ?? {},
        sponsorName: s.sponsorName ?? {},
        coachName: s.coachName ?? {},

        primaryColor: s.primaryColor ?? null,
        secondaryColor: s.secondaryColor ?? null,
        goalieColor: s.goalieColor ?? null,
        playerColor: s.playerColor ?? null,

        logoMediaId: strOrNull(s.logoMediaId),
        logoUrl: strOrNull(s.logoUrl),
        coverImgUrl: strOrNull(s.coverImgUrl),

        homeStadiumId: strOrNull(s.homeStadiumId),
        currentLeagueId: strOrNull(s.currentLeagueId),

        externalNumericId: s.externalNumericId ?? null,
        mongoObjectId: strOrNull(s.mongoObjectId),
        optaId: strOrNull(s.optaId),
    });
    if (saved) await signalAppBackend("admin-team");

    const row: TeamListInTableModel | null = saved ? await teamToListInTableRow({entity: saved, iso3Locale}) : null;

    if (!row) {
        return new ServerResponse(
            errorResponse({title: t("unexpectedError"), message: t("failedToPrepareResponse")}),
            500
        );
    }
    return new ServerResponse(successResponse<TeamListInTableModel>({data: row}), 200);
});
