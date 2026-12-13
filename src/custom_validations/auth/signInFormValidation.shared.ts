import type * as Yup from "yup";

type YupModule = typeof Yup;

export const buildUsernameRules = (yup: YupModule) => {
    return () => yup.string().notNull().validUsername().required().defined();
};
