import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema } from "yup";
import type {SignUpRequestModels} from "@/models/core/authenticationModelsLocal";

const emailAddressRules = () =>
    yup.string().notNull().emailAddress().required().defined();

const mobileNumberRules = () =>
    yup.string().notNull().validMobileNumber().required().defined();

export const clientValidationSchema: ObjectSchema<SignUpRequestModels> = yup
    .object({
        firstName: yup.string().notNull().minLength(2).maxLength(25).noMoreThanXSpaces(3).arabicOrEnglish().required().defined(),
        lastName: yup.string().notNull().minLength(2).maxLength(25).noMoreThanXSpaces(3).arabicOrEnglish().required().defined(),
        email: emailAddressRules(),
        mobileNumber: mobileNumberRules(),
        password: yup.string().notNull().minLength(8).maxLength(35).strongPassword().required().defined(),
        termsAndConditions: yup.bool().mustChecked().required().defined(),
    })
    .required()
    .defined();
