import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import {languages} from "@/config/localizationConfig";
import {getInputLanguages, getRequiredInputLanguages} from "@nextjs-shared/shared";
import type {MultiLangValue} from "@nextjs-shared/shared";
import {SaveUserRequestModel} from "@/custom_models/admin/usersManagement/userManagmentModels";

const nullIfEmpty = (v: unknown): string | null => typeof v === "string" && v.trim() !== "" ? v : null;

const generateNameValidationSchema = (): ObjectSchema<MultiLangValue> => {
    // allow undefined for optional langs
    const shapeObject: Record<string, StringSchema<string | null | undefined>> = {};
    const inputLanguages: string[] = getInputLanguages(languages);
    const requiredInputLanguages: string[] = getRequiredInputLanguages(languages);

    inputLanguages.forEach((lang) => {
        const isRequiredLang = requiredInputLanguages.includes(lang);

        // base
        let rule: StringSchema<string | null | undefined> = yup
            .string()
            .nullable()
            .transform((v: unknown) => nullIfEmpty(v));

        if (isRequiredLang) {
            // required langs: must exist and meet constraints
            rule = rule
                .notNull()
                .minLength(2)
                .maxLength(25)
                .noMoreThanXSpaces(1) as StringSchema<string | null | undefined>;
        } else {
            // optional langs: key may be undefined, and if null -> skip length checks
            rule = rule
                .nullable()
                // guard length only when value present
                .test("min-when-present", "min 2", (v) => v == null || String(v).length >= 2)
                .test("max-when-present", "max 25", (v) => v == null || String(v).length <= 25)
                .noMoreThanXSpaces(1) as StringSchema<string | null | undefined>;
        }

        // language-specific rules (assumed to skip on null/undefined)
        if (lang === "eng") rule = rule.englishText() as typeof rule;
        if (lang === "ara") rule = rule.arabicText() as typeof rule;

        shapeObject[lang] = rule;
    });

    // object itself must exist, but optional keys may be undefined/null
    return yup.object(shapeObject).required().defined() as ObjectSchema<MultiLangValue>;
};

const emailAddressRules = (): StringSchema<string> => yup.string().notNull().emailAddress().required().defined();

const mobileNumberRules = (): StringSchema<string> => yup.string().notNull().validMobileNumber().required().defined();

// Limit schema to the fields actually present in this validator
export const clientValidationSchema = yup
    .object({
        userId: yup.string().nullable(),
        firstName: generateNameValidationSchema(),
        lastName: generateNameValidationSchema(),
        email: emailAddressRules(),
        mobileNumber: mobileNumberRules(),
        newPassword: yup
            .string()
            .nullable()
            .when('userId', {
                is: (userId: string | undefined) => typeof userId === 'string' && userId.length > 0,
                then: (schema) => schema
                    .nullable()
                    .transform((v: unknown): string | null => nullIfEmpty(v))
                    .minLength(8)
                    .maxLength(35)
                    .strongPassword()
                    .defined(),
                otherwise: (schema) => schema
                    .notNull()
                    .transform((v: unknown): string | null => nullIfEmpty(v))
                    .minLength(8)
                    .maxLength(35)
                    .strongPassword()
                    .defined()
            }),
        userRoles: yup
            .array()
            .minLength(1)

    })
    .required()
    .defined() as ObjectSchema<SaveUserRequestModel>;
