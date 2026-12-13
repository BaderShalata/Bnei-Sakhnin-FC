import {
    createGenerateMultiLangTextValidationSchema,
    extractRequiredFields as sharedExtractRequiredFields,
} from "@nextjs-shared/shared";
import {languages} from "@/config/localizationConfig";
import yup from "@/custom_validations/schema/client/yupConfig";

export const extractRequiredFields = sharedExtractRequiredFields;

export const generateMultiLangTextValidationSchema =
    createGenerateMultiLangTextValidationSchema({
        languages,
        yup,
    });
