import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {ResOfViewNewsletterFormData, ViewNewsletterData, ViewNewsletterResponseModel} from "@/custom_models/admin/newsletter/newsletterAdminModels";
import NewsletterSubscriptionQueries from "@/db/queries/NewsletterSubscriptionQueries";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/newsletter-subscriptions/data",
    requiresAuth: true,
    requiredPermission: [Permissions.READ_NEWSLETTER_SUBSCRIPTION.key],
};

export const GET = withAll(async (request: NextRequest) => {
    const sp = request.nextUrl.searchParams;
    const subscriptionId = sp.get("subscriptionId") ?? "";

    const data: Partial<ViewNewsletterData> = { subscriptionId };

    const filters: Filters<ViewNewsletterData> = {
        subscriptionId: ["toGoodUUID"],
    };
    const sanitized = sanitize<Partial<ViewNewsletterData>>(data, filters);

    return handlePostRequest(request, sanitized, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (_request: NextRequest, sanitized: Partial<ViewNewsletterData>): Promise<ServerResponse<ResOfViewNewsletterFormData>> => {
    const {t} = await getTranslations();

    const id: string | null = sanitized.subscriptionId?.trim?.() ?? null;
    if (!id) return new ServerResponse(errorResponse({ title: t("notFound") }), 404);

    const q = new NewsletterSubscriptionQueries();
    const rec = await q.getById(id);
    if (!rec) return new ServerResponse(errorResponse({ title: t("notFound") }), 404);

    const payload: ViewNewsletterResponseModel = {
        subscriptionId: rec.id,
        email: rec.email,
        locale: rec.locale,
        ip: rec.ip,
        userAgent: rec.userAgent,
        createdAt: rec.createdAt.toISOString().replace("T", " ").slice(0, 16),
        updatedAt: rec.updatedAt.toISOString().replace("T", " ").slice(0, 16),
    };

    return new ServerResponse(successResponse<ResOfViewNewsletterFormData>({ data: { lookups: {}, formData: payload } }), 200);
});
