import {createUseModalForm} from "@nextjs-shared/shared";
import {useTranslation} from "@/app/i18n/client_translation";

export const useModalForm = createUseModalForm(useTranslation);
