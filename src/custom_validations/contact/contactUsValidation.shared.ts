import type {ObjectSchema} from "yup";
import type {ContactUsModel} from "@/custom_models/website/contactUsModels";

/** Centralized limits to avoid magic numbers in multiple places. */
export const CONTACT_LIMITS = {
    fullNameMin: 3,
    fullNameMax: 160,
    phoneMin: 8,
    phoneMax: 25,
    emailMax: 320,
    messageMin: 10,
    messageMax: 2000,
    imageMax: 2000,
} as const;

/** Minimal surface of `yup` we need (runtime type). */
export type YupStatic = typeof import("yup");

/**
 * Build a ContactUs schema using the provided yup instance and a flavor.
 * - flavor "client": stricter UX rules (notNull, minLength, maxLength, defined).
 * - flavor "server": permissive top-level rules (required only where needed).
 */
export function buildContactUsSchema(
    yup: YupStatic,
    flavor: "client" | "server"
): ObjectSchema<ContactUsModel> {
    const L = CONTACT_LIMITS;

    if (flavor === "client") {
        // Client: strong constraints for better UX
        const fullName = yup.string().notNull().minLength(L.fullNameMin).maxLength(L.fullNameMax).defined();
        const phone = yup.string().validMobileNumber().defined();
        const email = yup.string().email().maxLength(L.emailMax).defined();
        const message = yup.string().notNull().minLength(L.messageMin).maxLength(L.messageMax).defined();
        const imageMediaId = yup.string().nullable().defined();

        return yup
            .object({
                fullName,
                phone,
                email,
                message,
                imageMediaId,
            })
            .required()
            .defined();
    }

    // Server: minimal acceptance; deep sanity handled elsewhere (sanitizer, DB).
    const fullName = yup.string().required();
    const phone = yup.string();
    const email = yup.string().email();
    const message = yup.string().required();
    const imageMediaId = yup.string().nullable();

    return yup
        .object({
            fullName,
            phone,
            email,
            message,
            imageMediaId,
        })
        .required() as ObjectSchema<ContactUsModel>;
}

/**
 * Server-only enhancer: extend the base server schema with additional guarantees.
 * Keep the original `serverValidationSchema` as the base.
 */
export function extendServerSchema(
    yup: YupStatic,
    base: ObjectSchema<ContactUsModel>,
    opts?: { noUnknown?: boolean; strict?: boolean }
): ObjectSchema<ContactUsModel> {
    const withUnknown = opts?.noUnknown === false ? base : base.noUnknown(true);
    // Example place for cross-field rules (kept neutral here).
    return opts?.strict === false ? withUnknown : withUnknown.strict(true);
}
