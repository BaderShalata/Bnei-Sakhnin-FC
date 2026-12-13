export const BASE_URL: string = process.env.NEXT_PUBLIC_BASE_URL || "/";
export const BASE_BACKEND_API = (() => {
    const url = process.env.NEXT_PUBLIC_BASE_BACKEND_API;
    if (!url)
        throw new Error(
            "NEXT_PUBLIC_BASE_BACKEND_API is not defined in .env.local"
        );
    return url;
})();

export const FAVORITE_DARK_THEME_KEY = "favoriteDarkThemeXe1Clu";
export const COOKIE_LOCALE_KEY = "preferredLocaleXe1Clu";
export const JWT_ALGORITHM: string | null = process.env.JWT_ALGORITHM ?? null;
export const JWT_SECRET: string | null = process.env.JWT_SECRET ?? null;
export const JWT_ACCESS_TOKEN_EXPIRATION_TIME_HOURS: number = Number(process.env.JWT_ACCESS_TOKEN_EXPIRATION_TIME_HOURS) ?? 1;
export const JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS: number = Number(process.env.JWT_REFRESH_TOKEN_EXPIRATION_TIME_DAYS) ?? 90;
export const JWT_NAME = 'atX3f26aa2';
export const JWT_PASSWORD_NAME = 'rtX3f26aa2'

export enum ErrorCodes {
    DX10001 = 'DX10001',
    DX10002 = 'DX10002',
    DX10003 = 'DX10003',
    DX10004 = 'DX10004',
    DX10005 = 'DX10005',
    DX10006 = 'DX10006',
}
