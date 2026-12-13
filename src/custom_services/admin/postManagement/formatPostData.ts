import type {ResOfManagePostFormData, ManagePostResponseModel, ManagePostLookupsResponseModel, } from "@/custom_models/admin/post/postModels";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import {parseToMultiLangValue} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import {generateEmptyMultiLangValueFromLanguages} from "@nextjs-shared/shared";
import PostQueries, {PostWithRelations} from "@/db/queries/PostQueries";
import MediaQueries from "@/db/queries/MediaQueries";
import PostCategoryQueries, {
    type GetAllPostCategoriesResult,
    PostCategoryWithRelations
} from "@/db/queries/PostCategoryQueries";
import MatchQueries from "@/db/queries/MatchQueries";
import {
    POST_TYPES,
    POST_TYPE_LABELS,
    CONTENT_STATUSES,
    CONTENT_STATUS_LABELS,
    VISIBILITIES,
    VISIBILITY_LABELS,
} from "@/config/dbEnumMaperConfig";
import {
    toIsoOrNull,
    toStaticSelectPagination,
} from "@nextjs-shared/shared";

/* ----------------------- helpers to shape the payload ---------------------- */
function emptyManagePostResponse(postId: string | null): ManagePostResponseModel {
    return {
        postId: postId ?? "",
        type: "NEWS",
        status: "DRAFT",
        visibility: "PUBLIC",
        isFeatured: false,
        pinnedOrder: null,
        title: generateEmptyMultiLangValueFromLanguages(languages),
        summary: generateEmptyMultiLangValueFromLanguages(languages),
        content: generateEmptyMultiLangValueFromLanguages(languages),
        slug: generateEmptyMultiLangValueFromLanguages(languages),
        slugKey: "",
        heroImage: undefined,
        heroImageMediaId: null,
        heroImageUrl: "",
        authorUserId: null,
        authorName: "",
        sourceName: "",
        sourceUrl: "",
        metaTitle: generateEmptyMultiLangValueFromLanguages(languages),
        metaDescription: generateEmptyMultiLangValueFromLanguages(languages),
        publishedAt: null,
        scheduledAt: null,
        categoryId: null,
        viewsCount: 0,
        readingTimeMin: null,
        matchId: null,
    };
}

function mapPostToManageModel(post: PostWithRelations): ManagePostResponseModel {
    const title: MultiLangValue = parseToMultiLangValue(post.title);
    const summary: MultiLangValue = parseToMultiLangValue(post.summary);
    const content: MultiLangValue = parseToMultiLangValue(post.content);
    const slug: MultiLangValue = parseToMultiLangValue(post.slug);
    const metaTitle: MultiLangValue = parseToMultiLangValue(post.metaTitle);
    const metaDescription: MultiLangValue = parseToMultiLangValue(post.metaDescription);

    return {
        postId: post.id,
        type: (post.type as unknown) as string,
        status: (post.status as unknown) as string,
        visibility: (post.visibility as unknown) as string,
        isFeatured: post.isFeatured,
        pinnedOrder: post.pinnedOrder ?? null,
        title,
        summary,
        content,
        slug,
        slugKey: post.slugKey ?? "",
        heroImage: undefined,
        heroImageMediaId: post.heroImageMediaId ?? null,
        heroImageUrl: post.heroImageUrl ?? "",
        authorUserId: post.authorUserId ?? null,
        authorName: post.authorName ?? "",
        sourceName: post.sourceName ?? "",
        sourceUrl: post.sourceUrl ?? "",
        metaTitle,
        metaDescription,
        publishedAt: toIsoOrNull(post.publishedAt),
        scheduledAt: toIsoOrNull(post.scheduledAt),
        categoryId: post.categoryId ?? null,
        viewsCount: post.viewsCount ?? 0,
        readingTimeMin: (post.readingTimeMin ?? null) as number | null,
        matchId: (post as unknown as { matchId?: string | null }).matchId ?? null,
    };
}

/* ---------------------------------- main ---------------------------------- */
export const formatPostData = async (
    {
        postId,
    }: {
        postId: string | null;
    }): Promise<ResOfManagePostFormData> => {
    // Static lookups
    const postTypesList: ManagePostLookupsResponseModel["postTypesList"] =
        toStaticSelectPagination(POST_TYPES, POST_TYPE_LABELS);
    const postStatusesList: ManagePostLookupsResponseModel["postStatusesList"] =
        toStaticSelectPagination(CONTENT_STATUSES, CONTENT_STATUS_LABELS);
    const postVisibilitiesList: ManagePostLookupsResponseModel["postVisibilitiesList"] =
        toStaticSelectPagination(VISIBILITIES, VISIBILITY_LABELS);

    // Categories lookup (via queries)
    const postCategoryQ = new PostCategoryQueries();
    const result: GetAllPostCategoriesResult<PostCategoryWithRelations> | null = await postCategoryQ.getAllPostCategories({
        pagination: {
            page: 1,
            pageSize: 1000,
            sorts: [{field: "createdAt", operation: "desc"}],
        },
    });

    const categoriesData: SelectOptionModel[] = result ? result.data.map((c) => ({
        id: c.id,
        name: parseToMultiLangValue(c.name),
        searchTexts: [c.key],
    })) : [];

    const categoriesList: ManagePostLookupsResponseModel["categoriesList"] = {
        data: categoriesData,
        pagination: {
            getMorePath: null,
            page: 1,
            pageSize: categoriesData.length || 1,
            totalCount: categoriesData.length,
            sorts: [],
            sortableFields: [],
            filters: [],
        },
    };

    // Form data
    let model: ManagePostResponseModel;
    if (!postId) {
        model = emptyManagePostResponse(null);
    } else {
        const post: PostWithRelations | null = await new PostQueries().getPostById(postId);
        model = post ? mapPostToManageModel(post) : emptyManagePostResponse(postId);

        // Hero image (via MediaQueries)
        if (model.heroImageMediaId) {
            const mediaQ = new MediaQueries();
            const media = await mediaQ.findMediaById(model.heroImageMediaId);
            if (media) {
                model.heroImage = mediaQ.generateMediaFileViewModel(media) as MediaFileViewModel;
            }
        }
    }

    // Matches lookup: initial page for ComboBox, unified with /api/admin/matches/lookup
    const matchQueries = new MatchQueries();
    const matchesLookup = await matchQueries.lookupMatchesForSelect({
        byId: null,
        q: null,
        page: 1,
        pageSize: 10,
        dateFrom: null,
        dateTo: null,
    });

    const matchesList: ManagePostLookupsResponseModel["matchesList"] = {
        data: [...matchesLookup.data],
        pagination: {
            getMorePath: "/api/admin/matches/lookup",
            page: matchesLookup.page,
            pageSize: matchesLookup.pageSize,
            totalCount: matchesLookup.totalCount,
            sorts: [],
            sortableFields: [],
            filters: [],
        },
    };

    const lookups: ManagePostLookupsResponseModel = {
        postTypesList,
        postStatusesList,
        postVisibilitiesList,
        categoriesList,
        matchesList,
    };

    return {
        lookups,
        formData: model,
    };
};

