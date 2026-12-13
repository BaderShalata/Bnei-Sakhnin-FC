"use client";

import {createUserTokenServices} from "@nextjs-shared/shared";
import {JWT_NAME, JWT_PASSWORD_NAME} from "@/constants";

export const {
    getUserToken,
    getRefreshToken,
    clearAuthTokens,
} = createUserTokenServices({
    accessTokenCookieName: JWT_NAME,
    refreshTokenCookieName: JWT_PASSWORD_NAME,
});
