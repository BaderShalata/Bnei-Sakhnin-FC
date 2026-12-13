import type {PaginationModel, SelectOptionModel} from "@nextjs-shared/shared";
import {MediaFileViewModel} from "@nextjs-shared/shared";
import type {RowMeta} from "@nextjs-shared/shared";
import {FormDataResponseModel} from "@nextjs-shared/shared";
import {UserWithRelations} from "@/db/queries/UserQueries";
import type {PaginationRequestModel} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";

export interface UserListModel {
    userId: string;
    personalPhoto?: MediaFileViewModel | null;
    personalName: string | null;
    email: string;
    mobileNumber: string;
}

export interface UserListInTableModel extends UserListModel, RowMeta<string, UserListInTableModel> {
}

export interface ManageUserData {
    userId?: string | null;
}

export interface SaveUserRequestModel {
    userId?: string;
    firstName: MultiLangValue;
    lastName: MultiLangValue;
    email: string;
    mobileNumber: string;
    newPassword: string | null | undefined;
    whatsAppNumber: string;
    profilePicture: string | null | undefined;
    userRoles: string[];
    userPermissions: string[];
}

export interface FiltersOfUsersListModel {
    status?: string;
    userRole?: string;
    name?: string;
    email?: string;
    mobileNumber?: string;
}

export interface ManageUserResponseModel {
    userId: string;
    selectedRoles: SelectOptionModel[];
    selectedPermissions: SelectOptionModel[];
    personalPhoto?: MediaFileViewModel;
    firstName: MultiLangValue;
    lastName: MultiLangValue;
    email: string;
    mobileNumber: string;
    whatsAppNumber: string;
    newPassword: string | null | undefined;
}

export interface ManageUserLookupsResponseModel {
    rolesList: PaginationModel;
    permissionsList: PaginationModel;
}

export type ResOfManageUserFormData = FormDataResponseModel<ManageUserLookupsResponseModel, ManageUserResponseModel>;

export interface LoadFormFilterUsersResponseModel {
    selectedRole?: SelectOptionModel | null;
    name?: string | null;
    email?: string | null;
    mobileNumber?: string | null;
}

export interface FilterUsersFormLookupsModel {
    rolesList: PaginationModel;
}

export type ResOfFilterUsersFormData = FormDataResponseModel<FilterUsersFormLookupsModel, LoadFormFilterUsersResponseModel>;

export type GetAllUsersResult = {
    data: UserWithRelations[];
    totalCount: number | null;
};

export type GetAllUsersParams = {
    pagination?: PaginationRequestModel;
    withTotalCounts?: boolean;
};