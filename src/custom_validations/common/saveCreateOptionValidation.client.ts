import yup from "@/custom_validations/schema/client/yupConfig";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";
import type {ObjectSchema} from "yup";
import type {MultiLangValue} from "@nextjs-shared/shared";

type SaveCreateOptionRequest = {
    name: MultiLangValue;
};

export const clientValidationSchema = yup
    .object({
        name: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255}),
    })
    .required()
    .defined() as ObjectSchema<SaveCreateOptionRequest>;
