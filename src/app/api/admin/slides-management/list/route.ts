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
    GetAllSlidesResult,
    SlideListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import SliderSlideQueries, {SliderSlideWithRelations} from "@/db/queries/SliderSlideQueries";
import {slidesToSlideListInTable} from "@/custom_services/admin/slidesManagement/formatTableData";
import {parseSearchParamsToObject} from "@nextjs-shared/shared";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/slides-management/list",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_SLIDER_SLIDE.key,
        Permissions.UPDATE_SLIDER_SLIDE.key,
        Permissions.DELETE_SLIDER_SLIDE.key,
        Permissions.READ_SLIDER_SLIDE.key,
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

        return handlePostRequest(
            request,
            sanitizedData,
            fullValidationSchema,
            requestHandlerFun
        );
    },
    apiConfig
);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<TableData>): Promise<ServerResponse<SlideListInTableModel>> => {
        const {t, iso3Locale} = await getTranslations();

        if (sanitizedData.pagination) {
            if (!sanitizedData.pagination.filters) {
                sanitizedData.pagination.filters = [];
            }
            const filters: FilterModel[] = sanitizedData.pagination.filters;

            await injectReadableValuesAsync({
                filters,
                resolvers: {
                    // actionType: (f) => t(`slideActionType_${String(f.value).toLowerCase()}`),
                },
            });

            sanitizedData.pagination.sortableFields = [
                {fieldKey: "sortOrder", fieldName: t("sortOrder")},
                {fieldKey: "createdAt", fieldName: t("createdAt")},
                {fieldKey: "visibleFrom", fieldName: t("visibleFrom")},
                {fieldKey: "visibleTo", fieldName: t("visibleTo")},
                {fieldKey: "isActive", fieldName: t("isActive")},
            ];

            if (sanitizedData.pagination.sorts?.length === 0) {
                sanitizedData.pagination.sorts = [
                    {field: "sortOrder", operation: "asc"},
                ];
            }

            const slides: GetAllSlidesResult<SliderSlideWithRelations> | null = await new SliderSlideQueries().getAllSlides({
                pagination: sanitizedData.pagination,
                withTotalCounts: true,
            });

            sanitizedData.pagination.totalCount = slides?.totalCount;

            const transformedData: SlideListInTableModel[] = slides ? await slidesToSlideListInTable({
                list: slides.data,
                iso3Locale,
            }) : [];

            return new ServerResponse(
                successResponse<TableApiResponse<SlideListInTableModel>>({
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
