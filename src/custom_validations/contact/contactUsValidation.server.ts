import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type { ObjectSchema } from "yup";
import type { ContactUsModel } from "@/custom_models/website/contactUsModels";
import { buildContactUsSchema, extendServerSchema } from "./contactUsValidation.shared";

export const serverValidationSchema: ObjectSchema<ContactUsModel> =
    buildContactUsSchema(yup, "server");

// Full server schema: base + server-only hardening (noUnknown, strict, etc.)
export const fullValidationSchema: ObjectSchema<ContactUsModel> =
    extendServerSchema(yup, serverValidationSchema, {
            noUnknown: true,
            strict: true,
    });
