import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {handlePostRequest} from "@/custom_utils/postRequestHandler";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {ServerResponse} from "@nextjs-shared/shared";
import {successResponse, errorResponse} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {
    ViewContactData,
    ResOfViewContactFormData,
    ViewContactResponseModel,
} from "@/custom_models/admin/contact/contactAdminModels";
import ContactSubmissionQueries from "@/db/queries/ContactSubmissionQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/contact-submissions/data",
    requiresAuth: true,
    requiredPermission: [Permissions.READ_CONTACT_SUBMISSION.key],
};

/** Normalize incoming locale to iso3 codes used by i18n (ara/eng/heb). */
function normalizeIso3Locale(input?: string | null): string | null {
    if (!input) return null;
    const v = String(input).toLowerCase();
    if (v === "ara" || v.startsWith("ar")) return "ara";
    if (v === "eng" || v.startsWith("en")) return "eng";
    if (v === "heb" || v.startsWith("he")) return "heb";
    return input; // will be validated/fallen back by getTranslations
}

export const GET = withAll(async (request: NextRequest) => {
    const sp = request.nextUrl.searchParams;
    const submissionId = sp.get("submissionId") ?? "";

    const data: Partial<ViewContactData> = {submissionId};

    const filters: Filters<ViewContactData> = {submissionId: ["toGoodUUID"]};
    const sanitized = sanitize<Partial<ViewContactData>>(data, filters);

    return handlePostRequest(request, sanitized, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitized: Partial<ViewContactData>): Promise<ServerResponse<ResOfViewContactFormData>> => {
        const {t: tUI} = await getTranslations(); // UI strings (only for "notFound" etc.)

        const id: string | null = sanitized.submissionId?.trim?.() ?? null;
        if (!id) return new ServerResponse(errorResponse({title: tUI("notfound")}), 404);

        const q = new ContactSubmissionQueries();
        const rec = await q.getById(id);
        if (!rec) return new ServerResponse(errorResponse({title: tUI("notfound")}), 404);

        const createdStr = rec.createdAt.toISOString().replace("T", " ").slice(0, 16);

        // Use the message's own locale for composing the email subject/body
        const normalized = normalizeIso3Locale(rec.locale);
        const {t} = await getTranslations(normalized);

        // Localized subject/body via app.json keys
        const subjectPrefix = t("contactReplySubjectPrefix");
        const greeting = t("contactReplyGreeting", {name: rec.fullName});
        const thanks = t("contactReplyThanks");
        const original = t("contactReplyOriginalMessage");
        const regards = t("contactReplyRegards");
        const signature = t("contactReplySignature");

        const subject = `${subjectPrefix} #${rec.id.slice(0, 8)} — ${rec.fullName}`;
        const body = [greeting, "", `${thanks}`, "", `${original}`, `${rec.message}`, "", `${regards}`, `${signature}`].join("\n");

        const mailtoHref = rec.email
            ? `mailto:${encodeURIComponent(rec.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
            : null;

        const mediaUtil = new MediaQueries();
        const imageFile = rec.imageMedia ? mediaUtil.generateMediaFileViewModel(rec.imageMedia) : null;

        const payload: ViewContactResponseModel = {
            submissionId: rec.id,
            fullName: rec.fullName,
            email: rec.email,
            phone: rec.phone,
            message: rec.message,
            imageFile,
            locale: rec.locale,
            ip: rec.ip,
            userAgent: rec.userAgent,
            createdAt: createdStr,
            replySubject: subject,
            replyBody: body,
            mailtoHref,
        };

        return new ServerResponse(
            successResponse<ResOfViewContactFormData>({
                data: {lookups: {}, formData: payload},
            }),
            200
        );
    }
);
