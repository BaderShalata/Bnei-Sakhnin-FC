import {NextRequest} from "next/server";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import prisma from "@/custom_utils/prisma";
import {fullValidationSchema} from "@/custom_validations/auth/signInFormValidation.server";
import {getTranslations} from "@/app/i18n/server_translation";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {comparePasswords} from "@nextjs-shared/shared";
import {getUserModel, getUserPermissions, loginResponse} from "@/custom_services/user/userServices";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import withPrisma from "@/custom_utils/prismaUtil";
import {ServerResponse} from "@nextjs-shared/shared";
import {RouteConfigModel} from "@/models/core/routeConfigModes";
import {errorResponse} from "@nextjs-shared/shared";
import SystemQueries from "@/db/queries/SystemQueries";
import UserQueries, {UserWithRelations} from "@/db/queries/UserQueries";
import {PermissionModel} from "@nextjs-shared/shared";
import Permissions from "@/config/permissions";
import type {SignInRequestModel} from "@nextjs-shared/shared";
const apiConfig: RouteConfigModel = {
    apiUrl: "/api/auth/sign-in",
    requiresGuest: true,
    canPassMaintenanceMode: true,
};

export const POST = withAll(async (request: NextRequest) => {
    const raw = await request.json().catch(() => ({}));
    const data = (typeof raw === "object" && raw) ? raw as Partial<SignInRequestModel> : {};

    const filters: Filters<SignInRequestModel> = {
        username: ["toGoodString", "lowercase", "removeSpaces", "toEnglishNumber"],
        password: ["toGoodString", "toEnglishNumber"],
        rememberMe: [],
    };

    // Make the sanitized object typed (no Partial here; yup will enforce presence)
    const sanitizedData: SignInRequestModel = sanitize<SignInRequestModel>(
        data as SignInRequestModel,
        filters
    );

    return handlePostRequest<SignInRequestModel>(
        request,
        sanitizedData,
        fullValidationSchema,
        signInHandler
    );
}, apiConfig);

/* ------------------------------- main logic ------------------------------ */

const signInHandler = withErrorHandling(
    async (request: NextRequest, sanitizedData: SignInRequestModel): Promise<ServerResponse> => {
        const {t} = await getTranslations();
        const {username, password, rememberMe} = sanitizedData;

        // Required fields (yup should already enforce, but keep a guard)
        if (!username || !password) {
            return new ServerResponse(
                errorResponse({
                    title: t("formSubmissionError"),
                    message: t("missingRequiredFields"),
                }),
                400
            );
        }

        const userQ = new UserQueries();
        const existingUser = await userQ.getUserByUsername(username);
        if (!existingUser) {
            // keep the response consistent for user enumeration protection
            return new ServerResponse(
                errorResponse({
                    title: t("formSubmissionError"),
                    message: t("missingRequiredFields"),
                }),
                400
            );
        }

        // Maintenance gate
        const systemUnderMaintenance = await new SystemQueries().isInMaintenanceMode();
        if (systemUnderMaintenance) {
            const isSuperAdmin = await userQ.isSuperAdmin(existingUser.id);
            if (!isSuperAdmin) {
                return new ServerResponse(
                    errorResponse({
                        title: t("underMaintenance"),
                        message: t("underMaintenanceMessage"),
                    }),
                    503
                );
            }
        }

        // Latest password record
        const userPasswordRecord =
            (await withPrisma(() =>
                prisma?.userPasswords.findFirst({
                    where: {userId: existingUser.id, throughDate: null},
                    orderBy: {createdAt: "desc"},
                }) || Promise.resolve(null)
            ));

        if (!userPasswordRecord) {
            // Unexpected state: better to signal 500 and investigate
            return new ServerResponse(
                errorResponse({
                    title: t("error"),
                    message: "User password record not found.",
                }),
                500
            );
        }

        // Compare password
        const isPasswordCorrect = await comparePasswords(password, userPasswordRecord.password);
        if (!isPasswordCorrect) {
            return new ServerResponse(
                errorResponse({
                    title: t("formSubmissionError"),
                    message: t("incorrectPasswordMsg"),
                }),
                400
            );
        }

        // Ensure user has login permission
        const userModel: UserWithRelations | null = await getUserModel(existingUser.id);
        if (!userModel) {
            return new ServerResponse(
                errorResponse({
                    title: t("sorry"),
                    message: t("unfortunatelyUserModelNotFound"),
                }),
                400
            );
        }

        const userPermissions: PermissionModel[] = await getUserPermissions(userModel);
        const hasLogin = userPermissions.some(
            (p) => p.permissionKey === Permissions.LOGIN_TO_SYSTEM.key
        );

        if (!hasLogin) {
            return new ServerResponse(
                errorResponse({
                    title: t("sorry"),
                    message: t("userDoesNotHavePermissionToLogin"),
                }),
                403
            );
        }

        // ⚠️ Normalize possibly-null loginResponse
        const loginRes = await loginResponse({user: existingUser, rememberMe});
        if (!loginRes) {
            // if loginResponse can be null, convert to a ServerResponse
            return new ServerResponse(
                errorResponse({
                    title: t("error"),
                    message: t("formSubmissionErrorMessage"),
                }),
                500
            );
        }

        return loginRes;
    }
);
