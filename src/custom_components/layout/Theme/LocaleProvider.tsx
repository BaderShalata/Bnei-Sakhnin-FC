"use client";
import {ReactElement} from 'react';
import {setAppLocale} from "@/custom_utils/appLocale";

export default function LocaleProvider({params: {locale}}: {
    params: {locale: string }
}): null | ReactElement {

    setAppLocale(locale);  // set app locale for client side

    return null;

}
