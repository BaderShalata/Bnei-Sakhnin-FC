import {UserProfile} from "@/generated/prisma/client";
import {capitalizeFirstLetter, getStringFromMultiLangValueByLang, type MultiLangValue} from "@nextjs-shared/shared";

export const getUserPersonalName = (
    {
        iso3Locale,
        userProfile,
        parts = 2
    }: {
        iso3Locale: string,
        userProfile: UserProfile | null,
        parts?: 1 | 2 | 3 | 4
    }): string | null => {

    if (!userProfile) return null;

    let personalName: string[] = [];

    if (userProfile?.firstName) {
        personalName.push(capitalizeFirstLetter(getStringFromMultiLangValueByLang(userProfile.firstName as MultiLangValue, iso3Locale)));
    }

    if ([3, 4].includes(parts)) {
        if (userProfile?.secondName) {
            personalName.push(capitalizeFirstLetter(getStringFromMultiLangValueByLang(userProfile.secondName as MultiLangValue, iso3Locale)));
        }
    }
    if ([4].includes(parts)) {
        if (userProfile?.thirdName) {
            personalName.push(capitalizeFirstLetter(getStringFromMultiLangValueByLang(userProfile.thirdName as MultiLangValue, iso3Locale)));
        }
    }
    if ([2, 3, 4].includes(parts)) {
        if (userProfile?.lastName) {
            personalName.push(capitalizeFirstLetter(getStringFromMultiLangValueByLang(userProfile.lastName as MultiLangValue, iso3Locale)));
        }
    }

    // Remove empty strings
    personalName = personalName.filter(Boolean);

    return personalName.join(" ");
};