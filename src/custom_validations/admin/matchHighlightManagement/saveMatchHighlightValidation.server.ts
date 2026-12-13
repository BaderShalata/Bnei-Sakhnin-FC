import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema} from "yup";
import {clientValidationSchema} from "./saveMatchHighlightValidation.client";
import type {SaveMatchHighlightRequestModel} from "@/custom_models/admin/matchHighlight/matchHighlightModels";

const slugKeyRules = () =>
    yup
        .string()
        .transform((value, originalValue) => (originalValue === "" || originalValue === null ? undefined : value))
        .minLength(1)
        .maxLength(160)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "slugKeyInvalid");

export const serverValidationSchema: ObjectSchema<Pick<SaveMatchHighlightRequestModel, "slugKey">> =
    yup
        .object({
            slugKey: slugKeyRules().optional().nullable(),
        })
        .required()
        .defined();

export const fullValidationSchema: ObjectSchema<SaveMatchHighlightRequestModel> = clientValidationSchema;
