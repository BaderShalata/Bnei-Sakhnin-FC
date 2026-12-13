"use client";

import {createUseFilterFormHandler} from "@nextjs-shared/shared";
import {useTranslation} from "@/app/i18n/client_translation";

export const useFilterFormHandler = createUseFilterFormHandler(useTranslation);
