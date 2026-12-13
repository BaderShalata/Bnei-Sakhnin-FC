import {withAll} from "@/custom_utils/apiUtils";
import {JWT_NAME, JWT_PASSWORD_NAME} from "@/constants";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse} from "@nextjs-shared/shared";
import {RouteConfigModel} from "@/models/core/routeConfigModes";

/**
 * Route configuration
 */
const apiConfig: RouteConfigModel = {
    apiUrl: "/api/auth/sign-out",
    requiresAuth: false,
    requiredPermission: [],
    canPassMaintenanceMode: true,
};

/**
 * Cookies to clear on sign-out
 */
const AUTH_COOKIES = [JWT_NAME, JWT_PASSWORD_NAME] as const;

/**
 * Environment-aware cookie options for invalidation
 * Note: expires at Unix epoch (delete immediately), secure only in production.
 */
const isProd: boolean = process.env.NODE_ENV === "production";
const COOKIE_OPTIONS = {
    httpOnly: true,
    secure: isProd,
    path: "/",
    sameSite: "lax" as const,
    expires: new Date(0),
} as const;

/**
 * Clear a single cookie on the provided response.
 */
function clearCookie(res: ServerResponse, name: string): void {
    res.cookies.set({name, value: "", ...COOKIE_OPTIONS});
}

/**
 * Clear all auth-related cookies on the provided response.
 */
function clearAuthCookies(res: ServerResponse): void {
    for (const name of AUTH_COOKIES) clearCookie(res, name);
}

/**
 * Build the standard sign-out payload.
 */
function buildSignOutPayload() {
    return successResponse({
        options: {redirect: {path: "/"}},
    });
}

/**
 * POST /api/auth/sign-out
 * Invalidates auth cookies and returns a redirect hint to "/".
 */
export const POST = withAll(async () => {
    const response = new ServerResponse(buildSignOutPayload(), 200);

    clearAuthCookies(response);

    // Prevent caching of the sign-out response
    response.headers.set("Cache-Control", "no-store");

    return response;
}, apiConfig);
