import type * as YupNS from "yup";

type YupLike = typeof YupNS;

/** Optional px number: empty → valid; if present, integer in [1, 10000]. */
export function makePxNumberOptional(yup: YupLike) {
    return yup
        .mixed() // keep generic-free for TS compatibility across yup builds
        .transform((value: unknown, original: unknown) => {
            // Treat truly empty as null
            if (original === undefined || original === null) return null;

            if (typeof original === "string") {
                const s = original.trim();
                if (s === "") return null;
                const n = Number(s);
                return Number.isFinite(n) ? n : value;
            }

            if (typeof original === "number") {
                // IMPORTANT: some upstream sanitizers/coercions turn "" into 0 — consider that empty
                if (original === 0) return null;
                return Number.isFinite(original) ? original : null;
            }

            return value;
        })
        .test("px-optional-integer-range", "invalidNumber", (v: unknown) => {
            // Optional is valid
            if (v === null || v === undefined) return true;
            // Must be an integer in [1, 10000]
            return Number.isInteger(v as number) && (v as number) >= 1 && (v as number) <= 10000;
        })
        .nullable()
        .notRequired();
}

/** Optional ratio string with basic aspect-ratio pattern, empty → valid. */
export function makeRatioOptional(yup: YupLike) {
    return yup
        .string()
        .transform((v) => (typeof v === "string" && v.trim() === "" ? null : v))
        .nullable()
        .notRequired()
        .matches(/^\d+(\.\d+)?(\/\d+(\.\d+)?)?$/, "invalidAspectRatio");
}

/** URL rule used in server schema branches. */
export function makeUrlRule(yup: YupLike) {
    return yup.string().url().min(1).max(2048);
}

/** Source enum helper ("device" | "httpUrl"). */
export function makeImageSourceRule<Src extends string = "device" | "httpUrl">(yup: YupLike) {
    return yup.string<Src>().notNull().oneOf(["device", "httpUrl"] as Src[]).required().defined();
}

/** Generic enum optional helper for readonly string arrays. */
export function makeEnumOptional<T extends readonly string[]>(yup: YupLike, tokens: T) {
    return yup.mixed<(typeof tokens)[number]>().oneOf(tokens).nullable().notRequired();
}
