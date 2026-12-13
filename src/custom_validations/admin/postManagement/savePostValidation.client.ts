import yup from "@/custom_validations/schema/client/yupConfig";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";
import type {ObjectSchema} from "yup";
import type {SavePostRequestModel} from "@/custom_models/admin/post/postModels";

/** SlugKey: optional but validated if provided (project style) */
const slugKeyRules = () =>
    yup
        .string()
        .transform((v, o) => (o === "" || o === null ? undefined : v))
        .minLength(1)
        .maxLength(160)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "slugKeyInvalid");

export const clientValidationSchema = yup
    .object({
        /* IDs */
        postId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),

        /* Enums */
        type: yup.string().notNull().defined(),
        status: yup.string().notNull().defined(),
        visibility: yup.string().notNull().defined(),

        /* Flags / ordering */
        isFeatured: yup.boolean().defined(),
        pinnedOrder: yup
            .number()
            .transform((v, o) => {
                if (o === "" || o === null) return null;
                const n = Number(o);
                return Number.isFinite(n) ? n : null;
            })
            .equalOrMoreZero()
            .nullable()
            .optional(),

        /* Localized content (typed as MultiLangValue) */
        title: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255}),
        summary: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255}),
        content: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 65535, isNullable: true}),
        slug: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255, isNullable: true}),

        /* Slug key (canonical) */
        slugKey: slugKeyRules().optional().nullable(),

        /* Media */
        heroImageMediaId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),
        heroImageUrl: yup
            .string()
            .transform((v, o) => (o === "" ? null : v))
            .url()
            .nullable()
            .optional(),

        /* Author */
        authorUserId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),
        authorName: yup.string().optional().nullable(),

        /* Source */
        sourceName: yup.string().optional().nullable(),
        sourceUrl: yup
            .string()
            .transform((v, o) => (o === "" ? null : v))
            .url()
            .nullable()
            .optional(),

        /* SEO (localized) */
        metaTitle: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255}),
        metaDescription: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255}),

        /* Timing (ISO datetime with Z using project extension) */
        publishedAt: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? null : v))
            .dateTimeFormat()
            .nullable()
            .optional(),
        scheduledAt: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? null : v))
            .dateTimeFormat()
            .nullable()
            .optional(),

        /* Category */
        categoryId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),

        /* Analytics (string | number | null; exclude undefined at the schema level) */
        readingTimeMin: yup
            .string()
            .nullable()
            .optional(),

        /* NEW: Match link */
        matchId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),
    })
    .required()
    .defined() as ObjectSchema<SavePostRequestModel>;
