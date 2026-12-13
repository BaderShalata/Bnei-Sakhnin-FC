import yup from "@/custom_validations/schema/client/yupConfig";
import type { ObjectSchema } from "yup";
import type {ResetPasswordCodeRequestModel} from "@/models/user/userModels";
/** Common rule builder for `ref` */
const refRules = () =>
    yup.string().validUuid().notNull().required().defined();

/** Client schema: `ref` + `resetCode` (exactly 6 chars) */
export const clientValidationSchema: ObjectSchema<ResetPasswordCodeRequestModel> = yup
    .object({
        ref: refRules(),
        resetCode: yup
            .string()
            .minLength(6)
            .maxLength(6)
            .notNull()
            .required()
            .defined(),
    })
    .required()
    .defined();
