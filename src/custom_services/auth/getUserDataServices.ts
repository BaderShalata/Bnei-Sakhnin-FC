import type {ServerSuccessModel} from "@nextjs-shared/shared";
import type {profileResponseModels, UserModel} from "@nextjs-shared/shared";
import {successResponse} from "@nextjs-shared/shared";
import {getUserToken} from "@/custom_services/auth/userTokenServices";
import JWTUtils from "@/custom_utils/jwtUtils";
import {getUserDataForClient} from "@/custom_services/user/userServices";
import {defaultLng} from "@/config/localizationConfig";

type GetUserOptions = {
    locale?: string;
};

/**
 * Get current user directly on the server:
 * - Decodes JWT locally (no network)
 * - Loads user via getUserDataForClient(userId, locale)
 * - Returns ServerSuccessModel<profileResponseModels> | null
 */
export const getUser = async (
    userToken?: string | null,
    refreshToken?: string | null,
    options?: GetUserOptions
): Promise<ServerSuccessModel<profileResponseModels> | null> => {
    // Enforce server-only usage
    if (typeof window !== "undefined") {
        throw new Error("getUser() is server-only. Do not call it from the client.");
    }

    // 1) Resolve token (prefer access token; fallback to refresh only to read userId)
    const token: string | null = userToken ?? (await getUserToken());
    const candidateToken = token || refreshToken || null;
    if (!candidateToken) return null;

    // 2) Decode JWT to get userId
    const decoded = await JWTUtils.getPayload(candidateToken).catch(() => null);
    const userId: string | undefined = decoded?.userId;
    if (!userId) return null;

    // 3) Locale to feed into getUserDataForClient
    const iso3Locale = options?.locale || defaultLng;

    // 4) Load user from your domain layer
    const userData: UserModel | null = await getUserDataForClient(userId, iso3Locale);
    if (!userData) return null;

    // 5) Shape it like the API used to return
    const payload: profileResponseModels = {
        user: userData,
    };

    return successResponse({
        data: payload,
        // newToken: undefined // (not issuing a new token here)
    });
};
