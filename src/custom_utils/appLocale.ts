import {getAppLocaleSingleton, setAppLocaleSingleton} from "@nextjs-shared/shared";
import {defaultLng} from "@/config/localizationConfig";

export const getAppLocale = (): string => getAppLocaleSingleton(defaultLng);
export const setAppLocale = (lng: string): void => setAppLocaleSingleton(lng);
