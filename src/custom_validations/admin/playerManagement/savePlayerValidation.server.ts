import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema} from "yup";
import {clientValidationSchema} from "./savePlayerValidation.client";
import type {SavePlayerRequestModel} from "@/custom_models/admin/player/playerModels";

const slugKeyRules = () =>
    yup
        .string()
        .transform((value: string | undefined, originalValue: unknown) =>
            originalValue === "" || originalValue === null ? undefined : value,
        )
        .minLength(1)
        .maxLength(160)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "slugKeyInvalid");

export const serverValidationSchema: ObjectSchema<Pick<SavePlayerRequestModel, "slugKey">> = yup
    .object({
        slugKey: slugKeyRules().optional().nullable(),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SavePlayerRequestModel> = clientValidationSchema;
