import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig"; // نسخة السيرفر
import type { ObjectSchema } from "yup";
import type {ResetPasswordCodeRequestModel} from "@/models/user/userModels";
import { clientValidationSchema } from "./saveResetPasswordCodeValidation.client";

/** إذا احتجت سيرفر فقط: ref بدون resetCode */
export interface ResetPasswordCodeServerModel {
    ref: string;
}

/** نفس refRules لكن عبر نسخة السيرفر من yup */
const refRules = () =>
    yup.string().validUuid().notNull().required().defined();

/** Server schema: only `ref` is required */
export const serverValidationSchema: ObjectSchema<ResetPasswordCodeServerModel> = yup
    .object({
        ref: refRules(),
    })
    .required()
    .defined();

/** Full schema (server use): يساوي عمليًا client schema هنا */
export const fullValidationSchema: ObjectSchema<ResetPasswordCodeRequestModel> =
    clientValidationSchema;
