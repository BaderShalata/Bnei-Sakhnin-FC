import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {ResOfManagePlayerFormData} from "@/custom_models/admin/player/playerModels";
import {formatPlayerData} from "@/custom_services/admin/playerManagement/formatPlayerData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/player-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_PLAYER.key,
        Permissions.UPDATE_PLAYER.key,
        Permissions.READ_PLAYER.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const raw = {playerId: sp.get("playerId")};

    const filters: Filters<typeof raw> = {
        playerId: ["toGoodUUID"],
    };
    const sanitized = sanitize(raw, filters);

    return requestHandlerFun(request, sanitized);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: {
        playerId?: string | null
    }): Promise<ServerResponse<ResOfManagePlayerFormData>> => {
        const {t} = await getTranslations();
        try {
            const payload = await formatPlayerData({playerId: sanitizedData.playerId ?? null});
            return new ServerResponse(successResponse<ResOfManagePlayerFormData>({data: payload}), 200);
        } catch{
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
