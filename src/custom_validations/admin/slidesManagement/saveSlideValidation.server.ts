import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import {clientValidationSchema} from "./saveSlideValidation.client";
import type {SaveSlideRequestModel} from "@/custom_models/admin/slider/sliderModels";

/**
 * Server-side extras (kept minimal):
 * - Re-assert conditional requirements for `postId` / `href` based on `actionType`.
 * - Validate `sliderId` format more strictly if desired.
 * Add DB-backed checks here later (e.g., post existence) via custom yup methods.
 */

const uuidStrict = (): StringSchema<string> =>
    yup.string().uuid().required().defined();

const urlOptional = (): StringSchema<string | null> =>
    yup.string().nullable().url().defined();

export const serverValidationSchema: ObjectSchema<
    Pick<SaveSlideRequestModel, "sliderId" | "postId" | "href" | "actionType">
> = yup
    .object({
        sliderId: uuidStrict(),
        actionType: yup
            .string<"NONE" | "POST" | "URL">()
            .oneOf(["NONE", "POST", "URL"])
            .required()
            .defined(),
        postId: yup
            .string()
            .nullable()
            .when("actionType", (actionType: unknown, schema) =>
                String(actionType) === "POST"
                    ? (schema.notNull().uuid().defined() as StringSchema<string | null>)
                    : (schema.nullable().defined() as StringSchema<string | null>)
            ),
        href: urlOptional().when("actionType", (actionType: unknown, schema) =>
            String(actionType) === "URL"
                ? (schema.notNull().url().defined() as StringSchema<string | null>)
                : (schema.nullable().url().defined() as StringSchema<string | null>)
        ),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SaveSlideRequestModel> =
    clientValidationSchema;
