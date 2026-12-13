import type {PaginationModel, SelectOptionModel, MediaFileViewModel} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
/* -------------------------------------------------------------------------- */
/* Slide action type (align with your Prisma enum)                             */
/* -------------------------------------------------------------------------- */
// Extend this union if you add more options in Prisma
export type SlideActionTypeModel = "NONE" | "POST" | "URL";

/* -------------------------------------------------------------------------- */
/* List view models (Slides)                                                   */

/* -------------------------------------------------------------------------- */

export interface SlideListModel {
    slideId: string;
    sliderId: string;
    sliderKey: string;

    image?: MediaFileViewModel | null; // Prefer preview-ready media VM
    imageUrl?: string | null;          // Fallback when using direct URL

    titleText: string | null;          // Localized string resolved for UI
    highlightText: string | null;      // Localized string resolved for UI

    sortOrder: number;
    isActive: boolean;

    visibleFrom?: string | null;       // ISO 8601
    visibleTo?: string | null;         // ISO 8601
    throughDate?: string | null;       // ISO 8601

    actionType: SlideActionTypeModel;
    postTitle?: string | null;
    href?: string | null;
    openInNewTab: boolean;
}

export interface SlideListInTableModel
    extends SlideListModel,
        RowMeta<string, SlideListInTableModel> {
}

/* -------------------------------------------------------------------------- */
/* Manage form models (Slides)                                                 */
/* -------------------------------------------------------------------------- */

// Params used to open the manage form (edit/create)
export interface ManageSlideData {
    homeDesign?: boolean; // Admin presentation only; not persisted.
    sliderId?: string | null;  // When creating under a specific slider
    slideId?: string | null;   // Present when editing an existing slide
}

// Payload sent to save/create a slide
export interface SaveSlideRequestModel {
    slideId?: string;

    sliderId: string;

    sortOrder: number;
    isActive: boolean;

    visibleFrom?: string | null | undefined;
    visibleTo?: string | null | undefined;

    // Image source (pick one)
    imageMediaId?: string | null | undefined;
    imageUrl?: string | null | undefined;

    // Multi-lang content
    title: MultiLangValue;
    highlight: MultiLangValue;
    actionLabel: MultiLangValue;

    // Action
    actionType: SlideActionTypeModel;
    postId?: string | null | undefined;
    href?: string | null | undefined;
    openInNewTab: boolean;

    throughDate?: string | null | undefined;
}

// Data returned to populate the manage form (editing/initial state)
export interface ManageSlideResponseModel {
    slideId: string;
    sliderId: string;

    image?: MediaFileViewModel; // UI-ready preview (if media-based)
    imageUrl?: string | null;

    title: MultiLangValue;
    highlight: MultiLangValue;
    actionLabel: MultiLangValue;

    sortOrder: number;
    isActive: boolean;

    visibleFrom?: string | null;
    visibleTo?: string | null;

    actionType: SlideActionTypeModel;
    postId?: string | null;
    href?: string | null;
    openInNewTab: boolean;

    throughDate?: string | null;
}

// Lookups required by the manage form
export interface ManageSlideLookupsResponseModel {
    slidersList: PaginationModel;     // SelectOptionModel items for sliders
    postsList: PaginationModel;       // SelectOptionModel items for posts
    actionTypesList: PaginationModel; // SelectOptionModel items for action types
}

// FormData wrapper (lookups + data)
export type ResOfManageSlideFormData = FormDataResponseModel<
    ManageSlideLookupsResponseModel,
    ManageSlideResponseModel
>;

/* -------------------------------------------------------------------------- */
/* Filter form models (Slides list filters)                                    */

/* -------------------------------------------------------------------------- */

export interface LoadFormFilterSlidesResponseModel {
    selectedSlider?: SelectOptionModel | null;
    selectedActionType?: SelectOptionModel | null;

    title?: string | null;
    href?: string | null;

    dateFrom?: string | null; // ISO 8601
    dateTo?: string | null;   // ISO 8601
}

export interface FilterSlidesFormLookupsModel {
    slidersList: PaginationModel;
    actionTypesList: PaginationModel;
}

export type ResOfFilterSlidesFormData = FormDataResponseModel<
    FilterSlidesFormLookupsModel,
    LoadFormFilterSlidesResponseModel
>;

// Server-side filter DTO (for list endpoint)
export interface FiltersOfSlidesListModel {
    sliderId?: string;
    status?: string; // e.g. "active" | "inactive"
    actionType?: SlideActionTypeModel | string;

    title?: string;
    href?: string;

    dateFrom?: string; // ISO 8601
    dateTo?: string;   // ISO 8601

    postId?: string;
}

/* -------------------------------------------------------------------------- */
/* Fetch contracts (Slides)                                                    */
/* -------------------------------------------------------------------------- */

// Generic-friendly result shape (T defaults to unknown to avoid `any`)
export type GetAllSlidesResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllSlidesParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};

/* ========================================================================== */
/* Optional: Slider (parent entity) admin models (same style, lightweight)     */

/* ========================================================================== */

export interface SliderListModel {
    sliderId: string;
    key: string;
    nameText: string | null; // Localized string resolved for UI
    isActive: boolean;
    slidesCount: number;
}

export interface SliderListInTableModel
    extends SliderListModel,
        RowMeta<string, SliderListInTableModel> {
}

export interface ManageSliderData {
    sliderId?: string | null;
}

export interface SaveSliderRequestModel {
    sliderId?: string;
    key: string;            // unique
    name: MultiLangValue;   // multi-lang JSON
    isActive: boolean;
}

export interface ManageSliderResponseModel {
    sliderId: string;
    key: string;
    name: MultiLangValue;
    isActive: boolean;
}

// Empty for now, kept for parity with your form contract
export type ManageSliderLookupsResponseModel = Record<never, never>;

// Stays the same:
export type ResOfManageSliderFormData = FormDataResponseModel<
    ManageSliderLookupsResponseModel,
    ManageSliderResponseModel
>;

export interface FiltersOfSlidersListModel {
    status?: string;
    key?: string;
    name?: string;
}

export type GetAllSlidersResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllSlidersParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
