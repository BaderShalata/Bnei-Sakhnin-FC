import {NextRequest} from "next/server";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {getTranslations} from "@/app/i18n/server_translation";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {ServerResponse} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import type {FilterModel} from "@nextjs-shared/shared";
import type {TableApiResponse, TableData} from "@nextjs-shared/shared";
import {RouteConfigModel} from "@/models/core/routeConfigModes";
import {injectReadableValuesAsync} from "@nextjs-shared/shared";

import {GetAllTeamsResult, TeamListInTableModel} from "@/custom_models/admin/team/teamModels";
import TeamQueries, {TeamWithRelations} from "@/db/queries/TeamQueries";
import {teamsToListInTable} from "@/custom_services/admin/teamManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/team-management/list",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_TEAM.key,
        Permissions.UPDATE_TEAM.key,
        Permissions.DELETE_TEAM.key,
        Permissions.READ_TEAM.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp = request.nextUrl.searchParams;
    const data: Partial<TableData> = parseSearchParamsToObject<Partial<TableData>>(sp);
    const filtersDef: Filters<TableData> = {};
    const sanitizedData = sanitize(data as Partial<TableData>, filtersDef) as Partial<TableData>;
    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (_request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<TeamListInTableModel>> => {
    const {t, iso3Locale} = await getTranslations();

    if (sanitizedData.pagination) {
        if (!sanitizedData.pagination.filters) sanitizedData.pagination.filters = [];
        const filters: FilterModel[] = sanitizedData.pagination.filters;

        await injectReadableValuesAsync({filters, resolvers: {}});

        sanitizedData.pagination.sortableFields = [
            {fieldKey: "createdAt", fieldName: t("createdAt")},
            {fieldKey: "updatedAt", fieldName: t("updatedAt")},
            {fieldKey: "name", fieldName: t("name")},
            {fieldKey: "currentLeagueId", fieldName: t("currentLeague")},
            {fieldKey: "homeStadiumId", fieldName: t("homeStadium")},
        ];

        if (sanitizedData.pagination.sorts?.length === 0) {
            sanitizedData.pagination.sorts = [{field: "createdAt", operation: "desc"}];
        }

        const teams: GetAllTeamsResult<TeamWithRelations> | null =
            await new TeamQueries().getAllTeams({pagination: sanitizedData.pagination, withTotalCounts: true});

        sanitizedData.pagination.totalCount = teams?.totalCount;

        const transformedData: TeamListInTableModel[] = teams ? await teamsToListInTable({list: teams.data, iso3Locale}) : [];

        return new ServerResponse(
            successResponse<TableApiResponse<TeamListInTableModel>>({
                data: {pagination: sanitizedData.pagination, tableRows: transformedData},
            }),
            200,
        );
    }

    return new ServerResponse(errorResponse({}), 400);
});
