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
    ManagePostData,
    ResOfManagePostFormData,
} from "@/custom_models/admin/post/postModels";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {formatPostData} from "@/custom_services/admin/postManagement/formatPostData";
import prisma from "@/custom_utils/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/post-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_POST.key,
        Permissions.UPDATE_POST.key,
        Permissions.READ_POST.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const postId: string = sp.get("postId") ?? "";

    const data: Partial<ManagePostData> = {postId};

    // Sanitize
    const filters: Filters<ManagePostData> = {
        postId: ["toGoodUUID"],
    };
    const sanitizedData = sanitize<Partial<ManagePostData>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<ManagePostData>): Promise<ServerResponse<ResOfManagePostFormData>> => {
        const {t} = await getTranslations();

        const postId: string | null = sanitizedData.postId?.trim?.() ?? null;

        if (postId) {
            const exists = await prisma.post.findUnique({
                where: {id: postId},
                select: {id: true},
            });
            if (!exists) {
                return new ServerResponse(
                    errorResponse({
                        title: t("notFound"),
                        message: t("postNotFound"),
                    }),
                    404,
                );
            }
        }

        const data: ResOfManagePostFormData = await formatPostData({postId});
        return new ServerResponse(successResponse<ResOfManagePostFormData>({data}), 200);
    },
);
