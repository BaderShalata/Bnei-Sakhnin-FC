"use client";

import type {UseComboCoreConfig, UseComboCoreReturn} from "@nextjs-shared/shared";
import {useComboCore as useComboCoreShared} from "@nextjs-shared/shared";
import {fetchPage} from "@/custom_utils/Form/Helpers/ComboboxFetch";

export function useComboCore(
    config: UseComboCoreConfig,
): UseComboCoreReturn {
    return useComboCoreShared({
        ...config,
        fetchPage,
    });
}
