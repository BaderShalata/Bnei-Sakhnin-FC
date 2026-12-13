import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema, Schema} from "yup";
import type {SaveMarkdownImageModel} from "@nextjs-shared/shared";
import {
    IMAGE_OBJECT_FIT_VARIANTS,
    IMAGE_SIZE_VARIANTS,
    ALIGN_TOKENS,
    CAPTION_UI_POSITION_IDS,
    type CaptionUiPositionId,
} from "@nextjs-shared/shared";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";
import {
    stringEmptyToUndefined,
    stringUrlOptional,
    stringEnumOptional,
    stringEnumNullable,
} from "@nextjs-shared/shared";
import {
    makeImageSourceRule,
    makePxNumberOptional,
    makeRatioOptional,
} from "@/custom_validations/form/markdown/rules.shared";

// Enums sourced from the single token module
const ALIGN_ENUM = ALIGN_TOKENS as ReadonlyArray<NonNullable<SaveMarkdownImageModel["alignment"]>>;
const SIZE_ENUM = IMAGE_SIZE_VARIANTS as ReadonlyArray<NonNullable<SaveMarkdownImageModel["size"]>>;
const FIT_ENUM = IMAGE_OBJECT_FIT_VARIANTS as ReadonlyArray<NonNullable<SaveMarkdownImageModel["fit"]>>;

/* Shared rules (client instance) */
const pxNumberRule = () => makePxNumberOptional(yup);
const ratioRule = () => makeRatioOptional(yup);

/** Client-side schema aligned with SaveMarkdownImageModel types. */
export const clientValidationSchema = yup
    .object({
        source: makeImageSourceRule(yup),

        // Required only when source=httpUrl (string | undefined, not null)
        httpUrl: stringEmptyToUndefined(yup).when("source", (src: unknown, schema) => {
            const s = schema as ReturnType<typeof stringEmptyToUndefined>;
            return String(src) === "httpUrl"
                ? (s.notNull().defined() as typeof s)
                : (s.nullable() as typeof s);
        }),

        // Required only when source=device (string | undefined, not null)
        markdownImage: stringEmptyToUndefined(yup).when("source", (src: unknown, schema) => {
            const s = schema as ReturnType<typeof stringEmptyToUndefined>;
            return String(src) === "device"
                ? (s.notNull().defined() as typeof s)
                : (s.nullable() as typeof s);
        }),

        /** MultiLang fields */
        altText: (yup
            .lazy((val: unknown) =>
                val == null
                    ? (generateMultiLangTextValidationSchema({isNullable: true}) as yup.AnySchema)
                    : (generateMultiLangTextValidationSchema({isNullable: false}) as yup.AnySchema)
            ) as unknown) as Schema<SaveMarkdownImageModel["altText"]>,

        caption: (yup.lazy(
            () => generateMultiLangTextValidationSchema({isNullable: true}) as yup.AnySchema
        ) as unknown) as Schema<SaveMarkdownImageModel["caption"]>,

        captionPosition: yup
            .mixed<CaptionUiPositionId>()
            .oneOf(CAPTION_UI_POSITION_IDS)
            .nullable(),

        linkUrl: stringUrlOptional(yup),

        alignment: stringEnumNullable(yup, ALIGN_ENUM),

        // Optional enums
        size: stringEnumOptional(yup, SIZE_ENUM).nullable(),
        fit: stringEnumOptional(yup, FIT_ENUM).nullable(),

        // Optional sizing (now truly optional)
        width: pxNumberRule(),
        height: pxNumberRule(),
        ratio: ratioRule(),
    })
    .required()
    .defined() as ObjectSchema<SaveMarkdownImageModel>;
