import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import {clientValidationSchema} from "./saveSliderValidation.client";
import type {SaveSliderRequestModel} from "@/custom_models/admin/slider/sliderModels";

/** Same key rules server-side; DB/queries layer will enforce uniqueness */
const sliderKeyRules = (): StringSchema<string> =>
    yup
        .string()
        .notNull()
        .minLength(1)
        .maxLength(64)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "sliderKeyInvalid")
        .required()
        .defined();

/**
 * Optional server-only checks can go here (e.g., uniqueness):
 * If you add a custom method like `.sliderKeyNotExists(sliderId?)`,
 * replace the rule below accordingly.
 */
export const serverValidationSchema: ObjectSchema<Pick<SaveSliderRequestModel, "key">> = yup
    .object({
        key: sliderKeyRules(),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SaveSliderRequestModel> = clientValidationSchema;
