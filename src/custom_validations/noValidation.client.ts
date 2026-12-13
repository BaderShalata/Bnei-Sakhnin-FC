import yup from "@/custom_validations/schema/client/yupConfig";
import type { ObjectSchema } from "yup";

// Empty model that accepts any object
export type ClientModel = object;

export const clientValidationSchema: ObjectSchema<ClientModel> = yup
    .object({})
    .noUnknown() // optional: reject unknown keys at runtime
    .required()
    .defined();
