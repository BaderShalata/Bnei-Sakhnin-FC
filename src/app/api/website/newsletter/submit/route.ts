import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {getTranslations} from "@/app/i18n/server_translation";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";

import type {NewsletterSubscribeModel} from "@/custom_models/website/newsletterModels";
import {fullValidationSchema} from "@/custom_validations/newsletter/newsletterValidation.server";
import NewsletterSubscriptionQueries from "@/db/queries/NewsletterSubscriptionQueries";

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/website/newsletter/submit",
    requiresAuth: false,
};

export const POST = withAll(async (request: NextRequest) => {
    let data: unknown;
    try { data = await request.json(); } catch { data = {}; }
    if (typeof data !== "object" || !data) data = {};

    const filters: Filters<NewsletterSubscribeModel> = {
        email: ["toGoodString", "trim", "lowercase"],
    };

    const sanitized = sanitize(data as NewsletterSubscribeModel, filters);
    return handlePostRequest(request, sanitized, fullValidationSchema, submitHandler);
}, apiConfig);

const submitHandler = withErrorHandling(async (request: NextRequest, data: NewsletterSubscribeModel) => {
    const {iso3Locale} = await getTranslations();
    const user = await getUserFromRequest(request);

    const ip: string | null =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        request.headers.get("x-real-ip") ??
        null;

    const userAgent: string | null = request.headers.get("user-agent") ?? null;
    const {email} = data;

    if (email) {
        await new NewsletterSubscriptionQueries().upsertByEmail({
            email,
            locale: iso3Locale,
            ip,
            userAgent,
            userId: user?.id ?? null,
        });
        return new ServerResponse(successResponse({}), 200);
    }

    return new ServerResponse(errorResponse({}), 400);
});
