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
    SaveMatchHighlightRequestModel,
    MatchHighlightListInTableModel,
} from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import MatchHighlightQueries, {MatchHighlightWithRelations} from "@/db/queries/MatchHighlightQueries";
import {
    fullValidationSchema
} from "@/custom_validations/admin/matchHighlightManagement/saveMatchHighlightValidation.server";
import {highlightToListInTableRow} from "@/custom_services/admin/matchHighlightManagement/formatTableData";
import {signalAppBackend} from "@/custom_services/appSignal";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/match-highlight-management/save",
    requiresAuth: true,
    requiredPermission: [Permissions.CREATE_MATCH_HIGHLIGHT.key, Permissions.UPDATE_MATCH_HIGHLIGHT.key],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    const filters: Filters<SaveMatchHighlightRequestModel> = {
        highlightId: ["toGoodUUID"],

        title: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        highlight: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        slug: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        slugKey: ["toGoodString"],

        visibility: ["toGoodString"],
        isFeatured: ["toGoodBoolean"],

        pinnedOrder: [],

        coverMediaId: ["toGoodUUID"],

        videoSource: ["toGoodString"],
        youtubeUrl: ["toGoodString"],
        facebookUrl: ["toGoodString"],
        categoryId: ["toGoodUUID"],
        videoMediaId: ["toGoodUUID"],

        eventDate: ["toGoodString"],
        publishedAt: ["toGoodString"],
        durationSeconds: [],

        postId: ["toGoodUUID"],
    };

    const sanitizedData: Partial<SaveMatchHighlightRequestModel> =
        sanitize<Partial<SaveMatchHighlightRequestModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (request: NextRequest, sanitizedData: Partial<SaveMatchHighlightRequestModel>): Promise<ServerResponse<MatchHighlightListInTableModel>> => {
        const {iso3Locale, t} = await getTranslations();

        const saved: MatchHighlightWithRelations | null = await new MatchHighlightQueries().saveMatchHighlight({
            highlightId: sanitizedData.highlightId,

            title: sanitizedData.title ?? {},
            highlight: sanitizedData.highlight ?? {},
            slug: sanitizedData.slug ?? {},
            slugKey: sanitizedData.slugKey ?? null,

            visibility: sanitizedData.visibility ?? "PUBLIC",
            isFeatured: Boolean(sanitizedData.isFeatured),
            pinnedOrder: sanitizedData.pinnedOrder ?? null,

            coverMediaId: sanitizedData.coverMediaId ?? null,

            videoSource: sanitizedData.videoSource ?? "YOUTUBE",
            youtubeUrl: sanitizedData.youtubeUrl ?? null,
            videoMediaId: sanitizedData.videoMediaId ?? null,

            eventDate: sanitizedData.eventDate ?? null,
            publishedAt: sanitizedData.publishedAt ?? null,
            durationSeconds: sanitizedData.durationSeconds ?? null,

            postId: sanitizedData.postId ?? null,
        });
        if (saved) await signalAppBackend("highlights");

        const row: MatchHighlightListInTableModel | null = saved ? await highlightToListInTableRow({
            entity: saved,
            iso3Locale,
        }) : null;

        if (!row) {
            return new ServerResponse(
                errorResponse({
                    title: t("unexpectedError"),
                    message: t("failedToPrepareResponse"),
                }),
                500,
            );
        }

        return new ServerResponse(successResponse<MatchHighlightListInTableModel>({data: row}), 200);
    },
);
