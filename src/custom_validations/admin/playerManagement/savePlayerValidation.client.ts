import yup from "@/custom_validations/schema/client/yupConfig";
import {generateMultiLangTextValidationSchema} from "@/custom_utils/validationUtils";
import type {ObjectSchema} from "yup";
import type {SavePlayerRequestModel} from "@/custom_models/admin/player/playerModels";

/** SlugKey: optional but validated if provided */
const slugKeyRules = () =>
    yup
        .string()
        .transform((v: string | undefined, o: unknown) => (o === "" || o === null ? undefined : v))
        .minLength(1)
        .maxLength(160)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "slugKeyInvalid");

export const clientValidationSchema = yup
    .object({
        /* IDs */
        playerId: yup
            .string()
            .transform((v: string | undefined, o: unknown) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),

        /* i18n */
        name: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255}),
        slug: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 255, isNullable: true}),
        biography: generateMultiLangTextValidationSchema({minLength: 1, maxLength: 65535, isNullable: true}),

        slugKey: slugKeyRules().optional().nullable(),

        /* Media */
        profileImageMediaId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),
        profileImageUrl: yup
            .string()
            .transform((v, o) => (o === "" ? null : v))
            .url()
            .nullable()
            .optional(),

        /* Football */
        role: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? null : v))
            .optional()
            .nullable(),

        positionPrimary: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? null : v))
            .optional()
            .nullable(),
        positionSecondary: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? null : v))
            .optional()
            .nullable(),
        shirtNumber: yup
            .number()
            .transform((v: number, o: unknown) => {
                if (o === "" || o === null) return null;
                const n = Number(o);
                return Number.isFinite(n) ? n : null;
            })
            .min(0)
            .max(99)
            .nullable()
            .optional(),
        preferredFoot: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? null : v))
            .optional()
            .nullable(),

        /* Personal */
        dateOfBirth: yup
            .string()
            .transform((v: string | null | undefined, o: unknown) => (o === "" || o === null ? null : v))
            .dateFormat()
            .nullable()
            .optional(),
        heightCm: yup
            .number()
            .transform((v: number, o: unknown) => {
                if (o === "" || o === null) return null;
                const n = Number(o);
                return Number.isFinite(n) ? n : null;
            })
            .min(100)
            .max(250)
            .nullable()
            .optional(),
        weightKg: yup
            .number()
            .transform((v: number, o: unknown) => {
                if (o === "" || o === null) return null;
                const n = Number(o);
                return Number.isFinite(n) ? n : null;
            })
            .min(30)
            .max(150)
            .nullable()
            .optional(),

        nationalityCountryId: yup
            .string()
            .transform((v, o) => (o === "" || o === null ? undefined : v))
            .validUuid()
            .optional(),

        /* Membership timeline */
        joinedAt: yup
            .string()
            .transform((v: string | null | undefined, o: unknown) => (o === "" || o === null ? null : v))
            .dateFormat()
            .nullable()
            .optional(),
        leftAt: yup
            .string()
            .transform((v: string | null | undefined, o: unknown) => (o === "" || o === null ? null : v))
            .dateFormat()
            .nullable()
            .optional(),

        /* Publishing & ordering */
        status: yup.string().notNull().defined(),
        visibility: yup.string().notNull().defined(),
        isFeatured: yup.boolean().defined(),
        pinnedOrder: yup
            .number()
            .transform((v: number, o: unknown) => {
                if (o === "" || o === null) return null;
                const n = Number(o);
                return Number.isFinite(n) ? n : null;
            })
            .equalOrMoreZero()
            .nullable()
            .optional(),
        publishedAt: yup
            .string()
            .transform((v: string | null | undefined, o: unknown) => (o === "" || o === null ? null : v))
            .dateTimeFormat()
            .nullable()
            .optional(),
    })
    .required()
    .defined() as ObjectSchema<SavePlayerRequestModel>;
