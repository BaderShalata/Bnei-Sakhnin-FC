import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {
    ManageStadiumData,
    ResOfManageStadiumFormData,
} from "@/custom_models/admin/stadium/stadiumModels";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import StadiumQueries from "@/db/queries/StadiumQueries";
import {formatStadiumData} from "@/custom_services/admin/stadiumsManagement/formatStadiumData";
import Permissions from "@/config/permissions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/stadiums-management/data",
    requiresAuth: true,
    requiredPermission: [Permissions.UPDATE_STADIUM.key, Permissions.READ_STADIUM.key],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const stadiumId: string = sp.get("stadiumId") ?? "";

    const data: Partial<ManageStadiumData> = {stadiumId};

    const filters: Filters<ManageStadiumData> = {
        stadiumId: ["toGoodUUID"],
    };
    const sanitizedData = sanitize<Partial<ManageStadiumData>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<ManageStadiumData>) => {
        const {t} = await getTranslations();

        const stadiumId: string | null = sanitizedData.stadiumId?.trim?.() ?? null;

        if (stadiumId) {
            const stadium = await new StadiumQueries().getStadiumById(stadiumId);
            if (!stadium) {
                return new ServerResponse(
                    errorResponse({
                        title: t("notFound"),
                        message: t("stadiumNotFound"),
                    }),
                    404
                );
            }
        }

        const data: ResOfManageStadiumFormData = await formatStadiumData({stadiumId});
        return new ServerResponse(successResponse<ResOfManageStadiumFormData>({data}), 200);
    }
);
