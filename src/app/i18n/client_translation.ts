"use client";
import {createUseClientTranslation, getI18nOptions, getLanguagesArray, initClientI18n} from "@nextjs-shared/shared";
import {defaultLng, fallbackLng, languages} from "@/config/localizationConfig";
import {getAppLocale} from "@/custom_utils/appLocale";

initClientI18n({
    initOptions: getI18nOptions({
        fallbackLng,
        supportedLngs: getLanguagesArray({languages, defaultLng, fallbackLng}),
    }),
    getCurrentLng: () => getAppLocale(),
    resourcesImporter: () => import("@/app/i18n/locales/app.json"),
});

export const useTranslation = createUseClientTranslation({
    getCurrentLng: () => getAppLocale(),
});
