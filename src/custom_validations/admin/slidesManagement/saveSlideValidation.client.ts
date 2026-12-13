import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import type {SaveSlideRequestModel} from "@/custom_models/admin/slider/sliderModels";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";

const nullIfEmpty = (v: unknown): string | null =>
    typeof v === "string" && v.trim() !== "" ? v : null;

/* ------------------------------- Primitives ------------------------------ */

const uuidLoose = (): StringSchema<string> =>
    yup.string().notNull().minLength(1).maxLength(64).required().defined();

const isoDateLike = (): StringSchema<string | null> =>
    yup
        .string()
        .nullable()
        .transform(nullIfEmpty)
        .test("is-dateish", "invalidDate", (v) => v == null || !Number.isNaN(new Date(v).getTime()))
        .defined();

const urlOptional = (): StringSchema<string | null> =>
    yup
        .string()
        .nullable()
        .transform(nullIfEmpty)
        .url()
        .defined();

/* --------------------------------- Schema -------------------------------- */

export const clientValidationSchema = yup
    .object({
        slideId: yup.string().nullable(),

        sliderId: uuidLoose(),

        sortOrder: yup.number().integer().min(0).required().defined(),
        isActive: yup.boolean().required().defined(),

        visibleFrom: isoDateLike(),
        visibleTo: isoDateLike(),

        imageMediaId: yup.string().nullable(),
        imageUrl: urlOptional(),

        title: generateMultiLangTextValidationSchema({minLength: 2, maxLength: 255, isNullable: true}),
        highlight: generateMultiLangTextValidationSchema({minLength: 2, maxLength: 100, isNullable: true}),
        actionLabel: generateMultiLangTextValidationSchema({minLength: 2, maxLength: 80, isNullable: true}),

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
                    ? (schema.notNull().minLength(1).defined() as StringSchema<string | null>)
                    : (schema.nullable().defined() as StringSchema<string | null>)
            ),

        href: yup
            .string()
            .nullable()
            .transform(nullIfEmpty)
            .when("actionType", (actionType: unknown, schema) =>
                String(actionType) === "URL"
                    ? (schema.notNull().url().defined() as StringSchema<string | null>)
                    : (schema.nullable().url().defined() as StringSchema<string | null>)
            ),

        openInNewTab: yup.boolean().required().defined(),

        throughDate: isoDateLike(),
    })
    .required()
    .defined() as ObjectSchema<SaveSlideRequestModel>;
