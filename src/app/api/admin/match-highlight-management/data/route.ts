import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {ResOfManageMatchHighlightFormData} from "@/custom_models/admin/matchHighlight/matchHighlightModels";
import {formatMatchHighlightData} from "@/custom_services/admin/matchHighlightManagement/formatMatchHighlightData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/match-highlight-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_MATCH_HIGHLIGHT.key,
        Permissions.UPDATE_MATCH_HIGHLIGHT.key,
        Permissions.READ_MATCH_HIGHLIGHT.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const raw = {highlightId: sp.get("highlightId")};

    const filters: Filters<typeof raw> = {
        highlightId: ["toGoodUUID"],
    };
    const sanitized = sanitize(raw, filters);

    return requestHandlerFun(request, sanitized);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: {
        highlightId?: string | null
    }): Promise<ServerResponse<ResOfManageMatchHighlightFormData>> => {
        const {t} = await getTranslations();
        try {
            const payload = await formatMatchHighlightData({highlightId: sanitizedData.highlightId ?? null});
            return new ServerResponse(successResponse<ResOfManageMatchHighlightFormData>({data: payload}), 200);
        } catch {
            return new ServerResponse(
                errorResponse({
                    title: t("unexpectedError"),
                    message: t("failedToPrepareResponse"),
                }),
                500,
            );
        }
    },
);
