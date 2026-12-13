import {createHandlePostRequest} from "@nextjs-shared/shared";
import {getTranslations} from "@/app/i18n/server_translation";
import {HttpError} from "@/custom_utils/apiUtils";

export const handlePostRequest = createHandlePostRequest({
    getTranslations: async () => {
        const {t} = await getTranslations();
        return {t};
    },
    HttpErrorClass: HttpError,
});
