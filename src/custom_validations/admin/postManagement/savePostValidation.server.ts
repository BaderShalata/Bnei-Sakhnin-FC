import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema} from "yup";
import {clientValidationSchema} from "./savePostValidation.client";
import type {SavePostRequestModel} from "@/custom_models/admin/post/postModels";

/** SlugKey: optional but validated if provided */
const slugKeyRules = () =>
    yup
        .string()
        .transform((value, originalValue) => (originalValue === "" || originalValue === null ? undefined : value))
        .minLength(1)
        .maxLength(160)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "slugKeyInvalid");

export const serverValidationSchema: ObjectSchema<Pick<SavePostRequestModel, "slugKey">> = yup
    .object({
        slugKey: slugKeyRules().optional().nullable(),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SavePostRequestModel> = clientValidationSchema;
