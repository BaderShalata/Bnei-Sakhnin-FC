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
    SaveSliderRequestModel,
    SliderListInTableModel,
} from "@/custom_models/admin/slider/sliderModels";
import SliderQueries, {SliderWithRelations} from "@/db/queries/SliderQueries";
import {fullValidationSchema} from "@/custom_validations/admin/sliderManagement/saveSliderValidation.server";
import {slidersToSliderListInTable} from "@/custom_services/admin/sliderManagement/formatTableData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/slider-management/save",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_SLIDER.key,
        Permissions.UPDATE_SLIDER.key,
    ],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    // Sanitize
    const filters: Filters<SaveSliderRequestModel> = {
        sliderId: ["toGoodUUID"],
        key: ["toGoodString"],
        name: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        isActive: ["toGoodBoolean"],
    };
    const sanitizedData: Partial<SaveSliderRequestModel> =
        sanitize<Partial<SaveSliderRequestModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<SaveSliderRequestModel>): Promise<ServerResponse<SliderListInTableModel>> => {
        const {iso3Locale, t} = await getTranslations();

        // Save via queries layer
        const saved: SliderWithRelations | null = await new SliderQueries().saveSlider({
            sliderId: sanitizedData.sliderId,
            key: sanitizedData.key ?? "",
            name: sanitizedData.name ?? {},
            isActive: Boolean(sanitizedData.isActive),
        });

        // Transform to a single table row
        const rows = saved ? await slidersToSliderListInTable({
            list: [saved],
            iso3Locale,
        }) : [];
        const row: SliderListInTableModel | undefined = rows[0];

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
            successResponse<SliderListInTableModel>({data: row}),
            200
        );
    }
);
