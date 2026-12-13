import type {MultiLangValue} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
/* ========================================================================== */
/* List view models (PostCategory)                                            */

/* ========================================================================== */

export interface PostCategoryListModel {
    categoryId: string;
    key: string;
    nameText: string | null;        // Localized string resolved for UI
    descriptionText: string | null; // Localized string resolved for UI
    postsCount: number;
}

export interface PostCategoryListInTableModel
    extends PostCategoryListModel,
        RowMeta<string, PostCategoryListInTableModel> {
}

/* ========================================================================== */
/* Manage form models (PostCategory)                                          */

/* ========================================================================== */

export interface ManagePostCategoryData {
    categoryId?: string | null;
}

export interface SavePostCategoryRequestModel {
    categoryId?: string;
    key: string;             // unique
    name: MultiLangValue;    // multi-lang JSON
    description: MultiLangValue;
}

export interface ManagePostCategoryResponseModel {
    categoryId: string;
    key: string;
    name: MultiLangValue;
    description: MultiLangValue;
}

export type ManagePostCategoryLookupsResponseModel = Record<never, never>;

export type ResOfManagePostCategoryFormData = FormDataResponseModel<
    ManagePostCategoryLookupsResponseModel,
    ManagePostCategoryResponseModel
>;

/* ========================================================================== */
/* Filters                                                                     */

/* ========================================================================== */

export interface FiltersOfPostCategoriesListModel {
    key?: string;
    name?: string;
}

/* ========================================================================== */
/* Fetch contracts                                                             */
/* ========================================================================== */

export type GetAllPostCategoriesResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllPostCategoriesParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
