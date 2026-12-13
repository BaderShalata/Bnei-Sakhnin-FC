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
    ManageUserData,
    ResOfManageUserFormData,
} from "@/custom_models/admin/usersManagement/userManagmentModels";
import UserQueries, {UserWithRelations} from "@/db/queries/UserQueries";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {formatUserData} from "@/custom_services/admin/usersManagement/formatUserData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/users-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_USERS.key,
        Permissions.UPDATE_USERS.key,
        Permissions.READ_USERS.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const userId: string = sp.get("userId") ?? "";

    const data: Partial<ManageUserData> = {userId: userId};

    // Sanitize
    const filters: Filters<ManageUserData> = {
        userId: ["toGoodUUID"]
    };
    const sanitizedData = sanitize<Partial<ManageUserData>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (_request: NextRequest, sanitizedData: Partial<ManageUserData>): Promise<ServerResponse<ResOfManageUserFormData>> => {
        const {t} = await getTranslations();

        const userId: string | null = sanitizedData.userId?.trim?.() ?? null;
        let user: UserWithRelations | null = null;

        if (userId) {
            user = await new UserQueries().getUserById(userId);
        }

        if (userId && !user) {
            return new ServerResponse(
                errorResponse({
                    title: t("notFound"),
                    message: t("userNotFound"),
                }),
                404
            );
        }

        const data: ResOfManageUserFormData = await formatUserData({
            userId
        });

        return new ServerResponse(successResponse<ResOfManageUserFormData>({data}),200);
    }
);
