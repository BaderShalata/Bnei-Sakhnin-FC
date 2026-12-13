import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import {
    SaveSlideRequestModel,
    SlideListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import SliderSlideQueries, {SliderSlideWithRelations} from "@/db/queries/SliderSlideQueries";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {slidesToSlideListInTable} from "@/custom_services/admin/slidesManagement/formatTableData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/slides-management/save",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_SLIDER_SLIDE.key,
        Permissions.UPDATE_SLIDER_SLIDE.key,
    ],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    // Sanitize
    const filters: Filters<SaveSlideRequestModel> = {
        slideId: ["toGoodUUID"],
        sliderId: ["toGoodUUID"],
        sortOrder: ["toGoodNumber"],
        isActive: ["toGoodBoolean"],

        visibleFrom: ["toGoodString", "emptyStringToNull", "formatDate"],
        visibleTo: ["toGoodString", "emptyStringToNull", "formatDate"],

        imageMediaId: ["toGoodUUID"],
        imageUrl: ["toGoodString", "emptyStringToNull"],

        title: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        highlight: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        actionLabel: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        actionType: ["toGoodString"],
        postId: ["toGoodUUID"],
        href: ["toGoodString", "emptyStringToNull"],
        openInNewTab: ["toGoodBoolean"],

        throughDate: ["toGoodString", "emptyStringToNull", "formatDate"],
    };
    const sanitizedData: Partial<SaveSlideRequestModel> =
        sanitize<Partial<SaveSlideRequestModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<SaveSlideRequestModel>): Promise<ServerResponse<SlideListInTableModel>> => {
        const {iso3Locale, t} = await getTranslations();

        // Save via queries layer
        const saved: SliderSlideWithRelations | null = await new SliderSlideQueries().saveSlide({
            slideId: sanitizedData.slideId,
            sliderId: sanitizedData.sliderId ?? "",
            sortOrder: sanitizedData.sortOrder ?? 0,
            isActive: Boolean(sanitizedData.isActive),

            visibleFrom: sanitizedData.visibleFrom ?? null,
            visibleTo: sanitizedData.visibleTo ?? null,

            imageMediaId: sanitizedData.imageMediaId,
            imageUrl: sanitizedData.imageUrl,

            title: sanitizedData.title ?? {},
            highlight: sanitizedData.highlight ?? {},
            actionLabel: sanitizedData.actionLabel ?? {},

            actionType: sanitizedData.actionType ?? "NONE",
            postId: sanitizedData.postId,
            href: sanitizedData.href,
            openInNewTab: Boolean(sanitizedData.openInNewTab),

            throughDate: sanitizedData.throughDate ?? null,
        });

        // Transform to a single table row
        const rows = saved ? await slidesToSlideListInTable({
            list: [saved],
            iso3Locale,
        }) : null;
        const row: SlideListInTableModel | undefined = rows ? rows[0] : undefined;

        if (!row) {
            return new ServerResponse(
                errorResponse({
                    title: t("unexpectedError"),
                    message: t("failedToPrepareResponse"),
                }),
                500
            );
        }

        return new ServerResponse(
            successResponse<SlideListInTableModel>({data: row}),
            200
        );
    }
);
