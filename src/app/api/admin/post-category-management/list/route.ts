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
    GetAllPostCategoriesResult,
    PostCategoryListInTableModel,
} from "@/custom_models/admin/postCategory/postCategoryModels";
import PostCategoryQueries, {PostCategoryWithRelations} from "@/db/queries/PostCategoryQueries";
import {postCategoriesToListInTable} from "@/custom_services/admin/postCategoryManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/post-category-management/list",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_POST_CATEGORY.key,
        Permissions.UPDATE_POST_CATEGORY.key,
        Permissions.DELETE_POST_CATEGORY.key,
        Permissions.READ_POST_CATEGORY.key,
    ],
};

export const GET: (request: NextRequest) => Promise<ServerResponse> = withAll(
    async (request: NextRequest): Promise<ServerResponse> => {
        const sp: URLSearchParams = request.nextUrl.searchParams;

        // Build a Partial<TableData> from query params (supports dot/brackets)
        const data: Partial<TableData> = parseSearchParamsToObject<Partial<TableData>>(sp);

        const filtersDef: Filters<TableData> = {};
        const sanitizedData: Partial<TableData> = sanitize(
            data as Partial<TableData>,
            filtersDef,
        ) as Partial<TableData>;

        return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
    },
    apiConfig,
);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<PostCategoryListInTableModel>> => {
        const {t, iso3Locale} = await getTranslations();

        if (sanitizedData.pagination) {
            if (!sanitizedData.pagination.filters) {
                sanitizedData.pagination.filters = [];
            }
            const filters: FilterModel[] = sanitizedData.pagination.filters;

            await injectReadableValuesAsync({
                filters,
                resolvers: {
                    // Add readable value injectors here if needed.
                },
            });

            sanitizedData.pagination.sortableFields = [
                {fieldKey: "createdAt", fieldName: t("createdAt")},
                {fieldKey: "key", fieldName: t("key")},
            ];

            if (sanitizedData.pagination.sorts?.length === 0) {
                sanitizedData.pagination.sorts = [{field: "createdAt", operation: "desc"}];
            }

            const categories: GetAllPostCategoriesResult<PostCategoryWithRelations> | null =
                await new PostCategoryQueries().getAllPostCategories({
                    pagination: sanitizedData.pagination,
                    withTotalCounts: true,
                });

            sanitizedData.pagination.totalCount = categories?.totalCount;

            const transformedData: PostCategoryListInTableModel[] = categories ? await postCategoriesToListInTable({
                list: categories.data,
                iso3Locale,
            }) : [];

            return new ServerResponse(
                successResponse<TableApiResponse<PostCategoryListInTableModel>>({
                    data: {
                        pagination: sanitizedData.pagination,
                        tableRows: transformedData,
                    },
                }),
                200,
            );
        }

        return new ServerResponse(errorResponse({}), 400);
    },
);
