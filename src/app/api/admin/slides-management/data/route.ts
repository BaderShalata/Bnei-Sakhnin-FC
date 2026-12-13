import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {
    ManageSlideData,
    ResOfManageSlideFormData,
} from "@/custom_models/admin/slider/sliderModels";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import SliderSlideQueries from "@/db/queries/SliderSlideQueries";
import {formatSlideData} from "@/custom_services/admin/slidesManagement/formatSlideData";
import Permissions from "@/config/permissions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/slides-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_SLIDER_SLIDE.key,
        Permissions.UPDATE_SLIDER_SLIDE.key,
        Permissions.READ_SLIDER_SLIDE.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const sliderId: string = sp.get("sliderId") ?? "";
    const slideId: string = sp.get("slideId") ?? "";

    const data: Partial<ManageSlideData> = {sliderId, slideId};

    // Sanitize
    const filters: Filters<ManageSlideData> = {
        sliderId: ["toGoodUUID"],
        slideId: ["toGoodUUID"],
    };
    const sanitizedData = sanitize<Partial<ManageSlideData>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<ManageSlideData>): Promise<ServerResponse<ResOfManageSlideFormData>> => {
        const {t} = await getTranslations();

        const sliderId: string | null = sanitizedData.sliderId?.trim?.() ?? null;
        const slideId: string | null = sanitizedData.slideId?.trim?.() ?? null;

        if (slideId) {
            const slide = await new SliderSlideQueries().getSlideById(slideId);
            if (!slide) {
                return new ServerResponse(
                    errorResponse({
                        title: t("notFound"),
                        message: t("slideNotFound"),
                    }),
                    404
                );
            }
        }

        const data: ResOfManageSlideFormData = await formatSlideData({sliderId, slideId});

        return new ServerResponse(successResponse<ResOfManageSlideFormData>({data}), 200);
    }
);
