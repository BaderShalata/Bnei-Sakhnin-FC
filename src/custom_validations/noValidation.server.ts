import "server-only";
import yup from "@/custom_validations/schema/server/yupConfig";
import type { ObjectSchema } from "yup";
import {clientValidationSchema} from "@/custom_validations/noValidation.client";

// Empty model: use {} instead of Record<string, never>
export type ServerModel = object;

export const serverValidationSchema: ObjectSchema<ServerModel> = yup
    .object({})
    .noUnknown() // optional
    .required()
    .defined();

// On server, run client + server checks (keep separate responsibilities)
export const fullValidationSchema = clientValidationSchema;
