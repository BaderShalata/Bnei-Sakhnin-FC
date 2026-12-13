import * as yup from "yup";
import {applyYupSchemaExtensions} from "@nextjs-shared/shared";
import "@/custom_validations/schema/server/yupSchema";

applyYupSchemaExtensions(yup);

export default yup;
