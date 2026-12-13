import {useTranslation} from "@/app/i18n/client_translation";
import {createUseRegularForm} from "@nextjs-shared/shared";

export const useRegularForm = createUseRegularForm(useTranslation);
