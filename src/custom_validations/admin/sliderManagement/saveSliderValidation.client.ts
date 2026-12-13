import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import type {SaveSliderRequestModel} from "@/custom_models/admin/slider/sliderModels";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";

/** Slider key rules (1–64 chars, starts alnum, then alnum/-/_) */
const sliderKeyRules = (): StringSchema<string> =>
    yup
        .string()
        .notNull()
        .minLength(1)
        .maxLength(64)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "sliderKeyInvalid")
        .required()
        .defined();

export const clientValidationSchema = yup
    .object({
        sliderId: yup.string().nullable(),
        key: sliderKeyRules(),
        name: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255}),
        isActive: yup.boolean().required().defined(),
    })
    .required()
    .defined() as ObjectSchema<SaveSliderRequestModel>;
