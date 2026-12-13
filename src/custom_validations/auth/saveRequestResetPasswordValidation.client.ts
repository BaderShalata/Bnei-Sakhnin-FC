import yup from "@/custom_validations/schema/client/yupConfig";

const usernameRules = () =>
    yup.string().notNull().validUsername().required().defined();

// ✅ Client-side: يتحقق فقط من الشكل/الفورمات
export const clientValidationSchema = yup
    .object({
        username: usernameRules(),
    })
    .required()
    .defined();
