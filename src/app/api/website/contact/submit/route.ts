import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {getTranslations} from "@/app/i18n/server_translation";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import {RouteConfigModel} from "@/models/core/routeConfigModes";

import {fullValidationSchema} from "@/custom_validations/contact/contactUsValidation.server";
import {ContactUsModel} from "@/custom_models/website/contactUsModels";
import ContactSubmissionQueries from "@/db/queries/ContactSubmissionQueries";

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/website/contact/submit",
    requiresAuth: false,
};

export const POST = withAll(async (request: NextRequest) => {
    let data: unknown;
    try { data = await request.json(); } catch { data = {}; }
    if (typeof data !== "object" || !data) data = {};

    const filters: Filters<ContactUsModel> = {
        fullName: ["toGoodString", "trim"],
        phone: ["toGoodString", "trim"],
        email: ["toGoodString", "trim", "lowercase"],
        message: ["toGoodString", "trim"],
        imageMediaId: ["toGoodUUID"], // accept valid UUID or null/undefined
    };

    const sanitizedData = sanitize(data as ContactUsModel, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, submitHandler);
}, apiConfig);

const submitHandler = withErrorHandling(async (request: NextRequest, data: ContactUsModel) => {
    const {iso3Locale} = await getTranslations();
    const user = await getUserFromRequest(request);

    const ip: string | null =
        request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
        request.headers.get("x-real-ip") ??
        null;

    const userAgent: string | null = request.headers.get("user-agent") ?? null;

    const {fullName, phone, email, message, imageMediaId} = data;

    if (fullName && message) {
        await new ContactSubmissionQueries().create({
            userId: user?.id ?? null,
            fullName,
            phone: phone || null,
            email: email || null,
            message,
            imageMedia: imageMediaId ? { connect: { id: imageMediaId } } : undefined,
            locale: iso3Locale,
            ip,
            userAgent,
        });
        return new ServerResponse(successResponse({}), 200);
    }

    return new ServerResponse(errorResponse({}), 400);
});
