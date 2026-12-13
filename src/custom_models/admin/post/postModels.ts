import type {PaginationModel, MediaFileViewModel} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {ContentStatusModel, PostTypeModel, VisibilityModel} from "@/config/dbEnumMaperConfig";
import type {MultiLangValue} from "@nextjs-shared/shared";

/* ============================= List models ============================= */
export interface PostListModel {
    postId: string;
    titleText: string | null;
    type: PostTypeModel | string;
    status: ContentStatusModel | string;
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    publishedAt?: string | null; // ISO
    categoryName?: string | null;
    viewsCount: number;
}

export interface PostListInTableModel
    extends PostListModel,
        RowMeta<string, PostListInTableModel> {
}

/* ============================ Manage models ============================ */

export interface ManagePostData {
    postId?: string | null;
}

export interface SavePostRequestModel {
    postId?: string;

    type: PostTypeModel | string;
    status: ContentStatusModel | string;
    visibility: VisibilityModel | string;

    isFeatured: boolean;
    pinnedOrder?: number | null;

    title: MultiLangValue;
    summary: MultiLangValue;
    content: MultiLangValue;
    slug: MultiLangValue;

    slugKey?: string | null;

    // Media (request: send the chosen media id or fallback URL)
    heroImageMediaId?: string | null;
    heroImageUrl?: string | null;

    // Author
    authorUserId?: string | null;
    authorName?: string | null;

    // Source
    sourceName?: string | null;
    sourceUrl?: string | null;

    // SEO
    metaTitle: MultiLangValue;
    metaDescription: MultiLangValue;

    // Timing
    publishedAt?: string | null; // ISO 8601
    scheduledAt?: string | null; // ISO 8601

    // Category
    categoryId?: string | null;

    matchId?: string | null;

    // Analytics (editable reading time)
    readingTimeMin?: string | number | null;
}

export interface ManagePostResponseModel {
    postId: string;

    type: PostTypeModel | string;
    status: ContentStatusModel | string;
    visibility: VisibilityModel | string;

    isFeatured: boolean;
    pinnedOrder?: number | null;

    title: MultiLangValue;
    summary: MultiLangValue;
    content: MultiLangValue;
    slug: MultiLangValue;

    slugKey?: string | null;

    // Media (response: provide VM for dropzone preview)
    heroImage?: MediaFileViewModel;
    heroImageMediaId?: string | null;
    heroImageUrl?: string | null;

    // Author
    authorUserId?: string | null;
    authorName?: string | null;

    // Source
    sourceName?: string | null;
    sourceUrl?: string | null;

    // SEO
    metaTitle: MultiLangValue;
    metaDescription: MultiLangValue;

    // Timing
    publishedAt?: string | null;
    scheduledAt?: string | null;

    // Category
    categoryId?: string | null;

    // NEW: link to a specific Match (nullable)
    matchId: string | null;

    // Analytics
    viewsCount?: number;
    readingTimeMin?: number | null;
}

export interface ManagePostLookupsResponseModel {
    postTypesList: PaginationModel;
    postStatusesList: PaginationModel;
    postVisibilitiesList: PaginationModel;
    categoriesList: PaginationModel;
    matchesList: PaginationModel;
}

export type ResOfManagePostFormData = FormDataResponseModel<
    ManagePostLookupsResponseModel,
    ManagePostResponseModel
>;

/* =============================== Filters =============================== */

export interface FiltersOfPostsListModel {
    generalSearch?: string;
    type?: string;
    status?: string;
    visibility?: string;
    categoryId?: string;
    isFeatured?: string; // "active" | "inactive"
}

/* ============================== Contracts ============================= */

export type GetAllPostsResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllPostsParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
