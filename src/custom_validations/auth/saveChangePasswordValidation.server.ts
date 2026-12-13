import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type { ObjectSchema } from "yup";
import type {ChangePasswordCodeRequestModel} from "@nextjs-shared/shared";
import { clientValidationSchema } from "./saveChangePasswordValidation.client";

const refRules = () =>
    yup.string().notNull().validUuid().required().defined();

export const serverValidationSchema: ObjectSchema<
    Pick<ChangePasswordCodeRequestModel, "ref">
> = yup
    .object({
        ref: refRules(),
    })
    .required()
    .defined();

export const fullValidationSchema: ObjectSchema<ChangePasswordCodeRequestModel> =
    clientValidationSchema;
