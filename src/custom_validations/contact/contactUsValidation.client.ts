import yup from "@/custom_validations/schema/client/yupConfig";
import type { ObjectSchema } from "yup";
import type { ContactUsModel } from "@/custom_models/website/contactUsModels";
import { buildContactUsSchema } from "./contactUsValidation.shared";

export const clientValidationSchema: ObjectSchema<ContactUsModel> =
    buildContactUsSchema(yup, "client");
