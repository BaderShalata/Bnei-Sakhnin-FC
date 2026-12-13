import yup from "@/custom_validations/schema/client/yupConfig";
import type {ObjectSchema, StringSchema} from "yup";
import type {SavePostCategoryRequestModel} from "@/custom_models/admin/postCategory/postCategoryModels";
import type {MultiLangValue} from "@nextjs-shared/shared";

/** Same key rules as server; uniqueness is enforced in the queries layer */
const categoryKeyRules = (): StringSchema<string> =>
    yup
        .string()
        .notNull()
        .minLength(1)
        .maxLength(64)
        .matches(/^[A-Za-z0-9][A-Za-z0-9-_]*$/, "postCategoryKeyInvalid")
        .required()
        .defined();

/**
 * Client-side schema:
 * - categoryId may come as null from sanitizer (toGoodUUID) on create.
 *   We transform null/"" to undefined so the field becomes effectively optional.
 * - If provided (not undefined), it must be a UUID.
 */
export const clientValidationSchema: ObjectSchema<SavePostCategoryRequestModel> = yup
    .object({
        categoryId: yup
            .string()
            .transform((value, originalValue) => {
                if (originalValue === "" || originalValue === null) return undefined;
                return value;
            })
            .uuid()
            .optional(),
        key: categoryKeyRules(),
        name: yup.mixed<MultiLangValue>().required().defined(),
        description: yup.mixed<MultiLangValue>().required().defined(),
    })
    .required()
    .defined();
