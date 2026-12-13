import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema} from "yup";
import type {SaveMarkdownImageModel} from "@nextjs-shared/shared";
import {
    IMAGE_OBJECT_FIT_VARIANTS,
    IMAGE_SIZE_VARIANTS,
} from "@nextjs-shared/shared";
import {clientValidationSchema} from "./saveMarkdownImageValidation.client";
import {
    makeEnumOptional,
    makeImageSourceRule,
    makePxNumberOptional,
    makeRatioOptional,
    makeUrlRule,
} from "@/custom_validations/form/markdown/rules.shared";

/* Rules (server instance) */
const imageSourceRules = () => makeImageSourceRule(yup);
const urlRule = () => makeUrlRule(yup);
const pxNumberRule = () => makePxNumberOptional(yup); // empty → valid
const ratioRule = () => makeRatioOptional(yup);
const sizeRule = () => makeEnumOptional(yup, IMAGE_SIZE_VARIANTS);
const fitRule = () => makeEnumOptional(yup, IMAGE_OBJECT_FIT_VARIANTS);

export const serverValidationSchema = yup
    .object({
        source: imageSourceRules(),

        httpUrl: yup.string().when("source", {
            is: (s: unknown) => s === "httpUrl",
            then: () => urlRule().required().defined(),
            otherwise: (schema) => schema.notRequired().nullable(),
        }),

        markdownImage: yup
            .string()
            .transform((v) => (typeof v === "string" && v.trim() === "" ? null : v))
            .nullable()
            .when("source", {
                is: (s: unknown) => s === "device",
                then: (schema) => schema.required().defined(),
                otherwise: (schema) => schema.notRequired().nullable(),
            }),

        linkUrl: yup
            .string()
            .nullable()
            .notRequired()
            .transform((v) => (v === "" ? null : v))
            .url()
            .maxLength(2048),

        // Optional sizing and enums (now truly optional)
        size: sizeRule(),
        width: pxNumberRule(),
        height: pxNumberRule(),
        ratio: ratioRule(),
        fit: fitRule(),
    })
    .required()
    .defined();

/** Full schema expected by server callers (kept for backward compatibility). */
export const fullValidationSchema: ObjectSchema<SaveMarkdownImageModel> = clientValidationSchema;
