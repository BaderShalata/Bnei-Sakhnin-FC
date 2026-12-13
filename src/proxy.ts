import {NextResponse, NextRequest} from "next/server";
import acceptLanguage from "accept-language";
import {COOKIE_LOCALE_KEY, JWT_NAME, JWT_PASSWORD_NAME} from "@/constants";
import {defaultLng, languages} from "@/config/localizationConfig";
import {decodeJwtUserId} from "@/custom_utils/edge/decodeJwtPayload";
import {getInterfaceLanguages, isAcceptedLocale} from "@nextjs-shared/shared";

/* ----------------------------- Language setup ----------------------------- */
const LANGUAGES: string[] = getInterfaceLanguages(languages); // only interface languages
acceptLanguage.languages(LANGUAGES);

/* ------------------------------- Path guards ------------------------------ */
// Exclude Next internals, static assets, media, monitoring, and API routes
const EXCLUDED_PREFIXES = ["/_next", "/assets", "/media", "/monitoring", "/api"];
// Any path ending with an extension like .css/.js/.png etc.
const PUBLIC_FILE = /\.[^/]+$/;

const shouldSkip = (p: string): boolean =>
    EXCLUDED_PREFIXES.some((x) => p.startsWith(x)) || PUBLIC_FILE.test(p);

/* --------------------------------- Helpers -------------------------------- */
function resolveLanguageFromRequest(request: NextRequest): string {
    let lng: string | null = null;

    // Prefer cookie
    const cookieVal = request.cookies.get(COOKIE_LOCALE_KEY)?.value;
    if (cookieVal) lng = acceptLanguage.get(cookieVal);

    // Fallback to Accept-Language header
    if (!lng) {
        const headerVal = request.headers.get("Accept-Language");
        if (headerVal) lng = acceptLanguage.get(headerVal);
    }

    const chosen = lng || defaultLng;
    return isAcceptedLocale(chosen) ? chosen : defaultLng;
}

function getRedirectUrl(request: NextRequest, lng: string, pathSuffix = ""): URL {
    const {pathname, search, hash} = request.nextUrl;
    const newPathname = pathSuffix ? `/${lng}${pathSuffix}` : `/${lng}${pathname}`;
    const url = new URL(newPathname, request.url);
    url.search = search;
    url.hash = hash;
    return url;
}

function clearAuthCookies(response: NextResponse): void {
    // Expire both tokens if we cannot decode any
    const past = new Date(0);
    response.cookies.set(JWT_NAME, "", {path: "/", expires: past});
    response.cookies.set(JWT_PASSWORD_NAME, "", {path: "/", expires: past});
}

function setLocaleCookie(response: NextResponse, lng: string): void {
    const expires = new Date();
    expires.setMonth(expires.getMonth() + 3);
    response.cookies.set(COOKIE_LOCALE_KEY, lng, {
        path: "/",
        sameSite: "none",
        secure: true,
        expires,
    });
}

/* --------------------------------- Config --------------------------------- */
// Run on everything except API/static/assets/files-with-extension
export const config = {
    matcher: ["/((?!api|_next/static|_next/image|favicon\\.ico|assets|media|monitoring|.*\\..*).*)"],
};

/* ------------------------------- Middleware -------------------------------- */
export async function proxy(request: NextRequest) {
    const {pathname, search, hash} = request.nextUrl;

    // Always prepare overridden request headers so we can pass them on every next()
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-current-path", pathname);
    requestHeaders.set("x-current-search", search);
    requestHeaders.set("current-hash", hash);

    // Edge-safe: decode only userId from tokens (no DB calls here)
    const token = request.cookies.get(JWT_NAME)?.value ?? "";
    const refreshToken = request.cookies.get(JWT_PASSWORD_NAME)?.value ?? "";

    let userId: string | null = null;
    if (token) userId = await decodeJwtUserId(token);
    if (!userId && refreshToken) userId = await decodeJwtUserId(refreshToken);

    // Inject user context to the *next* handler
    requestHeaders.set("x-user-id", userId ?? "");

    const nextInit = {request: {headers: requestHeaders}};

    // 1) Never intercept non-idempotent methods → prevents rewrites of POST/PUT/PATCH/DELETE
    if (request.method !== "GET" && request.method !== "HEAD") {
        return NextResponse.next(nextInit);
    }

    // 2) Skip excluded paths and public files
    if (shouldSkip(pathname)) {
        return NextResponse.next(nextInit);
    }

    // 3) Language prefix handling
    const currentPathLng = LANGUAGES.find(
        (loc) => pathname === `/${loc}` || pathname.startsWith(`/${loc}/`)
    );

    let effectiveLng: string;

    if (currentPathLng && isAcceptedLocale(currentPathLng)) {
        effectiveLng = currentPathLng;
    } else {
        // Add language prefix by redirecting
        effectiveLng = resolveLanguageFromRequest(request);
        const pathWithLng = pathname === "/" ? "/home" : pathname;
        const res = NextResponse.redirect(getRedirectUrl(request, effectiveLng, pathWithLng));
        // Optionally set cookie and attach debug header on the response
        setLocaleCookie(res, effectiveLng);
        if (userId) res.headers.set("x-user-id", userId);
        return res;
    }

    // 4) Redirect bare /:lng or /:lng/ to /:lng/home
    if (pathname === `/${effectiveLng}` || pathname === `/${effectiveLng}/`) {
        const res = NextResponse.redirect(getRedirectUrl(request, effectiveLng, "/home"));
        setLocaleCookie(res, effectiveLng);
        if (userId) res.headers.set("x-user-id", userId);
        return res;
    }

    // 5) Normal pass-through with header injection
    const response = NextResponse.next(nextInit);
    setLocaleCookie(response, effectiveLng);

    // (Optional) If tokens exist but none decodes, clear cookies
    if (!userId && (token || refreshToken)) {
        clearAuthCookies(response);
    }

    return response;
}
