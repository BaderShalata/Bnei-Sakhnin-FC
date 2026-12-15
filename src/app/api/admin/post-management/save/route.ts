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
    SavePostRequestModel,
    PostListInTableModel,
} from "@/custom_models/admin/post/postModels";
import PostQueries, {PostWithRelations} from "@/db/queries/PostQueries";
import {fullValidationSchema} from "@/custom_validations/admin/postManagement/savePostValidation.server";
import {postToListInTableRow} from "@/custom_services/admin/postManagement/formatTableData";
import {getUserFromRequest} from "@/custom_services/user/userServices";
import type {UserModel} from "@nextjs-shared/shared";
import {signalAppBackend} from "@/custom_services/appSignal";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const apiConfig: RouteConfigModel = {
    apiUrl: "/api/admin/post-management/save",
    requiresAuth: true,
    requiredPermission: [
        Permissions.CREATE_POST.key,
        Permissions.UPDATE_POST.key,
    ],
};

export const POST = withAll(async (request: NextRequest): Promise<ServerResponse> => {
    let data = await request.json();
    if (typeof data !== "object" || !data) data = {};

    // Sanitize (dates are kept as strings; parsed in the queries layer)
    const filters: Filters<SavePostRequestModel> = {
        postId: ["toGoodUUID"],

        type: ["toGoodString"],
        status: ["toGoodString"],
        visibility: ["toGoodString"],

        isFeatured: ["toGoodBoolean"],
        // pinnedOrder left as-is; parsed to int in queries

        title: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        summary: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        content: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        slug: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        slugKey: ["toGoodString"],

        heroImageMediaId: ["toGoodUUID"],
        heroImageUrl: ["toGoodString"],

        authorUserId: ["toGoodUUID"],
        authorName: ["toGoodString"],

        sourceName: ["toGoodString"],
        sourceUrl: ["toGoodString"],

        metaTitle: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],
        metaDescription: ["toGoodMultiLingualObject", "keysToValidLocaleCode"],

        publishedAt: ["toGoodString"],
        scheduledAt: ["toGoodString"],

        categoryId: ["toGoodUUID"],

        matchId: ["toGoodUUID"],
    };
    const sanitizedData: Partial<SavePostRequestModel> =
        sanitize<Partial<SavePostRequestModel>>(data, filters);

    return handlePostRequest(request, sanitizedData, fullValidationSchema, requestHandlerFun);
}, apiConfig);

const requestHandlerFun = withErrorHandling(
    async (request: NextRequest, sanitizedData: Partial<SavePostRequestModel>): Promise<ServerResponse<PostListInTableModel>> => {
        const {iso3Locale, t} = await getTranslations();

        const authUser: UserModel | null = await getUserFromRequest(request);
        const createdByUserId: string | null = authUser?.id ?? null;

        const saved: PostWithRelations | null = await new PostQueries().savePost(
            {
                postId: sanitizedData.postId,

                type: sanitizedData.type ?? "NEWS",
                status: sanitizedData.status ?? "DRAFT",
                visibility: sanitizedData.visibility ?? "PUBLIC",

                isFeatured: Boolean(sanitizedData.isFeatured),
                pinnedOrder: sanitizedData.pinnedOrder ?? null,

                title: sanitizedData.title ?? {},
                summary: sanitizedData.summary ?? {},
                content: sanitizedData.content ?? {},
                slug: sanitizedData.slug ?? {},

                slugKey: sanitizedData.slugKey ?? null,

                heroImageMediaId: sanitizedData.heroImageMediaId ?? null,
                heroImageUrl: sanitizedData.heroImageUrl ?? null,

                authorUserId: sanitizedData.authorUserId ?? null,
                authorName: sanitizedData.authorName ?? null,

                sourceName: sanitizedData.sourceName ?? null,
                sourceUrl: sanitizedData.sourceUrl ?? null,

                metaTitle: sanitizedData.metaTitle ?? {},
                metaDescription: sanitizedData.metaDescription ?? {},

                publishedAt: sanitizedData.publishedAt ?? null,
                scheduledAt: sanitizedData.scheduledAt ?? null,

                categoryId: sanitizedData.categoryId ?? null,

                matchId: sanitizedData.matchId ?? null,
            },
            createdByUserId,
        );
        if (saved) await signalAppBackend("posts");

        const row: PostListInTableModel | null = saved ? await postToListInTableRow({
            post: saved,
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

        return new ServerResponse(successResponse<PostListInTableModel>({data: row}), 200);
    },
);
