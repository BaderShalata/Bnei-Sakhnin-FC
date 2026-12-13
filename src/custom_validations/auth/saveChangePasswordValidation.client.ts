import yup from "@/custom_validations/schema/client/yupConfig";
import type { ObjectSchema } from "yup";
import type {ChangePasswordCodeRequestModel} from "@nextjs-shared/shared";
const refRules = () =>
    yup.string().notNull().validUuid().required().defined();

const passwordRules = () =>
    yup
        .string()
        .notNull()
        .minLength(8)
        .maxLength(35)
        .strongPassword()
        .required()
        .defined();

export const clientValidationSchema: ObjectSchema<ChangePasswordCodeRequestModel> = yup
    .object({
        ref: refRules(),
        password: passwordRules(),
    })
    .required()
    .defined();
