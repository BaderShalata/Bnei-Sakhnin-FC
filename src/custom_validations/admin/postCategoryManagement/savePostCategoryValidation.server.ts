import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import {clientValidationSchema} from "./savePostCategoryValidation.client";
import type {SavePostCategoryRequestModel} from "@/custom_models/admin/postCategory/postCategoryModels";

/** Same key rules server-side; DB/queries layer will enforce uniqueness */
const categoryKeyRules = (): StringSchema<string> =>
    yup
        .string()
        .notNull()
        .minLength(1)
        .maxLength(64)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "postCategoryKeyInvalid")
        .required()
        .defined();

/**
 * Optional server-only checks can go here (e.g., uniqueness).
 */
export const serverValidationSchema: ObjectSchema<Pick<SavePostCategoryRequestModel, "key">> = yup
    .object({
        key: categoryKeyRules(),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SavePostCategoryRequestModel> = clientValidationSchema;
