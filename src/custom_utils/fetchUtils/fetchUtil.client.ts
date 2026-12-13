"use client";

import {BASE_URL} from "@/constants";
import {clearAuthTokens, getUserToken} from "@/custom_services/auth/userTokenServices.client";
import {getAppLocale} from "@/custom_utils/appLocale";
import {makeRefreshAccessToken} from "@/custom_utils/fetchUtils/fetchUtilRefresh";
import {buildUrl, createClientFetchUtil, type SharedFetchUtil} from "@nextjs-shared/shared";

const SIGN_OUT_PATH = "api/auth/sign-out";
const signOutUrl = buildUrl(BASE_URL, SIGN_OUT_PATH);

let clientFetchUtil: SharedFetchUtil | null = null;

async function forceLogout(): Promise<void> {
    try {
        await fetch(signOutUrl, {
            method: "POST",
            cache: "no-store",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({}),
            credentials: "include",
        });
    } catch {
        // ignore network errors on silent logout
    } finally {
        await clearAuthTokens();
        if (typeof window !== "undefined") {
            localStorage.setItem("auth:logout", String(Date.now()));
            window.dispatchEvent(new Event("auth:logout"));
        }
    }
}

const getFetchUtil = (): SharedFetchUtil => {
    if (!clientFetchUtil) {
        clientFetchUtil = createClientFetchUtil({
            baseUrl: BASE_URL,
            getLocale: () => getAppLocale(),
            json: {sendEmptyObjectWhenBodyMissing: false},
            auth: {
                getAccessToken: () => getUserToken(),
                refreshAccessToken: makeRefreshAccessToken(),
                onAuthFailure: async () => forceLogout(),
            },
        });
    }

    return clientFetchUtil;
};

export const fetchUtil: SharedFetchUtil = (options) => getFetchUtil()(options);
