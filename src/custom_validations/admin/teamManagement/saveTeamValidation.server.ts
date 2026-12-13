import "server-only";
import type {ObjectSchema} from "yup";
import {clientValidationSchema} from "./saveTeamValidation.client";
import type {SaveTeamRequestModel} from "@/custom_models/admin/team/teamModels";

export const fullValidationSchema: ObjectSchema<SaveTeamRequestModel> = clientValidationSchema;
