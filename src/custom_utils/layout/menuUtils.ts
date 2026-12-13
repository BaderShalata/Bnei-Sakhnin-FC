import {languages} from "@/config/localizationConfig";
import {getInterfaceLanguages} from "@nextjs-shared/shared";

export type AdminNavItem = {
    key: string;
    labelKey?: string;
    href?: string;
    icon?: "home" | "users" | "bell" | "cog" | "doc";
    badgeKey?: string;
    exact?: boolean;
    match?: string[];
    children?: AdminNavItem[];
};

const INTERFACE_LANGS = new Set(getInterfaceLanguages(languages));

/** Remove leading language segment and normalize slashes, query, and hash. */
export const normalizePath = (p: string): string => {
    if (!p) return "/";
    const clean = p.split("#")[0].split("?")[0];
    const withSlash = clean.startsWith("/") ? clean : `/${clean}`;
    const parts = withSlash.split("/").filter(Boolean);
    if (parts.length && INTERFACE_LANGS.has(parts[0])) parts.shift();
    let normalized = "/" + parts.join("/");
    if (normalized !== "/" && normalized.endsWith("/")) normalized = normalized.slice(0, -1);
    return normalized;
};

const isSelfActiveNormalized = (item: AdminNavItem, path: string): boolean => {
    if (item.href && item.href !== "#") {
        const href = normalizePath(item.href);
        const exact = item.exact ?? false;
        if (exact) return path === href;
        if (path === href) return true;
        if (href !== "/" && path.startsWith(href + "/")) return true;
    }
    if (
        item.match?.some((m) => {
            const mm = normalizePath(m);
            return path === mm || (mm !== "/" && path.startsWith(mm + "/"));
        })
    ) {
        return true;
    }
    return false;
};

const isActiveNormalized = (item: AdminNavItem, path: string): boolean => {
    if (isSelfActiveNormalized(item, path)) return true;
    return (item.children ?? []).some((c) => isActiveNormalized(c, path));
};

export const isSelfActive = (item: AdminNavItem, rawPath: string): boolean =>
    isSelfActiveNormalized(item, normalizePath(rawPath));

export const isAnyChildActive = (item: AdminNavItem, rawPath: string): boolean => {
    const path = normalizePath(rawPath);
    return (item.children ?? []).some((c) => isActiveNormalized(c, path));
};

export const isActive = (item: AdminNavItem, rawPath: string): boolean =>
    isActiveNormalized(item, normalizePath(rawPath));

export const findActiveKeys = (items: AdminNavItem[], path: string, acc: string[] = []): string[] => {
    for (const it of items) {
        if (isActive(it, path)) {
            acc.push(it.key);
            if (it.children?.length) findActiveKeys(it.children, path, acc);
        }
    }
    return acc;
};
