import {Prisma} from "@/generated/prisma/client";
import {languages} from "@/config/localizationConfig";
import {getInputLanguages} from "@nextjs-shared/shared";

/**
 * Name search across JSON fields (first/second/third/last) for multiple languages.
 * - Splits the input into parts.
 * - Requires every part to match (AND).
 * - Each part can match any name field (OR).
 * - Repeats the logic per language code (overall OR between languages).
 */
export function searchByName(compoundName: string): Prisma.UserWhereInput {
    const raw = compoundName?.trim().toLowerCase() ?? "";
    if (!raw) return {};

    const nameParts = raw.split(/\s+/).filter(Boolean);
    const inputLanguages = getInputLanguages(languages); // string[]

    const orPerLanguage: Prisma.UserWhereInput[] = inputLanguages.map((langCode) => ({
        AND: nameParts.map<Prisma.UserWhereInput>((part) => ({
            OR: [
                {
                    userProfile: {
                        is: {
                            firstName: {
                                // JSON path "contains" for the given language key
                                path: [langCode],
                                string_contains: part,
                                mode: "insensitive",
                            },
                        },
                    },
                },
                {
                    userProfile: {
                        is: {
                            secondName: {
                                path: [langCode],
                                string_contains: part,
                                mode: "insensitive",
                            },
                        },
                    },
                },
                {
                    userProfile: {
                        is: {
                            thirdName: {
                                path: [langCode],
                                string_contains: part,
                                mode: "insensitive",
                            },
                        },
                    },
                },
                {
                    userProfile: {
                        is: {
                            lastName: {
                                path: [langCode],
                                string_contains: part,
                                mode: "insensitive",
                            },
                        },
                    },
                },
            ],
        })),
    }));

    return {OR: orPerLanguage};
}

/**
 * Email search via relation filter (some) + case-insensitive contains.
 */
export function searchByEmail(email: string): Prisma.UserWhereInput {
    const value = email?.trim().toLowerCase() ?? "";
    if (!value) return {};

    return {
        userEmails: {
            some: {
                throughDate: null,
                email: {contains: value, mode: "insensitive"},
            },
        },
    };
}

/**
 * Mobile search across userMobiles and userWhatsApps.
 */
export function searchByMobile(mobile: string): Prisma.UserWhereInput {
    const value = mobile?.trim().toLowerCase() ?? "";
    if (!value) return {};

    return {
        OR: [
            {
                userMobiles: {
                    some: {
                        throughDate: null,
                        mobileNumber: {contains: value, mode: "insensitive"},
                    },
                },
            },
            {
                userWhatsApps: {
                    some: {
                        throughDate: null,
                        mobileNumber: {contains: value, mode: "insensitive"},
                    },
                },
            },
        ],
    };
}
