import type {UserModel} from "@nextjs-shared/shared";
export interface CookieResponseOptions {
    token: string;
    refreshToken?: string;
    status?: number;
    user?: UserModel | null;
}
