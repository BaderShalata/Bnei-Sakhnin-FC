"use client";

import {createUseFormHandler} from "@nextjs-shared/shared";
import {useTranslation} from "@/app/i18n/client_translation";
import {fetchUtil} from "@/custom_utils/fetchUtils/fetchUtil.client";

export const useFormHandler = createUseFormHandler({
    useTranslationHook: useTranslation,
    fetchUtil,
});
