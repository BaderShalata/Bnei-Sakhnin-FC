import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema} from "yup";
import type {SaveStadiumRequestModel} from "@/custom_models/admin/stadium/stadiumModels";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";

export const clientValidationSchema = yup
    .object({
        stadiumId: yup.string().nullable(),
        name: generateMultiLangTextValidationSchema({minLength: 2, maxLength: 255, isNullable: false}),
    })
    .required()
    .defined() as ObjectSchema<SaveStadiumRequestModel>;
