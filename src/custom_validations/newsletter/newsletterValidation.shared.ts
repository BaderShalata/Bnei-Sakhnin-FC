import type {ObjectSchema} from "yup";
import type {NewsletterSubscribeModel} from "@/custom_models/website/newsletterModels";

export type YupStatic = typeof import("yup");

export function buildNewsletterSchema(
    yup: YupStatic,
    flavor: "client" | "server"
) {

    if (flavor === "client") {
        const email = yup.string().notNull().emailAddress().defined();
        return yup
            .object({
                email,
            })
            .required()
            .defined();
    }

    const email = yup.string().email().required();
    return yup
        .object({
            email,
        })
        .required() as ObjectSchema<NewsletterSubscribeModel>;
}

export function extendServerSchema(
    _yup: YupStatic,
    base: ObjectSchema<NewsletterSubscribeModel>,
    opts?: { noUnknown?: boolean; strict?: boolean }
): ObjectSchema<NewsletterSubscribeModel> {
    const withUnknown = opts?.noUnknown === false ? base : base.noUnknown(true);
    return opts?.strict === false ? withUnknown : withUnknown.strict(true);
}
