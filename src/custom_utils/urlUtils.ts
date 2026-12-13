import {languages} from "@/config/localizationConfig";
import {BASE_URL} from "@/constants";
import {
    buildUrl,
    getInterfaceLanguages,
    isUrlStartWith as isUrlStartWithShared,
    pathBaseWithInterfaceLanguages,
    pathBaseWithoutQueryParametersWithInterfaceLanguages,
    resolveAbsoluteOrigin as resolveAbsoluteOriginShared,
    type HeaderLike,
} from "@nextjs-shared/shared";

const getInterfaceLangs = (): string[] => getInterfaceLanguages(languages);

export function pathBase(path: string, localeCode: string): string {
    return pathBaseWithInterfaceLanguages(path, localeCode, getInterfaceLangs());
}

export function pathBaseWithoutQueryParameters(path: string, localeCode: string): string {
    return pathBaseWithoutQueryParametersWithInterfaceLanguages(
        path,
        localeCode,
        getInterfaceLangs()
    );
}

export function isUrlStartWith(params: { urlToCheck: string; route: string }): boolean {
    return isUrlStartWithShared({
        ...params,
        interfaceLanguages: getInterfaceLangs(),
    });
}

export const getBaseUrl: () => string = (): string => {
    return new URL(BASE_URL).toString().replace(/\/$/, "");
};

export const makeAbsolute = (urlOrPath?: string | null): string | undefined => {
    if (!urlOrPath) return undefined;
    if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
    return `${getBaseUrl()}${urlOrPath.startsWith("/") ? "" : "/"}${urlOrPath}`;
};

export function resolveAbsoluteOrigin(opts?: { headers?: HeaderLike }): string {
    const envBase = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    if (envBase && /^https?:\/\//i.test(envBase)) {
        return envBase.replace(/\/+$/, "");
    }

    try {
        const base = getBaseUrl();
        if (base) return base.replace(/\/+$/, "");
    } catch {
        // ignore and fall back to shared resolver
    }

    return resolveAbsoluteOriginShared({ headers: opts?.headers });
}

export function buildAbsoluteUrl(
    path: string,
    opts?: { localeCode?: string; headers?: HeaderLike }
): string {
    const normalized = path.startsWith("/") ? path : `/${path}`;
    const localized = opts?.localeCode
        ? pathBaseWithInterfaceLanguages(normalized, opts.localeCode, getInterfaceLangs())
        : normalized;

    const origin = resolveAbsoluteOrigin({ headers: opts?.headers });
    return buildUrl(origin, localized);
}

export {buildUrl, type HeaderLike};
