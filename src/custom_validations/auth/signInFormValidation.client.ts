import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema} from "yup";
import type {SignInRequestModel} from "@/models/core/authenticationModelsLocal";

const usernameRules = () =>
    yup.string().notNull().validUsername().required().defined();

export const clientValidationSchema: ObjectSchema<SignInRequestModel> = yup
    .object({
        username: usernameRules(),
        password: yup
            .string()
            .notNull()
            .minLength(8)
            .maxLength(35)
            .required()
            .defined(),
        rememberMe: yup.bool(),
    })
    .required()
    .defined();
