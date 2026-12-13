import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema} from "yup";
import type {SignInRequestModel} from "@/models/core/authenticationModelsLocal";
import {clientValidationSchema} from "./signInFormValidation.client";
import {buildUsernameRules} from "./signInFormValidation.shared";

const usernameRules = buildUsernameRules(yup);

export const serverValidationSchema: ObjectSchema<
    Pick<SignInRequestModel, "username">
> = yup
    .object({
        username: usernameRules().usernameMustExists(),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<SignInRequestModel> =
    clientValidationSchema.concat(
        serverValidationSchema as ObjectSchema<Partial<SignInRequestModel>>
    ) as ObjectSchema<SignInRequestModel>;
