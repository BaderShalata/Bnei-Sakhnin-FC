import type {PaginationModel, MediaFileViewModel} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {VisibilityModel, HighlightVideoSourceModel} from "@/config/dbEnumMaperConfig";

/* ============================= List models ============================= */
export interface MatchHighlightListModel {
    highlightId: string;
    titleText: string | null;
    highlightText?: string | null;
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    videoSource: HighlightVideoSourceModel | string;
    eventDate?: string | null;    // ISO
    publishedAt?: string | null;  // ISO
    durationSeconds?: number | null;
    viewsCount: number;
}

export interface MatchHighlightListInTableModel
    extends MatchHighlightListModel,
        RowMeta<string, MatchHighlightListInTableModel> {
}

/* ============================ Manage models ============================ */
export interface ManageMatchHighlightData {
    highlightId?: string | null;
}

export interface SaveMatchHighlightRequestModel {
    highlightId?: string;

    // i18n
    title: MultiLangValue;
    highlight: MultiLangValue;
    slug: MultiLangValue;

    // slugKey
    slugKey?: string | null;

    // Status & visibility
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    pinnedOrder?: number | null;

    // Media
    coverMediaId?: string | null;

    // Video
    videoSource: HighlightVideoSourceModel | string;
    youtubeUrl?: string | null;
    facebookUrl?: string | null;
    categoryId?: string | null;
    videoMediaId?: string | null;

    // Timing & analytics
    eventDate?: string | null;      // ISO
    publishedAt?: string | null;    // ISO
    durationSeconds?: string | number | null;

    // Optional link to Post
    postId?: string | null;
}

export interface ManageMatchHighlightResponseModel {
    highlightId: string;

    // i18n
    title: MultiLangValue;
    highlight: MultiLangValue;
    slug: MultiLangValue;

    slugKey?: string | null;

    // Status & visibility
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    pinnedOrder?: number | null;

    // Media (response: VM للمعاينة)
    coverMedia?: MediaFileViewModel;
    coverMediaId?: string | null;

    // Video
    videoSource: HighlightVideoSourceModel | string;
    youtubeUrl?: string | null;
    facebookUrl?: string | null;
    categoryId?: string | null;
    videoMediaId?: string | null;

    // Timing
    eventDate?: string | null;
    publishedAt?: string | null;
    durationSeconds?: number | null;

    // Analytics
    viewsCount?: number;

    // Linkage
    postId?: string | null;
}

export interface ManageMatchHighlightLookupsResponseModel {
    videoSourcesList: PaginationModel;
    visibilitiesList: PaginationModel;
    categories: {id:string;name:Record<string,string>}[];
}

export type ResOfManageMatchHighlightFormData = FormDataResponseModel<
    ManageMatchHighlightLookupsResponseModel,
    ManageMatchHighlightResponseModel
>;

/* =============================== Filters =============================== */

export interface FiltersOfMatchHighlightListModel {
    generalSearch?: string;
    visibility?: string;
    isFeatured?: string; // "active" | "inactive"
    videoSource?: string;
}

/* ============================== Contracts ============================= */
export type GetAllMatchHighlightsResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllMatchHighlightsParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
