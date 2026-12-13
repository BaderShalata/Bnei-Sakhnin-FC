import type {UserModel} from "@nextjs-shared/shared";
export interface SignInResponseModels {
    user: UserModel;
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
