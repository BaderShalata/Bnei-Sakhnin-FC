import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type {ObjectSchema} from "yup";
import type {NewsletterSubscribeModel} from "@/custom_models/website/newsletterModels";
import {buildNewsletterSchema, extendServerSchema} from "./newsletterValidation.shared";

export const serverValidationSchema: ObjectSchema<NewsletterSubscribeModel> =
    buildNewsletterSchema(yup, "server");

export const fullValidationSchema: ObjectSchema<NewsletterSubscribeModel> =
    extendServerSchema(yup, serverValidationSchema, {noUnknown: true, strict: true});
