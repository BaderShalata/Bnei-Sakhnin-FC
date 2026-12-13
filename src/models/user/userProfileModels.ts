import {getStringFromMultiLangValueByLang} from "@nextjs-shared/shared";
import type {UserModel} from "@nextjs-shared/shared";
import {MediaFileViewModel} from "@nextjs-shared/shared";

export interface PersonalInformationModel {
    userId?: string;
    firstName?: string;
    secondName?: string;
    thirdName?: string;
    lastName?: string;
    email?: string;
    mobileNumber?: string;
    whatsappNumber?: string;
    birthdate?: Date | null;
    personalPhoto?: string[]
}
export interface PersonalInformationResponseModel {
    userId?: string;
    firstName?: string;
    secondName?: string;
    thirdName?: string;
    lastName?: string;
    email?: string;
    mobileNumber?: string;
    whatsappNumber?: string;
    birthdate?: Date | null;
    personalPhoto?: MediaFileViewModel[]
}

export interface UserResidenceInformationModel {
    userId?: string;
    country?: string;
}

export interface UserLegalDocsModel {
    userId?: string;
}

export interface ResidenceInformationModel {
    userId?: string;
    countryOfResidenceId?: string;
    administrativeDivisions?: {
        id?: string;
        value?: string;
    }[]
}

export interface LegalDocsModel {
    userId?: string;
    documentTypeId?: string;
    documentNumber?: string;
    documentImage?: [];
}

export const getPersonalInformation = (user: UserModel, iso3Locale?: string): PersonalInformationResponseModel => {
    return {
        firstName: getStringFromMultiLangValueByLang(user?.firstName, iso3Locale) ?? "",
        secondName: getStringFromMultiLangValueByLang(user?.secondName, iso3Locale) ?? "",
        thirdName: getStringFromMultiLangValueByLang(user?.thirdName, iso3Locale) ?? "",
        lastName: getStringFromMultiLangValueByLang(user?.lastName, iso3Locale) ?? "",
        email: user?.email ?? "",
        mobileNumber: user?.mobileNumber ?? "",
        whatsappNumber: user?.whatsappNumber ?? "",
        birthdate: user?.birthdate,
        personalPhoto: user?.personalPhoto
    }
}
