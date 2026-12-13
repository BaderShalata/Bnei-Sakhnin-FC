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
    SaveStadiumRequestModel,
    StadiumListInTableModel,
} from "@/custom_models/admin/stadium/stadiumModels";
import StadiumQueries, {StadiumWithRelations} from "@/db/queries/StadiumQueries";
import {fullValidationSchema} from "@/custom_validations/admin/stadiumsManagement/saveStadiumValidation.server";
import {stadiumsToListInTable} from "@/custom_services/admin/stadiumsManagement/formatTableData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/stadiums-management/save",
    requiresAuth: true,
    requiredPermission: [Permissions.UPDATE_STADIUM.key],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    const filters: Filters<SaveStadiumRequestModel> = {
        stadiumId: ["toGoodUUID"],
        name: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
    };
    const sanitizedData: Partial<SaveStadiumRequestModel> =
        sanitize<Partial<SaveStadiumRequestModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<SaveStadiumRequestModel>) => {
        const {iso3Locale, t} = await getTranslations();

        const saved: StadiumWithRelations | null = await new StadiumQueries().saveStadium({
            stadiumId: sanitizedData.stadiumId,
            name: sanitizedData.name ?? {},
        });

        const rows = saved ? await stadiumsToListInTable({list: [saved], iso3Locale}) : [];
        const row = rows[0];

        if (!row) {
            return new ServerResponse(
                errorResponse({
                    title: t("unexpectedError"),
                    message: t("failedToPrepareResponse"),
                }),
                500
            );
        }

        return new ServerResponse(successResponse<StadiumListInTableModel>({data: row}), 200);
        //ESLint: Unexpected any. Specify a different type. (@typescript-eslint/no-explicit-any)

    }
);
