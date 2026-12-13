import rawTranslations from "@/app/i18n/locales/app.json";
import {defaultLng, fallbackLng} from "@/config/localizationConfig";
import {getCookies} from "@/actions/cookiesActions";
import {COOKIE_LOCALE_KEY} from "@/constants";
import {getServerTranslations} from "@nextjs-shared/shared";
import {getAppLocale} from "@/custom_utils/appLocale";

export async function getTranslations(lng?: string | null) {
    return getServerTranslations(lng, {
        rawTranslations,
        defaultLng,
        getFallbackLng: () => fallbackLng,
        getLocaleFromApp: () => getAppLocale(),
        getLocaleFromCookies: () => getCookies(COOKIE_LOCALE_KEY),
    });
}
