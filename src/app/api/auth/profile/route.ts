import {NextRequest} from "next/server";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {getTranslations} from "@/app/i18n/server_translation";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import type {UserModel} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import JWTUtils from "@/custom_utils/jwtUtils";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {ServerResponse} from "@nextjs-shared/shared";
import {RouteConfigModel} from "@/models/core/routeConfigModes";
import {getUserDataForClient} from "@/custom_services/user/userServices";

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/auth/profile",
    requiresAuth: true,
    requiredPermission: [] // 'viewTheirProfile'
};

interface ProfileData {
    userId: string;
}


export const POST = withAll(async (request: NextRequest) => {

    const token = request.headers.get("Authorization") ?? "";

    let data = await request.json();

    const tokenSecret = process.env.JWT_SECRET; // Ensure you've set this in your environment variables
    if (!tokenSecret) throw new Error('JWT_SECRET is not defined in environment.');

    const decodedToken = await JWTUtils.getPayload(token);

    if (typeof data !== 'object' || !data) {
        data = {};
    }

    if (decodedToken) {
        data.userId = decodedToken.userId;

        const filters: Filters<ProfileData> = {
            userId: [],
        };

        const sanitizedData = sanitize(data, filters);

        return handlePostRequest(request, sanitizedData, fullValidationSchema, profileHandler);

    } else {
        return new ServerResponse(
            errorResponse({}), 401);
    }

}, apiConfig);


const profileHandler = withErrorHandling(async (request: NextRequest, sanitizedData: Partial<ProfileData>) => {

    const {t, iso3Locale} = await getTranslations();

    if (sanitizedData.userId) {

        const userData: UserModel | null = await getUserDataForClient(sanitizedData.userId, iso3Locale);

        if (userData) {
            return new ServerResponse(successResponse({
                data: {
                    user: userData
                },
            }), 200);
        }
    }

    //todo: see this
    return new ServerResponse(
        errorResponse({
            title: t("formSubmissionError"),
            message: t("missingRequiredFields")
        }), 401);

});

