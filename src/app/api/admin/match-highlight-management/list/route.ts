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
    GetAllMatchHighlightsResult,
    MatchHighlightListInTableModel,
} from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import MatchHighlightQueries, {MatchHighlightWithRelations} from "@/db/queries/MatchHighlightQueries";
import {highlightsToListInTable} from "@/custom_services/admin/matchHighlightManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/match-highlight-management/list",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_MATCH_HIGHLIGHT.key,
        Permissions.UPDATE_MATCH_HIGHLIGHT.key,
        Permissions.DELETE_MATCH_HIGHLIGHT.key,
        Permissions.READ_MATCH_HIGHLIGHT.key,
    ],
};

export const GET: (request: NextRequest) => Promise<ServerResponse> = withAll(
    async (request: NextRequest): Promise<ServerResponse> => {
        const sp: URLSearchParams = request.nextUrl.searchParams;

        const data = parseSearchParamsToObject<Partial<TableData>>(sp);
        const filtersDef: Filters<TableData> = {};
        const sanitizedData = sanitize(data as Partial<TableData>, filtersDef) as Partial<TableData>;

        return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
    },
    apiConfig,
);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<MatchHighlightListInTableModel>> => {
        const {t, iso3Locale} = await getTranslations();

        if (sanitizedData.pagination) {
            if (!sanitizedData.pagination.filters) sanitizedData.pagination.filters = [];
            const filters: FilterModel[] = sanitizedData.pagination.filters;

            await injectReadableValuesAsync({
                filters,
                resolvers: {
                    // map readable values if needed
                },
            });

            sanitizedData.pagination.sortableFields = [
                {fieldKey: "createdAt", fieldName: t("createdAt")},
                {fieldKey: "eventDate", fieldName: t("eventDate")},
                {fieldKey: "publishedAt", fieldName: t("publishedAt")},
                {fieldKey: "viewsCount", fieldName: t("viewsCount")},
                {fieldKey: "pinnedOrder", fieldName: t("pinnedOrder")},
            ];

            if (sanitizedData.pagination.sorts?.length === 0) {
                sanitizedData.pagination.sorts = [{field: "createdAt", operation: "desc"}];
            }

            const q = new MatchHighlightQueries();
            const result: GetAllMatchHighlightsResult<MatchHighlightWithRelations> | null = await q.getAllMatchHighlights({
                pagination: sanitizedData.pagination,
                withTotalCounts: true,
            });

            sanitizedData.pagination.totalCount = result?.totalCount;

            const rows: MatchHighlightListInTableModel[] = result ? await highlightsToListInTable({
                list: result.data,
                iso3Locale,
            }) : [];

            return new ServerResponse(
                successResponse<TableApiResponse<MatchHighlightListInTableModel>>({
                    data: {
                        pagination: sanitizedData.pagination,
                        tableRows: rows,
                    },
                }),
                200,
            );
        }

        return new ServerResponse(errorResponse({}), 400);
    },
);
