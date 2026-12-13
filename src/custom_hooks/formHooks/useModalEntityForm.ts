"use client";

import {createUseModalEntityForm} from "@nextjs-shared/shared";
import {languages, defaultLng} from "@/config/localizationConfig";
import {useTranslation} from "@/app/i18n/client_translation";

export const useModalEntityForm = createUseModalEntityForm({
    languages,
    defaultLng,
    useTranslationHook: useTranslation,
});
