import type {UserModel} from "@nextjs-shared/shared";
export interface ProcessedPermission {
    key: string;
    forAllRoles?: boolean;
    justForAdmin?: boolean;
}

export interface PermissionModel {
    id: string;
    permissionKey: string;
    name: unknown;
    forAllRoles: boolean;
    justForAdmin: boolean;
}

export interface SignInResponseModels {
    user: UserModel
}

export interface SignUpRequestModels {
    firstName?: string;
    lastName?: string;
    email?: string;
    mobileNumber?: string;
    password?: string;
    termsAndConditions?: boolean;
}

export interface SignInRequestModel {
    username?: string;
    password?: string;
    rememberMe?: boolean;
}

export interface ProcessedPermission {
    key: string;
    forAllRoles?: boolean;
    justForAdmin?: boolean;
}
