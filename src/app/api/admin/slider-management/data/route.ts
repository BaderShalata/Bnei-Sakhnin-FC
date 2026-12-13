import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {
    ManageSliderData,
    ResOfManageSliderFormData,
} from "@/custom_models/admin/slider/sliderModels";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {formatSliderData} from "@/custom_services/admin/sliderManagement/formatSliderData";
import prisma from "@/custom_utils/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/slider-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_SLIDER.key,
        Permissions.UPDATE_SLIDER.key,
        Permissions.READ_SLIDER.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const sliderId: string = sp.get("sliderId") ?? "";

    const data: Partial<ManageSliderData> = {sliderId};

    // Sanitize
    const filters: Filters<ManageSliderData> = {
        sliderId: ["toGoodUUID"],
    };
    const sanitizedData = sanitize<Partial<ManageSliderData>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<ManageSliderData>): Promise<ServerResponse<ResOfManageSliderFormData>> => {
        const {t} = await getTranslations();

        const sliderId: string | null = sanitizedData.sliderId?.trim?.() ?? null;

        if (sliderId) {
            const exists = await prisma.slider.findUnique({
                where: {id: sliderId},
                select: {id: true},
            });
            if (!exists) {
                return new ServerResponse(
                    errorResponse({
                        title: t("notFound"),
                        message: t("sliderNotFound"),
                    }),
                    404
                );
            }
        }

        const data: ResOfManageSliderFormData = await formatSliderData({sliderId});
        return new ServerResponse(successResponse<ResOfManageSliderFormData>({data}), 200);
    }
);
