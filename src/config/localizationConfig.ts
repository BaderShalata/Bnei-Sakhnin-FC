import {LanguageConfig} from "@nextjs-shared/shared";

export const languages: LanguageConfig[] = [
    {
        code: 'ara',
        displayName: 'العربية',
        usedInInput: true,
        isRequiredForInput: true,
        isInterfaceLanguage: true,
        isRTL: true
    },
    {
        code: 'eng',
        displayName: 'English',
        usedInInput: true,
        isRequiredForInput: false,
        isInterfaceLanguage: true,
        isRTL: false
    },
    {
        code: 'heb',
        displayName: 'עברית',
        usedInInput: true,
        isRequiredForInput: true,
        isInterfaceLanguage: true,
        isRTL: true
    },
    // Add more languages as needed...
];

export const defaultLng: string = 'ara';
export const fallbackLng: string = 'eng';
