import type {MultiLangValue} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import type {FormDataResponseModel} from "@nextjs-shared/shared";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
/* List models */
export interface StadiumListModel {
    stadiumId: string;
    nameText: string | null;
    externalNumericId: number | null;
    mongoObjectId: string | null;
    teamsCount: number;
    matchesCount: number;
    createdAt: string;
    updatedAt?: string | null;
}

export interface StadiumListInTableModel
    extends StadiumListModel,
        RowMeta<string, StadiumListInTableModel> {
}

/* Manage form models */
export interface ManageStadiumData {
    stadiumId?: string | null;
}

export interface SaveStadiumRequestModel {
    stadiumId?: string;
    name: MultiLangValue;
}

export interface ManageStadiumResponseModel {
    stadiumId: string;
    name: MultiLangValue;
    externalNumericId: number | null;
    mongoObjectId: string | null;
    createdAt: string | null;
    updatedAt: string | null;
}

export type ManageStadiumLookupsResponseModel = Record<never, never>;

export type ResOfManageStadiumFormData = FormDataResponseModel<
    ManageStadiumLookupsResponseModel,
    ManageStadiumResponseModel
>;

/* Filters (optional) */
export interface FiltersOfStadiumsListModel {
    externalNumericId?: number;
    mongoObjectId?: string;
    name?: string;
}

/* Fetch contracts */
export type GetAllStadiumsResult<T = unknown> = {
    data: T[];
    totalCount: number | null;
};

export type GetAllStadiumsParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};
