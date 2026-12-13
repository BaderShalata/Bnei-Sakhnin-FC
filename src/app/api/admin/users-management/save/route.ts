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
    ResOfManageUserFormData,
    SaveUserRequestModel,
    UserListInTableModel
} from "@/custom_models/admin/usersManagement/userManagmentModels";
import UserQueries, {UserWithRelations} from "@/db/queries/UserQueries";
import {fullValidationSchema} from "@/custom_validations/admin/usersManagement/saveUserValidation.server";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import type {UserModel} from "@nextjs-shared/shared";
import {userToUserListInTableRow} from "@/custom_services/admin/usersManagement/formatTableData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/users-management/save",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_USERS.key,
        Permissions.UPDATE_USERS.key,
    ],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== 'object' || !data) {
        data = {};
    }
    // Sanitize
    const filters: Filters<SaveUserRequestModel> = {
        userId: ["toGoodUUID"],
        firstName: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        lastName: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        email: ["toGoodString", "emptyStringToNull", "toEnglishNumber"],
        mobileNumber: ["toEnglishNumber", "toMobileNumber", "addPlus"],
        whatsAppNumber: ["toEnglishNumber", "toMobileNumber", "addPlus"],
        newPassword: ["toGoodString", "emptyStringToNull", "toEnglishNumber"],
        profilePicture: ["toGoodUUID"],
        userRoles: ["toGoodListOfUUID"],
        userPermissions: ["toGoodListOfUUID"]
    };
    const sanitizedData: Partial<SaveUserRequestModel> = sanitize<Partial<SaveUserRequestModel>>(data, filters);
    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (request: NextRequest, sanitizedData: Partial<SaveUserRequestModel>): Promise<ServerResponse<ResOfManageUserFormData>> => {
        const {t, iso3Locale} = await getTranslations();
        const authUser: UserModel | null = await getUserFromRequest(request);
        if (authUser) {
            const user: UserWithRelations | null = await new UserQueries().saveUser(
                {
                    assignedByUserId: authUser.id,
                    userId: sanitizedData.userId,
                    firstName: sanitizedData.firstName ?? {},
                    lastName: sanitizedData.lastName ?? {},
                    email: sanitizedData.email ?? "",
                    mobileNumber: sanitizedData.mobileNumber ?? "",
                    newPassword: sanitizedData.newPassword,
                    whatsAppNumber: sanitizedData.whatsAppNumber ?? null,
                    profilePicture: sanitizedData.profilePicture,
                    userRoles: sanitizedData.userRoles ?? [],
                    userPermissions: sanitizedData.userPermissions ?? []
                }
            )
            const userInTableModel: UserListInTableModel | undefined = user ? await userToUserListInTableRow({
                user: user,
                iso3Locale
            }): undefined;
            return new ServerResponse(successResponse<UserListInTableModel>({
                data: userInTableModel
            }), 200);
        } else {
            return new ServerResponse(
                errorResponse({
                    title: t("notAuthorized"),
                    message: t("youAreNotAuthorizedToPerformThisAction"),
                }),
                404
            );
        }
    }
);
