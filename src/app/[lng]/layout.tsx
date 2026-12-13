import ClubKickoff from "@/custom_components/website/redesign/ClubKickoff";
import {headers} from "next/headers";
import "./globals.css";
import React, {JSX, ReactNode, Suspense} from "react";
import {Metadata} from "next";
import {getTranslations} from "@/app/i18n/server_translation";
import Providers from "@/custom_components/layout/Theme/Providers";
import {defaultLng} from "@/config/localizationConfig";
import {convertToTwoCharLocale, dirIso639v3} from "@nextjs-shared/shared";
import {fontClassFor, fontVarFor} from "@/custom_utils/fonts";
import FullScreenLoader from "@/custom_components/Loader/FullScreenLoader";
import {FAVORITE_DARK_THEME_KEY} from "@/constants";
import {getCookies} from "@/actions/cookiesActions";
import {setAppLocale} from "@/custom_utils/appLocale";

export async function generateMetadata(
    {params}: { params: Promise<{ lng: string }>; }
): Promise<Metadata> {
    const {lng} = await params;
    const {t} = await getTranslations(lng);
    return {
        title: t("appTitle"),
        description: t("appDescription"),
        icons: {icon: "/assets/images/logo/logo.svg"},
    };
}

export default async function RootLayout({children, params,}: {
    children: ReactNode;
    params: Promise<{ lng: string }>;
}): Promise<JSX.Element> {

    const {lng} = await params;
    const requestPath = (await headers()).get("x-current-path") ?? "";
    const isAdmin = requestPath.includes("/admin-panel");
    const preferredTheme: string = await getCookies(FAVORITE_DARK_THEME_KEY) ?? "true";
    const appLocale: string = lng ?? defaultLng;
    const dir: string = dirIso639v3(appLocale);
    setAppLocale(lng);

    return (
        <html
            lang={convertToTwoCharLocale(lng)!}
            dir={dir}
            className={`${fontClassFor(lng)} ${fontVarFor(lng)}`}
            data-theme={preferredTheme === "true" ? "dark" : "light"}
        >
        <head>
            <meta name="facebook-domain-verification" content="01hzvj1jn5fuol5xaph23e8j1viear" />
        </head>
        <body>
        <Providers lang={lng}>
            <Suspense fallback={isAdmin ? <FullScreenLoader/> : <ClubKickoff/>}>
                {children}
            </Suspense>
        </Providers>
        </body>
        </html>
    );
}
