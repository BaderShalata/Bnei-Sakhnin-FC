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
    GetAllSlidersResult,
    SliderListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import SliderQueries, {SliderWithRelations} from "@/db/queries/SliderQueries";
import {slidersToSliderListInTable} from "@/custom_services/admin/sliderManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/slider-management/list",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_SLIDER.key,
        Permissions.UPDATE_SLIDER.key,
        Permissions.DELETE_SLIDER.key,
        Permissions.READ_SLIDER.key,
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
            filtersDef
        ) as Partial<TableData>;

        return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
    },
    apiConfig
);

const requestHandlerFun = withErrorHandling(
    async (request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<SliderListInTableModel>> => {
        const {t, iso3Locale} = await getTranslations();

        if (sanitizedData.pagination) {
            if (!sanitizedData.pagination.filters) {
                sanitizedData.pagination.filters = [];
            }
            const filters: FilterModel[] = sanitizedData.pagination.filters;

            await injectReadableValuesAsync({
                filters,
                resolvers: {
                    // Example:
                    // status: (f) => (String(f.value).toLowerCase() === "active" ? t("active") : t("inactive")),
                },
            });

            sanitizedData.pagination.sortableFields = [
                {fieldKey: "createdAt", fieldName: t("createdAt")},
                {fieldKey: "key", fieldName: t("key")},
            ];

            if (sanitizedData.pagination.sorts?.length === 0) {
                sanitizedData.pagination.sorts = [
                    {field: "createdAt", operation: "desc"},
                ];
            }

            const sliders: GetAllSlidersResult<SliderWithRelations> | null = await new SliderQueries().getAllSliders({
                pagination: sanitizedData.pagination,
                withTotalCounts: true,
            });

            sanitizedData.pagination.totalCount = sliders?.totalCount;

            const transformedData: SliderListInTableModel[] = sliders ? await slidersToSliderListInTable({
                list: sliders.data,
                iso3Locale,
            }) : [];

            return new ServerResponse(
                successResponse<TableApiResponse<SliderListInTableModel>>({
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
