import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema} from "yup";
import type {NewsletterSubscribeModel} from "@/custom_models/website/newsletterModels";
import {buildNewsletterSchema} from "./newsletterValidation.shared";

export const clientValidationSchema: ObjectSchema<NewsletterSubscribeModel> =  buildNewsletterSchema(yup, "client");
