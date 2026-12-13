import {NextRequest} from "next/server";
import {withAll, withErrorHandling} from "@/custom_utils/apiUtils";
import {ServerResponse} from "@nextjs-shared/shared";
import {errorResponse, successResponse} from "@nextjs-shared/shared";
import {sanitize, type Filters} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import Permissions from "@/config/permissions";
import type {RouteConfigModel} from "@/models/core/routeConfigModes";
import type {ResOfManageTeamFormData} from "@/custom_models/admin/team/teamModels";
import {formatTeamData} from "@/custom_services/admin/teamManagement/formatTeamData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/team-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_TEAM.key,
        Permissions.UPDATE_TEAM.key,
        Permissions.READ_TEAM.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp = request.nextUrl.searchParams;
    const raw = {teamId: sp.get("teamId")};
    const filters: Filters<typeof raw> = {teamId: ["toGoodUUID"]};
    const sanitized = sanitize(raw, filters);
    return requestHandlerFun(request, sanitized);
}, apiConfig);

const requestHandlerFun = withErrorHandling(async (_req: NextRequest, data: {
    teamId?: string | null
}): Promise<ServerResponse<ResOfManageTeamFormData>> => {
    const {t} = await getTranslations();
    try {
        const payload = await formatTeamData({teamId: data.teamId ?? null});
        return new ServerResponse(successResponse<ResOfManageTeamFormData>({data: payload}), 200);
    } catch {
        return new ServerResponse(
            errorResponse({title: t("unexpectedError"), message: t("failedToPrepareResponse")}),
            500
        );
    }
});
