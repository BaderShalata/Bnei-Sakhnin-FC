import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import {clientValidationSchema} from "./saveUserValidation.client";
import type {SaveUserRequestModel} from "@/custom_models/admin/usersManagement/userManagmentModels";

const emailAddressRules = (): StringSchema<string> =>
    yup.string().notNull().emailAddress().required().defined();

const mobileNumberRules = (): StringSchema<string> =>
    yup.string().notNull().validMobileNumber().required().defined();

type EmailSchema = StringSchema<string>;
type MobileSchema = StringSchema<string>;

export const serverValidationSchema: ObjectSchema<
    Pick<SaveUserRequestModel, "email" | "mobileNumber">
> = yup
    .object({
        email: emailAddressRules().when("userId", (userId: unknown, schema) => {
            const s = schema as EmailSchema;
            const hasId = typeof userId === "string" && userId.length > 0;
            return hasId ? s.emailNotExists(userId) : s.emailNotExists();
        }),
        mobileNumber: mobileNumberRules().when("userId", (userId: unknown, schema) => {
            const s = schema as MobileSchema;
            const hasId = typeof userId === "string" && userId.length > 0;
            return hasId ? s.mobileNumberNotExists(userId) : s.mobileNumberNotExists();
        }),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SaveUserRequestModel> = clientValidationSchema;
