/* utils/localise.ts
 * -----------------
 * Helper that converts `{ name, hebrewName, arabicName }`
 * coming from the backend into a `{ eng, heb, ara }` map,
 * **adding a key only when the corresponding value exists**.
 */

import type {MultiLangValue} from "@nextjs-shared/shared";

export interface ServerLocalizedObject {
    name: string | null | undefined;
    hebrewName: string | null | undefined;
    arabicName: string | null | undefined;
}

export interface ServerLocalizedPosition {
    position: string | null | undefined;
    hebrewPosition: string | null | undefined;
    arabicPosition: string | null | undefined;
}

export function localiseNames(source: ServerLocalizedObject): MultiLangValue {
    const result: MultiLangValue = {};
    if (source?.name) result.eng = source.name;
    if (source?.hebrewName) result.heb = source.hebrewName;
    if (source?.arabicName) result.ara = source.arabicName;
    return result;
}

export function localisePositions(source: ServerLocalizedPosition): MultiLangValue {
    const result: MultiLangValue = {};
    if (source?.position) result.eng = source.position;
    if (source?.hebrewPosition) result.heb = source.hebrewPosition;
    if (source?.arabicPosition) result.ara = source.arabicPosition;
    return result;
}

/**
 * Pick the text for the requested language from `value`.
 *
 * @param value   Object whose keys are ISO-3 language codes ("eng" | "heb" | "ara" | …)
 * @param lang    Desired language code (case-insensitive)
 * @param fallbacks Optional array of fallback languages, in priority order
 */
/**
 * Pick the text for a desired language with graceful fallbacks.
 *
 * @param value      The multilingual value object.
 * @param lang       Desired language code (any casing).
 * @param fallbacks  Optional fallback order; defaults to the array
 *                   returned by `getLanguagesArray()`.
 */
export function getTextByLang(
    {
        value,
        lang,
        fallbacks = [],
    }: {
        value: MultiLangValue;
        lang: string;
        fallbacks?: string[];
    }
): string {
    const requested: string = lang?.toLowerCase().trim();
    const vRequested = requested ? value[requested] : undefined;
    if (typeof vRequested === "string" && vRequested.trim() !== "") return vRequested;

    for (const fb of fallbacks) {
        const v = value[fb];
        if (typeof v === "string" && v.trim() !== "") return v;
    }

    return "";
}
