import "server-only";
import type { ObjectSchema } from "yup";
import type { SaveStadiumRequestModel } from "@/custom_models/admin/stadium/stadiumModels";
import { clientValidationSchema } from "./saveStadiumValidation.client";

export const fullValidationSchema: ObjectSchema<SaveStadiumRequestModel> = clientValidationSchema;
