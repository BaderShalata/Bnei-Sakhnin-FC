import {NextRequest} from "next/server";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import prisma from "@/custom_utils/prisma";
import {errorResponse} from "@nextjs-shared/shared";
import JWTUtils from "@/custom_utils/jwtUtils";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import withPrisma from "@/custom_utils/prismaUtil";
import {ServerResponse} from "@nextjs-shared/shared";
import {generateCookieResponse, generateTokens} from "@/custom_services/user/userServices";
import {RouteConfigModel} from "@/models/core/routeConfigModes";
import {JWTPayload} from "jose";
import {JWT_PASSWORD_NAME} from "@/constants";

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/auth/refresh",
    requiresAuth: false,
    canPassMaintenanceMode: true
};

interface RefreshTokenPayloadRequest {
    refreshToken: string;
}

export const POST = withAll(async (request: NextRequest) => {
    // Prefer HTTP-only cookie; fall back to Authorization header if present.
    const cookieRefresh = request.cookies.get(JWT_PASSWORD_NAME)?.value ?? "";
    const headerRefresh = request.headers.get("Authorization") ?? "";
    const refreshToken = cookieRefresh || headerRefresh;

    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};
    (data as Partial<RefreshTokenPayloadRequest>).refreshToken = refreshToken;

    const filters: Filters<RefreshTokenPayloadRequest> = { refreshToken: [] };
    const sanitizedData = sanitize(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, refreshTokenHandler);
}, apiConfig);

const refreshTokenHandler = withErrorHandling(async (_request: NextRequest, sanitizedData: Partial<RefreshTokenPayloadRequest>) => {
    if (sanitizedData.refreshToken) {
        const payload: JWTPayload | null = await JWTUtils.getPayload(sanitizedData.refreshToken);

        if (payload) {
            const userId: unknown = payload.userId;
            if (typeof userId !== "string") {
                return new ServerResponse(errorResponse({}), 401);
            }

            const existingSession = await withPrisma(() => {
                return prisma?.userSessions.findUnique({
                    where: {
                        refreshToken: sanitizedData.refreshToken as string,
                        userId: userId as string
                    }
                }) || Promise.resolve(null);
            });

            if (existingSession) {
                const {token, refreshToken} = await generateTokens(userId as string, false, sanitizedData.refreshToken);
                return generateCookieResponse({ token, refreshToken });
            }
        }
    }

    return new ServerResponse(errorResponse({}), 401);
});
