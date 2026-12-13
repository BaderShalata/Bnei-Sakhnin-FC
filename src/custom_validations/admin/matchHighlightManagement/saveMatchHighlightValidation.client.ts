import {normalizeFacebookVideoUrl} from "@/custom_utils/facebookVideo";
import yup from "@/custom_validations/schema/client/yupConfig";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";
import type {ObjectSchema} from "yup";
import type {SaveMatchHighlightRequestModel} from "@/custom_models/admin/matchHighlight/matchHighlightModels";

const slugKeyRules = () =>
    yup
        .string()
        .transform((v, o) => (o === "" || o === null ? undefined : v))
        .minLength(1)
        .maxLength(160)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "slugKeyInvalid");

export const clientValidationSchema =
    yup
        .object({
            highlightId: yup
                .string()
                .transform((v, o) => (o === "" || o === null ? undefined : v))
                .validUuid()
                .optional(),

            // i18n
            title: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255}),
            highlight: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255, isNullable: true}),
            slug: generateMultiLangTextValidationSchema({minLength: 3, maxLength: 255, isNullable: true}),

            slugKey: slugKeyRules().optional().nullable(),

            visibility: yup.string().notNull().defined(),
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

            coverMediaId: yup
                .string()
                .transform((v, o) => (o === "" || o === null ? undefined : v))
                .validUuid()
                .optional(),

            videoSource: yup.string().oneOf(["YOUTUBE", "FACEBOOK", "MEDIA"]).defined(),

            categoryId: yup.string().transform((v,o)=>o===""||o==null?null:v).validUuid().nullable().optional(),
            facebookUrl: yup.string().transform((v,o)=>o===""?null:v).nullable().when("videoSource", {
                is: "FACEBOOK", then: s=>s.required().test("facebook-video", "invalidFacebookVideoUrl", value=>!!normalizeFacebookVideoUrl(value)), otherwise:s=>s.optional(),
            }),

            youtubeUrl: yup
                .string()
                .transform((v, o) => (o === "" ? null : v))
                .url()
                .nullable()
                .when("videoSource", {
                    is: (val: unknown) => val === "YOUTUBE",
                    // s is inferred as StringSchema<string | null | undefined, ...>
                    then: (s) => s.required(),
                    otherwise: (s) => s.optional(),
                }),

            videoMediaId: yup
                .string()
                .transform((v, o) => (o === "" || o === null ? undefined : v))
                .validUuid()
                .when("videoSource", {
                    is: (val: unknown) => val === "MEDIA",
                    // s is inferred as StringSchema<string | undefined, ...>
                    then: (s) => s.required(),
                    otherwise: (s) => s.optional(),
                }),

            eventDate: yup
                .string()
                .transform((v, o) => (o === "" || o === null ? null : v))
                .dateTimeFormat()
                .nullable()
                .optional(),

            publishedAt: yup
                .string()
                .transform((v, o) => (o === "" || o === null ? null : v))
                .dateTimeFormat()
                .nullable()
                .optional(),

            durationSeconds: yup.string().nullable().optional(),

            postId: yup
                .string()
                .transform((v, o) => (o === "" || o === null ? undefined : v))
                .validUuid()
                .optional(),
        })
        .required()
        .defined() as ObjectSchema<SaveMatchHighlightRequestModel>;
