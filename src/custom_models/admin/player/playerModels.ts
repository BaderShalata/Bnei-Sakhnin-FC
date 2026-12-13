import type {PaginationModel, MediaFileViewModel} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type { RowMeta} from "@nextjs-shared/shared";
import type { FormDataResponseModel } from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import {
    ContentStatusModel,
    VisibilityModel,
    PlayerRoleModel,
    PlayerPositionModel,
    PreferredFootModel,
} from "@/config/dbEnumMaperConfig";

/* ============================= List models ============================= */
export interface PlayerListModel {
    playerId: string;
    nameText: string | null;
    role?: PlayerRoleModel | string | null;
    positionPrimary?: PlayerPositionModel | string | null;
    shirtNumber?: number | null;
    preferredFoot?: PreferredFootModel | string | null;
    nationalityName?: string | null;
    status: ContentStatusModel | string;
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    publishedAt?: string | null; // ISO
}

export interface PlayerListInTableModel
    extends PlayerListModel,
        RowMeta<string, PlayerListInTableModel> {}

/* ============================ Manage models ============================ */
export interface ManagePlayerData {
    playerId?: string | null;
}

export interface SavePlayerRequestModel {
    playerId?: string;

    // i18n
    name: MultiLangValue;
    slug: MultiLangValue;
    slugKey?: string | null;

    // Bio
    biography: MultiLangValue;

    // Media
    profileImageMediaId?: string | null;
    profileImageUrl?: string | null;

    // Football
    role?: PlayerRoleModel | string | null;
    positionPrimary?: PlayerPositionModel | string | null;
    positionSecondary?: PlayerPositionModel | string | null;
    shirtNumber?: string | number | null;
    preferredFoot?: PreferredFootModel | string | null;

    // Personal
    dateOfBirth?: string | null; // ISO
    heightCm?: string | number | null;
    weightKg?: string | number | null;

    // Nationality
    nationalityCountryId?: string | null;

    // Membership timeline
    joinedAt?: string | null; // ISO
    leftAt?: string | null;   // ISO

    // Publishing & ordering
    status: ContentStatusModel | string;
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    pinnedOrder?: number | null;
    publishedAt?: string | null; // ISO
}

export interface ManagePlayerResponseModel {
    playerId: string;

    name: MultiLangValue;
    slug: MultiLangValue;
    slugKey?: string | null;

    biography: MultiLangValue;

    profileImage?: MediaFileViewModel;
    profileImageMediaId?: string | null;
    profileImageUrl?: string | null;

    role?: PlayerRoleModel | string | null;
    positionPrimary?: PlayerPositionModel | string | null;
    positionSecondary?: PlayerPositionModel | string | null;
    shirtNumber?: number | null;
    preferredFoot?: PreferredFootModel | string | null;

    dateOfBirth?: string | null;
    heightCm?: number | null;
    weightKg?: number | null;

    nationalityCountryId?: string | null;

    joinedAt?: string | null;
    leftAt?: string | null;

    status: ContentStatusModel | string;
    visibility: VisibilityModel | string;
    isFeatured: boolean;
    pinnedOrder?: number | null;
    publishedAt?: string | null;
}

export interface ManagePlayerLookupsResponseModel {
    rolesList: PaginationModel;
    positionsList: PaginationModel;
    preferredFeetList: PaginationModel;
    statusesList: PaginationModel;
    visibilitiesList: PaginationModel;
    countriesList: PaginationModel;
}

export type ResOfManagePlayerFormData = FormDataResponseModel<
    ManagePlayerLookupsResponseModel,
    ManagePlayerResponseModel
>;

/* =============================== Filters =============================== */
export interface FiltersOfPlayersListModel {
    generalSearch?: string;
    role?: string;
    positionPrimary?: string;
    preferredFoot?: string;
    nationalityCountryId?: string;
    status?: string;
    visibility?: string;
    isFeatured?: string; // "active" | "inactive"
}

/* ============================== Contracts ============================= */
export type GetAllPlayersResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllPlayersParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
