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
    GetAllPostsResult,
    PostListInTableModel,
} from "@/custom_models/admin/post/postModels";
import PostQueries, {PostWithRelations} from "@/db/queries/PostQueries";
import {postsToListInTable} from "@/custom_services/admin/postManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/post-management/list",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_POST.key,
        Permissions.UPDATE_POST.key,
        Permissions.DELETE_POST.key,
        Permissions.READ_POST.key,
    ],
};

export const GET: (request: NextRequest) => Promise<ServerResponse> = withAll(
    async (request: NextRequest): Promise<ServerResponse> => {
        const sp: URLSearchParams = request.nextUrl.searchParams;

        // Build Partial<TableData> from query params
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
    async (_request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<PostListInTableModel>> => {
        const {t, iso3Locale} = await getTranslations();

        if (sanitizedData.pagination) {
            if (!sanitizedData.pagination.filters) {
                sanitizedData.pagination.filters = [];
            }
            const filters: FilterModel[] = sanitizedData.pagination.filters;

            await injectReadableValuesAsync({
                filters,
                resolvers: {
                    // Optionally map readable values for enum filters.
                },
            });

            sanitizedData.pagination.sortableFields = [
                {fieldKey: "createdAt", fieldName: t("createdAt")},
                {fieldKey: "publishedAt", fieldName: t("publishedAt")},
                {fieldKey: "status", fieldName: t("status")},
                {fieldKey: "type", fieldName: t("type")},
            ];

            if (sanitizedData.pagination.sorts?.length === 0) {
                sanitizedData.pagination.sorts = [{field: "createdAt", operation: "desc"}];
            }

            const posts: GetAllPostsResult<PostWithRelations> | null =
                await new PostQueries().getAllPosts({
                    pagination: sanitizedData.pagination,
                    withTotalCounts: true,
                });

            sanitizedData.pagination.totalCount = posts?.totalCount;

            const transformedData: PostListInTableModel[] = posts ? await postsToListInTable({
                list: posts.data,
                iso3Locale,
            }) : [];

            return new ServerResponse(
                successResponse<TableApiResponse<PostListInTableModel>>({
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
