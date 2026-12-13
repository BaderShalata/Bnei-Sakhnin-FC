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
    SavePostCategoryRequestModel,
    PostCategoryListInTableModel,
} from "@/custom_models/admin/postCategory/postCategoryModels";
import PostCategoryQueries, {PostCategoryWithRelations} from "@/db/queries/PostCategoryQueries";
import {
    fullValidationSchema
} from "@/custom_validations/admin/postCategoryManagement/savePostCategoryValidation.server";
import {postCategoryToListInTableRow} from "@/custom_services/admin/postCategoryManagement/formatTableData";
import type {UserModel} from "@nextjs-shared/shared";
import {getUserFromRequest} from "@/custom_services/user/userServices";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/post-category-management/save",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_POST_CATEGORY.key,
        Permissions.UPDATE_POST_CATEGORY.key,
    ],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    // Sanitize
    const filters: Filters<SavePostCategoryRequestModel> = {
        categoryId: ["toGoodUUID"],
        key: ["toGoodString"],
        name: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        description: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
    };
    const sanitizedData: Partial<SavePostCategoryRequestModel> =
        sanitize<Partial<SavePostCategoryRequestModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (request: NextRequest, sanitizedData: Partial<SavePostCategoryRequestModel>): Promise<ServerResponse<PostCategoryListInTableModel>> => {
        const {iso3Locale, t} = await getTranslations();

        // Obtain current user id from request/session. Adjust this to your auth system.
        const authUser: UserModel | null = await getUserFromRequest(request);

        // Save via queries layer
        const saved: PostCategoryWithRelations | null = await new PostCategoryQueries().savePostCategory(
            {
                categoryId: sanitizedData.categoryId,
                key: sanitizedData.key ?? "",
                name: sanitizedData.name ?? {},
                description: sanitizedData.description ?? {},
            },
            authUser?.id
        );

        // Transform to a single table row
        const row: PostCategoryListInTableModel | null = saved ? await postCategoryToListInTableRow({
            category: saved,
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

        return new ServerResponse(successResponse<PostCategoryListInTableModel>({data: row}), 200);
    },
);
