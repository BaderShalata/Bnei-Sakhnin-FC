import type {PaginationModel, MediaFileViewModel} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
/* ============================= List models ============================= */
export interface TeamListModel {
    teamId: string;
    nameText: string | null;
    fullNameText?: string | null;
    coachNameText?: string | null;
    currentLeagueName?: string | null;
    homeStadiumName?: string | null;

    primaryColor?: string | null;
    secondaryColor?: string | null;

    createdAt: string | null; // ISO
    updatedAt: string | null; // ISO
}

export interface TeamListInTableModel extends TeamListModel, RowMeta<string, TeamListInTableModel> {
}

/* ============================ Manage models ============================ */
export interface ManageTeamData {
    teamId?: string | null;
}

export interface SaveTeamRequestModel {
    teamId?: string;

    // i18n
    name: MultiLangValue;        // {ara, eng, heb}
    fullName: MultiLangValue;    // {ara, eng, heb}
    sponsorName: MultiLangValue; // {ara, eng, heb}
    coachName: MultiLangValue;   // {ara, eng, heb}

    // Colors (HEX including #)
    primaryColor?: string | null;
    secondaryColor?: string | null;
    goalieColor?: string | null;
    playerColor?: string | null;

    // Media
    logoMediaId?: string | null;
    logoUrl?: string | null;
    coverImgUrl?: string | null;

    // Relations
    homeStadiumId?: string | null;
    currentLeagueId?: string | null;

    // External IDs
    externalNumericId?: string | number | null;
    mongoObjectId?: string | null;
    optaId?: string | null;
}

export interface ManageTeamResponseModel {
    teamId: string;

    name: MultiLangValue;
    fullName: MultiLangValue;
    sponsorName: MultiLangValue;
    coachName: MultiLangValue;

    primaryColor?: string | null;
    secondaryColor?: string | null;
    goalieColor?: string | null;
    playerColor?: string | null;

    logo?: MediaFileViewModel;
    logoMediaId?: string | null;
    logoUrl?: string | null;
    coverImgUrl?: string | null;

    homeStadiumId?: string | null;
    currentLeagueId?: string | null;

    externalNumericId?: number | null;
    mongoObjectId?: string | null;
    optaId?: string | null;
}

export interface ManageTeamLookupsResponseModel {
    leaguesList: PaginationModel;
    stadiumsList: PaginationModel;
}

export type ResOfManageTeamFormData = FormDataResponseModel<
    ManageTeamLookupsResponseModel,
    ManageTeamResponseModel
>;

/* =============================== Filters =============================== */
export interface FiltersOfTeamsListModel {
    generalSearch?: string;           // id | optaId | externalNumericId
    currentLeagueId?: string;
    homeStadiumId?: string;
}

/* ============================== Contracts ============================= */
export type GetAllTeamsResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllTeamsParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
