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
    ManagePostCategoryData,
    ResOfManagePostCategoryFormData,
} from "@/custom_models/admin/postCategory/postCategoryModels";
import {fullValidationSchema} from "@/custom_validations/noValidation.server";
import {formatPostCategoryData} from "@/custom_services/admin/postCategoryManagement/formatPostCategoryData";
import prisma from "@/custom_utils/prisma";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/post-category-management/data",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_POST_CATEGORY.key,
        Permissions.UPDATE_POST_CATEGORY.key,
        Permissions.READ_POST_CATEGORY.key,
    ],
};

export const GET = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    const sp: URLSearchParams = request.nextUrl.searchParams;
    const categoryId: string = sp.get("categoryId") ?? "";

    const data: Partial<ManagePostCategoryData> = {categoryId};

    // Sanitize
    const filters: Filters<ManagePostCategoryData> = {
        categoryId: ["toGoodUUID"],
    };
    const sanitizedData = sanitize<Partial<ManagePostCategoryData>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (_request: NextRequest, sanitizedData: Partial<ManagePostCategoryData>): Promise<ServerResponse<ResOfManagePostCategoryFormData>> => {
        const {t} = await getTranslations();

        const categoryId: string | null = sanitizedData.categoryId?.trim?.() ?? null;

        if (categoryId) {
            const exists = await prisma.postCategory.findUnique({
                where: {id: categoryId},
                select: {id: true},
            });
            if (!exists) {
                return new ServerResponse(
                    errorResponse({
                        title: t("notFound"),
                        message: t("postCategoryNotFound"),
                    }),
                    404,
                );
            }
        }

        const data: ResOfManagePostCategoryFormData = await formatPostCategoryData({categoryId});
        return new ServerResponse(successResponse<ResOfManagePostCategoryFormData>({data}), 200);
    },
);
