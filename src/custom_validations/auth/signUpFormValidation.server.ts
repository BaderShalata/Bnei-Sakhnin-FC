import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig"; // ← نسخة السيرفر
import type {ObjectSchema } from "yup";
import type {SignUpRequestModels} from "@/models/core/authenticationModelsLocal";
import { clientValidationSchema } from "./signUpFormValidation.client"; // نعيد استخدام قواعد العميل

const emailAddressRules = () =>
    yup.string().notNull().emailAddress().required().defined();

const mobileNumberRules = () =>
    yup.string().notNull().validMobileNumber().required().defined();

export const serverValidationSchema: ObjectSchema<
    Pick<SignUpRequestModels, "email" | "mobileNumber">
> = yup
    .object({
        email: emailAddressRules().emailNotExists(),              // قواعد DB هنا فقط
        mobileNumber: mobileNumberRules().mobileNumberNotExists() // قواعد DB هنا فقط
    })
    .required()
    .defined();

// ⬇️ دمج نهائي يُستخدم على السيرفر فقط
export const fullValidationSchema: ObjectSchema<SignUpRequestModels> =
    clientValidationSchema.concat(
        serverValidationSchema as ObjectSchema<Partial<SignUpRequestModels>>
    ) as ObjectSchema<SignUpRequestModels>;
