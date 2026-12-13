import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig"; // نسخة السيرفر
import { clientValidationSchema } from "./saveRequestResetPasswordValidation.client";

// نفس القاعدة لكن بإضافة التحقق من DB
const usernameRules = () =>
    yup.string().notNull().validUsername().required().defined();

export const serverValidationSchema = yup
    .object({
        username: usernameRules().usernameMustExists(), // 🔒 يتحقق من DB
    })
    .required()
    .defined();

// ⬇️ Full schema للسيرفر (دمج client + server)
export const fullValidationSchema = clientValidationSchema.concat(
    serverValidationSchema
);
