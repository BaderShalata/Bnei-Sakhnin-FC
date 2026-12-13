import type {MaybePromise, RefreshAccessTokenContext} from "@nextjs-shared/shared";

type RefreshResponse = {
    success?: { data?: { token?: string | null } };
};

export type RefreshTokenProvider = () => MaybePromise<string | null | undefined>;

export const makeRefreshAccessToken =
    (_getRefreshToken?: RefreshTokenProvider) =>
        async (ctx: RefreshAccessTokenContext): Promise<string | null> => {
            void _getRefreshToken;
            const res = await ctx.request({
                path: "api/auth/refresh",
                method: "POST",
                body: {},
            });

            if (!res.ok) return null;

            const data = (await res.json()) as RefreshResponse;
            const token = data.success?.data?.token ?? null;
            return token || null;
        };
