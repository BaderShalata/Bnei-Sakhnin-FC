import "server-only";

import {BASE_URL, JWT_NAME} from "@/constants";
import {getAppLocale} from "@/custom_utils/appLocale";
import {makeRefreshAccessToken} from "@/custom_utils/fetchUtils/fetchUtilRefresh";
import {createServerFetchUtil} from "@nextjs-shared/shared";
import {cookies} from "next/headers";

const getCookieHeader = async (): Promise<string> => {
    const cookieStore = await cookies();
    return cookieStore.toString();
};

const getAccessTokenFromCookies = async (): Promise<string | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(JWT_NAME)?.value ?? null;
    return token && token.length ? token : null;
};

export const fetchUtil = createServerFetchUtil({
    baseUrl: BASE_URL,
    getLocale: () => getAppLocale(),
    getExtraHeaders: async () => {
        const cookieHeader = await getCookieHeader();
        return cookieHeader ? {cookie: cookieHeader} : undefined;
    },
    json: {sendEmptyObjectWhenBodyMissing: false},
    auth: {
        getAccessToken: () => getAccessTokenFromCookies(),
        refreshAccessToken: makeRefreshAccessToken(),
    },
});
