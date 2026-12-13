import {BASE_BACKEND_API} from "@/constants";
import type {FetchOptions, HttpHeaders, ServerErrorModel} from "@nextjs-shared/shared";
import {FetchError} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";

/*───────────────────────────────────────────────────────*/
/* Helpers                                              */
/*───────────────────────────────────────────────────────*/
const joinUrl = (base: string, path: string) => {
    const cleanBase = base.replace(/\/+$/, "");   // حذف الشرطات الزائدة
    const cleanPath = path.replace(/^\/+/, "");
    return `${cleanBase}/${cleanPath}`;
};

const buildHeaders = async (
    extra: HttpHeaders = {},
    method = "GET"
): Promise<Headers> => {
    const base: Record<string, string | undefined> =
        method === "GET"
            ? { ...(extra || {}) }
            : { "Content-Type": "application/json", ...(extra || {}) };

    const headersObj = Object.fromEntries(
        Object.entries(base).filter(([, v]) => v !== undefined)
    ) as Record<string, string>;

    return new Headers(headersObj);
};

const buildQueryString = (params: Record<string, unknown>): string => {
    const parts = Object.entries(params)
        .filter(([, v]) => v !== "" && v !== null && v !== undefined)
        .map(([k, v]) => {
            if (k === "filter" && typeof v === "string") return `${k}=${v}`;
            return `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`;
        });

    return parts.length ? `?${parts.join("&")}` : "";
};

/*───────────────────────────────────────────────────────*/
/* Main function                                        */
/*───────────────────────────────────────────────────────*/
export const backendFetch = async <T, B = unknown>({
                                                       path,
                                                       body,
                                                       method = "POST",
                                                       iso3Locale,
                                                       ...init
                                                   }: FetchOptions<B>): Promise<T> => {
    const { t } = await getTranslations(iso3Locale);
    const isGet = method.toUpperCase() === "GET";

    const url =
        joinUrl(BASE_BACKEND_API, path) +
        (isGet && body ? buildQueryString(body as Record<string, unknown>) : "");

    const headers = await buildHeaders(init.headers as HttpHeaders, method);

    const response = await fetch(url, {
        ...init,
        method,
        headers,
        ...(isGet ? {} : body ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) {
        const json = await response.json().catch(() => ({}));
        throw new FetchError("serverRespondedWithAnError", {
            error: {
                status: response.status,
                title: t("serverRespondedWithAnError"),
                message: json?.error ?? t("unknownErrorOccurred"),
                backendDetails: {
                    status: response.status,
                    statusText: response.statusText,
                    url: response.url,
                    body,
                    headers: Object.fromEntries(headers.entries()),
                    response: json,
                },
            },
        } as ServerErrorModel);
    }

    return response.json();
};
