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
import {
    GetAllStadiumsResult,
    StadiumListInTableModel,
} from "@/custom_models/admin/stadium/stadiumModels";
import StadiumQueries, {StadiumWithRelations} from "@/db/queries/StadiumQueries";
import {stadiumsToListInTable} from "@/custom_services/admin/stadiumsManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/stadiums-management/list",
    requiresAuth: true,
    requiredPermission: [Permissions.UPDATE_STADIUM.key, Permissions.READ_STADIUM.key],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const data: Partial<TableData> = parseSearchParamsToObject<Partial<TableData>>(sp);
    const filtersDef: Filters<TableData> = {};
    const sanitizedData: Partial<TableData> = sanitize(data as Partial<TableData>, filtersDef) as Partial<TableData>;
    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<StadiumListInTableModel>> => {
        const {t, iso3Locale} = await getTranslations();

        if (sanitizedData.pagination) {
            if (!sanitizedData.pagination.filters) sanitizedData.pagination.filters = [];
            const filters: FilterModel[] = sanitizedData.pagination.filters;

            await injectReadableValuesAsync({filters, resolvers: {}});

            sanitizedData.pagination.sortableFields = [
                {fieldKey: "externalNumericId", fieldName: t("externalNumericId")},
                {fieldKey: "createdAt", fieldName: t("createdAt")},
                {fieldKey: "updatedAt", fieldName: t("updatedAt")},
            ];

            if (sanitizedData.pagination.sorts?.length === 0) {
                sanitizedData.pagination.sorts = [{field: "externalNumericId", operation: "asc"}];
            }

            const stadiums: GetAllStadiumsResult<StadiumWithRelations> | null =
                await new StadiumQueries().getAllStadiums({
                    pagination: sanitizedData.pagination,
                    withTotalCounts: true,
                });

            sanitizedData.pagination.totalCount = stadiums?.totalCount;

            const transformedData: StadiumListInTableModel[] = stadiums ? await stadiumsToListInTable({
                list: stadiums.data,
                iso3Locale,
            }) : [];

            return new ServerResponse(
                successResponse<TableApiResponse<StadiumListInTableModel>>({
                    data: {
                        pagination: sanitizedData.pagination,
                        tableRows: transformedData,
                    },
                }),
                200
            );
        }

        return new ServerResponse(errorResponse({}), 400);
    }
);
